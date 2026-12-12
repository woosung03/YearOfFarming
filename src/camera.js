// 카메라 감독 (design-camera): INTRO → SELECT ⇄ DROP → FIELD(무대) → RISE / SWITCH.
//
// 허브 포즈 = { h, s, y, ls, ly } : heading h 방향 수평선 위에서
//   카메라 = polar(h, s, y), 시선 = polar(h, ls, ly). s<0이면 마당 반대편.
// 키프레임 세그먼트를 순서대로 재생한다 (design-camera §공통). 세그먼트 세 종류:
//   포즈 보간 { to, dur, ease(이름 | 채널별 {h,s,y,ls,ly}) | vel(에르미트) } — INTRO(·단축)·SELECT 회전·드래그 스냅
//   곡선     { to, curve: { c1, c2 }, dur } — 허브 쪽 하강·상승·옆 달 (포즈 공간 3차 베지어 × ease 하나)
//   직선     { cart: { fromPos, fromLook, toPos, toLook }, dur } — 무대 안 미끄러짐 (무대 좌표)
// C안 + 문 진입 (design-camera §2, 사용자 2026-12-09):
//   DROP = 허브 곡선 SELECT → 그 달 문 앞(눈높이, 끝에서 문이 열림) → 문간 통과(점점 빨라지며 veil 0 → 1) →
//          무대 로드 대기("…") → hooks.showStage → 무대 좌표 접근 포즈에서 대표 구도로 미끄러짐(veil 1 → 0) → FIELD
//   RISE = 무대 안 접근 포즈로 물러남(veil 0 → 1) → hooks.hideStage(dispose) → 문 너머에서 뒤로 빠져나옴(veil 1 → 0) →
//          drop 곡선 거꾸로 SELECT (문이 닫힘)
//   SWITCH = 무대 물러남 → hideStage → 문 너머에서 하늘로 올라 옆 달 문 앞(옛 문 닫힘·새 문 열림) → 문간 통과 → 대기 → 미끄러짐
// 덮개 값 `veil`(0..1)·대기 표시 `waiting`·문 열림 `doors`(달 인덱스별 0 = 평소 틈 .. 1 = 다 열림)는 main이 읽어 그린다.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, SECTOR_RAD, indexOfHeading, polar } from './layout.js';

const C = CONFIG.camera;
const SM = CONFIG.stageMove;

const EASE = {
  linear: (k) => k,
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  inOutSine: (k) => -(Math.cos(Math.PI * k) - 1) / 2,
  smoother: (k) => k * k * k * (k * (6 * k - 15) + 10),
  in: (k) => k * k * k,
  inQuad: (k) => k * k,
  out: (k) => 1 - Math.pow(1 - k, 3),
  outQuint: (k) => 1 - Math.pow(1 - k, 5),
};
const ease = (name) => EASE[name] || EASE.inOut;
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

export const STATE = Object.freeze({
  ENTRY: 'ENTRY', INTRO: 'INTRO', SELECT: 'SELECT', DROP: 'DROP',
  FIELD: 'FIELD', RISE: 'RISE', SWITCH: 'SWITCH',
});

const selectPose = (h) => ({ h, s: -C.select.back, y: C.select.y, ls: C.select.lookR, ly: 0 });
const D = CONFIG.door;
/** 문 앞: 문간 가운데를 정면으로 봄 */
const doorFrontPose = (h) => ({ h, s: D.r - D.front, y: D.eyeY, ls: D.r, ly: D.eyeY });
/** 문 너머: 문간을 지나 밭 쪽을 봄 (덮개가 가장 짙은 자리 — 무대 ↔ 허브가 바뀜) */
const doorThroughPose = (h) => ({ h, s: D.r + D.through, y: D.eyeY, ls: D.r + D.through + D.lookAhead, ly: D.eyeY * 0.9 });
const introPose = () => ({ h: C.intro.twist, s: 0, y: C.introStartY, ls: 0.05, ly: 0 });

function poseToCart(p, pos = new THREE.Vector3(), look = new THREE.Vector3()) {
  polar(p.h, p.s, p.y, pos);
  polar(p.h, p.ls, p.ly, look);
  return { pos, look };
}

const POSE_KEYS = ['h', 's', 'y', 'ls', 'ly'];

/** 포즈 공간 3차 베지어: 제어점 = 직선의 1/3·2/3 지점 + c1·c2 (빈 오프셋 = 직선 등속) */
function curvePose(a, b, c1, c2, u) {
  const o = {};
  const v = 1 - u;
  const w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u;
  for (const key of POSE_KEYS) {
    const d = b[key] - a[key];
    const p1 = a[key] + d / 3 + (c1?.[key] ?? 0);
    const p2 = a[key] + (2 * d) / 3 + (c2?.[key] ?? 0);
    o[key] = w0 * a[key] + w1 * p1 + w2 * p2 + w3 * b[key];
  }
  return o;
}

/** 5차 에르미트: a에서 속도 vel(단위/초)로 출발 → b에 속도·가속도 0으로 도착 (dur초, 진행 k) */
function hermitePose(a, b, vel, dur, k) {
  const o = {};
  const k3 = k * k * k, k4 = k3 * k, k5 = k4 * k;
  const hp = 10 * k3 - 15 * k4 + 6 * k5;            // 위치 a → b
  const hv = k - 6 * k3 + 8 * k4 - 3 * k5;          // 출발 속도
  for (const key of POSE_KEYS) o[key] = a[key] + (b[key] - a[key]) * hp + dur * vel[key] * hv;
  return o;
}

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/**
 * @param deps { camera, controls, hooks }
 *   hooks: { onState(state, index), onLanded(index), onLeaveField(index), onDrag(index),
 *            loadStage(index) → Promise<stageCamera>   (무대 load 시작 — DROP·SWITCH 시작에)
 *            showStage(index)   (덮개가 가장 짙을 때 — 무대 장면으로 전환)
 *            hideStage(index)   (덮개가 가장 짙을 때 — 무대 dispose, 허브로)
 *            onSfx(name, info) — 효과음 자리 (사운드 미정, 지금은 빈 훅) }
 *   stageCamera = { pose: { position:[x,y,z], target:[x,y,z] }, orbit: { minDistance, maxDistance, minPolar, maxPolar, azimuth, enabled } }
 *     (무대 좌표 — design-overview §2-6, 기본값 CONFIG.stage.orbit)
 */
export function createCameraDirector({ camera, controls, hooks }) {
  let state = STATE.ENTRY;
  let index = 0;              // 현재(정면) 밭 인덱스
  let pose = introPose();     // 마지막 허브 포즈 (무대에 있는 동안엔 문 너머 포즈로 멈춤 — 하늘·헛간 보간용)
  let introMix = 1;           // 1 = 중립 새벽색
  let veil = 0;               // 허브 ↔ 무대 전환 덮개 0..1
  let waiting = false;        // 무대 로드 대기 중
  let waitT = 0;
  let stageCam = null;        // 지금 무대 카메라 사양 (FIELD 동안)
  let stagePromise = null;
  const doors = new Float32Array(SECTOR_COUNT);   // 달 인덱스별 문 열림 0..1
  let token = 0;              // 무대 대기 무효화 (jump 등)
  const queue = [];
  let seg = null;
  let segT = 0;

  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const lookNow = new THREE.Vector3();   // 마지막으로 바라본 점
  let view = null;            // FIELD 안 시점 이동 트윈 (ctx.view)

  function setState(s) {
    state = s;
    hooks.onState?.(state, index);
  }

  function sfx(name, info) { hooks.onSfx?.(name, { state, index, ...info }); }

  function apply(p) {
    poseToCart(p, _pos, _look);
    camera.position.copy(_pos);
    camera.lookAt(_look);
    lookNow.copy(_look);
  }

  function push(s) { queue.push(s); }

  function next() {
    seg = queue.shift() || null;
    segT = 0;
    if (!seg) return;
    seg.from = { ...pose };
    seg.start?.();
  }

  /** 채널별 진행도 ks{h,s,y,ls,ly}로 포즈 보간 */
  function lerpPose(a, b, ks) {
    const o = {};
    for (const key of POSE_KEYS) o[key] = a[key] + (b[key] - a[key]) * ks[key];
    return o;
  }
  function channelK(easeSpec, k) {
    const ks = {};
    for (const key of POSE_KEYS) {
      const name = typeof easeSpec === 'object' ? easeSpec[key] ?? easeSpec.all : easeSpec;
      ks[key] = ease(name)(k);
    }
    return ks;
  }

  let clock = 0;              // director 시계 (드래그 속도 측정용)
  function update(dt) {
    clock += dt;
    if (waiting) waitT += dt;
    if (view) updateView(dt);
    if (dragging) updateDrag(dt);
    if (!seg && queue.length) next();
    if (!seg) return;

    segT += dt;
    const k = seg.dur > 0 ? Math.min(1, segT / seg.dur) : 1;
    if (seg.cart) {
      const u = EASE.smoother(k);
      const c = seg.cart;
      camera.position.lerpVectors(c.fromPos, c.toPos, u);
      lookNow.lerpVectors(c.fromLook, c.toLook, u);
      camera.lookAt(lookNow);
    } else if (seg.curve) {
      const u = ease(seg.ease || CONFIG.camera.move.ease)(k);
      pose = curvePose(seg.from, seg.to, seg.curve.c1, seg.curve.c2, u);
      apply(pose);
    } else if (seg.vel) {
      pose = hermitePose(seg.from, seg.to, seg.vel, seg.dur, k);
      apply(pose);
    } else {
      pose = lerpPose(seg.from, seg.to, channelK(seg.ease || 'inOut', k));
      apply(pose);
    }
    if (seg.veil) veil = seg.veil(k);
    seg.tick?.(k);
    if (seg.introFade) introMix = seg.introFrom * (1 - ease(seg.vel ? 'out' : seg.ease?.y || 'inOut')(k));

    if (k >= 1) {
      const done = seg;
      seg = null;
      if (!done.cart) pose = { ...done.to };
      done.end?.();
      if (queue.length) next();
    }
  }

  function busy() { return seg !== null || queue.length > 0 || view !== null || dragging || waiting; }
  /** 무대 이탈(Esc ← →)은 ctx.view 이동 중에도 받음 — leaveField가 endView로 이동을 끊고 지금 자리에서 물러남 (사용자 2026-12-10) */
  function leaveBlocked() { return seg !== null || queue.length > 0 || dragging || waiting; }

  // ---------- 무대 카메라 ----------
  let orbitOver = null;       // 무대가 잠깐 바꾼 궤도 한계 (ctx.orbitLimits) — 착지·이탈 때 비움
  const orbitOf = (cam) => ({ ...CONFIG.stage.orbit, ...(cam?.orbit || {}), ...(orbitOver || {}) });

  /** 극각·방위각 한계 — 방위각은 대표 구도 방향(무대 pose) 기준 ±azimuth */
  function setAngleLimits(o, cam) {
    controls.minPolarAngle = o.minPolar;
    controls.maxPolarAngle = o.maxPolar;
    const p = v3(cam.pose.position), t = v3(cam.pose.target);
    const az = Math.atan2(p.x - t.x, p.z - t.z);
    controls.minAzimuthAngle = az - o.azimuth;
    controls.maxAzimuthAngle = az + o.azimuth;
  }

  function setDistLimits(d) {
    const o = orbitOf(stageCam);
    controls.minDistance = Math.min(o.minDistance, d ?? Infinity);
    controls.maxDistance = Math.max(o.maxDistance, d ?? 0);
  }

  /** 대표 구도에서 거리 × back만큼 뒤·× lift만큼 위 (미끄러져 들어오고 나가는 자리) */
  function approachOf(cam) {
    const pos = v3(cam.pose.position);
    const look = v3(cam.pose.target);
    const off = pos.clone().sub(look);
    const d = off.length();
    const out = look.clone().add(off.multiplyScalar(1 + SM.slide.back));
    out.y += d * SM.slide.lift;
    return { pos: out, look };
  }

  /** 지금 index 무대 load 시작 (거부는 awaitStage가 받음 — 그 전에 거부돼도 '처리 안 된 거부'가 안 뜨게 빈 catch) */
  function startLoad() {
    stagePromise = Promise.resolve().then(() => hooks.loadStage(index));
    stagePromise.catch(() => {});
  }

  function landStage(cam) {
    orbitOver = null;
    const o = orbitOf(cam);
    const pos = v3(cam.pose.position);
    const look = v3(cam.pose.target);
    controls.target.copy(look);
    camera.position.copy(pos);
    camera.lookAt(look);
    lookNow.copy(look);
    setDistLimits(null);
    setAngleLimits(o, cam);
    controls.update();
    controls.enabled = o.enabled !== false;
    veil = 0;
    setState(STATE.FIELD);
    sfx('land');
    hooks.onLanded?.(index);
  }

  /** 허브 쪽 곡선이 끝나 덮개가 가장 짙은 때: 무대가 준비되면 들어감 (instant = 스크린샷 jump) */
  function awaitStage(instant = false) {
    const my = ++token;
    waiting = true;
    waitT = 0;
    veil = 1;
    // 배치 7 A11: 무대 로드 시간 제한 — 넘으면 실패와 같게 (안내 후 SELECT 복귀, 늦게 끝난 무대는 stage-host token이 버림)
    const limit = (SM.loadTimeout ?? 15) * 1000;
    let timer = 0;
    const timed = Promise.race([stagePromise, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`stage load timeout ${limit / 1000}s`)), limit); })]);
    timed.finally(() => clearTimeout(timer)).catch(() => {});
    timed.then((cam) => {
      if (my !== token) return;
      waiting = false;
      stageCam = cam;
      hooks.showStage?.(index);
      if (instant) { landStage(cam); return; }
      const a = approachOf(cam);
      camera.position.copy(a.pos);
      lookNow.copy(a.look);
      camera.lookAt(a.look);
      push({
        cart: { fromPos: a.pos, fromLook: a.look, toPos: v3(cam.pose.position), toLook: v3(cam.pose.target) },
        dur: SM.slide.dur,
        veil: (k) => 1 - smooth(0, 1, k),
        end: () => landStage(cam),
      });
    }, (err) => {
      if (my !== token) return;
      console.error('[stage] load failed', err);
      waiting = false;
      hooks.onLoadFail?.(index, err);
      hubUp();
    });
  }

  /** 허브: 문 너머 → 뒤로 빠져나와 문 앞(덮개 1 → 0) → SELECT (문이 닫힘) */
  function hubUp() {
    const h = pose.h;
    const i = index;
    pose = doorThroughPose(h);
    apply(pose);
    doors[i] = 1;
    setState(STATE.RISE);
    push({
      to: doorFrontPose(h), dur: SM.back.dur, ease: SM.back.ease,
      veil: (k) => 1 - smooth(0, SM.back.veilTo, k),
    });
    push({
      to: selectPose(h), dur: SM.rise.dur, curve: { c1: SM.drop.c2, c2: SM.drop.c1 },
      veil: () => 0,
      tick: (k) => { doors[i] = 1 - smooth(0, D.closeTo, k); },
      end: () => { veil = 0; doors[i] = 0; enterSelect(); },
    });
  }

  /** 허브: 문 앞 → 문간 통과(점점 빨라지며 빛에 잠김) → 무대 대기 */
  /** h = 통과할 문 heading. SWITCH는 push 때 pose.h가 아직 옛 달이라 반드시 넘김 (사용자 2026-12-12: 3→4월에 3월 문으로 들어가려 함) */
  function passDoor(h = pose.h) {
    push({
      to: doorThroughPose(h), dur: SM.pass.dur, ease: SM.pass.ease,
      veil: (k) => smooth(SM.pass.veilFrom, SM.pass.veilTo, k),
      start: () => sfx('door', { phase: 'pass' }),
      end: () => awaitStage(),
    });
  }

  /** 무대 안: 지금 시점에서 접근 포즈로 물러나며 덮개 0 → 1, 끝에 무대 dispose */
  function stageOut(then) {
    const a = approachOf(stageCam);
    push({
      cart: { fromPos: camera.position.clone(), fromLook: controls.target.clone(), toPos: a.pos, toLook: a.look },
      dur: SM.slide.dur,
      veil: (k) => smooth(0, 1, k),
      end: () => {
        veil = 1;
        hooks.hideStage?.(index);
        stageCam = null;
        then();
      },
    });
  }

  // ---------- FIELD(무대) 안 시점 이동 (ctx.view — design-overview §2-6) ----------
  const _off = new THREE.Vector3();
  function endView(snap) {
    if (!view) return;
    const v = view;
    view = null;
    if (snap) { camera.position.copy(v.toPos); controls.target.copy(v.toLook); camera.lookAt(v.toLook); }
    controls.enabled = v.orbitWas;
    v.resolve();
  }
  function updateView(dt) {
    view.t += dt;
    const k = view.dur > 0 ? Math.min(1, view.t / view.dur) : 1;
    const e = EASE.inOut(k);
    controls.target.lerpVectors(view.fromLook, view.toLook, e);
    camera.position.lerpVectors(view.fromPos, view.toPos, e);
    camera.lookAt(controls.target);
    if (k >= 1) endView(true);
  }
  /**
   * i번 달 무대가 FIELD일 때만. opts = null(대표 구도로 복귀) |
   *   { target: Vector3(무대 좌표), distance?, height?, dur? }
   *   distance = target까지 거리(기본: 지금 거리), height = target 기준 카메라 높이(기본: 지금 방향 유지)
   * @returns Promise — 이동이 끝나거나 FIELD를 벗어나면 resolve
   */
  function fieldView(i, opts) {
    if (state !== STATE.FIELD || i !== index || seg || queue.length || !stageCam) return Promise.resolve();
    endView(true);
    let toLook, toPos;
    if (!opts) {
      toLook = v3(stageCam.pose.target); toPos = v3(stageCam.pose.position);
      setDistLimits(null);
    } else {
      toLook = opts.target.clone();
      _off.copy(camera.position).sub(controls.target);
      const d = opts.distance ?? _off.length();
      if (opts.height !== undefined) {
        const hy = Math.max(-d * 0.98, Math.min(d * 0.98, opts.height));
        const hz = Math.sqrt(d * d - hy * hy);
        _off.y = 0;
        if (_off.lengthSq() < 1e-6) _off.set(0, 0, 1);
        _off.setLength(hz).setY(hy);
      } else {
        _off.setLength(d);
      }
      toPos = toLook.clone().add(_off);
      setDistLimits(d);
    }
    return new Promise((resolve) => {
      view = {
        fromPos: camera.position.clone(), fromLook: controls.target.clone(),
        toPos, toLook, dur: opts?.dur ?? CONFIG.stage.viewDur, t: 0,
        orbitWas: controls.enabled, resolve,
      };
      controls.enabled = false;
    });
  }

  /**
   * i번 달 무대가 FIELD일 때만. 궤도 한계를 잠깐 바꿈 (ctx.orbitLimits).
   *   o = { minPolar?, maxPolar?, azimuth?, minDistance?, maxDistance? } (빠진 값 = 무대 orbit) | null(무대 orbit으로 되돌림)
   *   지금 거리는 늘 한계 안에 둠 (켜는 순간 튀지 않게). ctx.view(target·distance)를 이어 부르면 거리 한계는 그 거리 기준으로 다시 잡힘
   */
  function fieldOrbit(i, o) {
    if (state !== STATE.FIELD || i !== index || !stageCam) return;
    orbitOver = o ? { ...o } : null;
    setDistLimits(camera.position.distanceTo(controls.target));
    setAngleLimits(orbitOf(stageCam), stageCam);
  }

  // ---------- 상태 전이 ----------
  const introEase = () => ({ h: C.intro.easeTwist, s: C.intro.easeOut, ls: C.intro.easeOut, y: C.intro.easeY, ly: C.intro.easeY });

  function startIntro() {
    if (state !== STATE.ENTRY) return;
    setState(STATE.INTRO);
    push({
      to: selectPose(0), dur: C.introDur, ease: introEase(), introFade: true, introFrom: 1,
      end: () => { introMix = 0; enterSelect(); },
    });
  }

  /** 남은 진행을 introSkipDur 안에 끝냄 — 지금 속도에서 그대로 이어(5차 에르미트) 감속하며 도착 */
  function skipIntro() {
    if (state !== STATE.INTRO || !seg || seg.skipped) return;
    const k = Math.min(1, segT / seg.dur);
    const dk = 1e-3;
    const ahead = lerpPose(seg.from, seg.to, channelK(seg.ease, Math.min(1, k + dk)));
    const vel = {};
    for (const key of POSE_KEYS) vel[key] = (ahead[key] - pose[key]) / (dk * seg.dur);
    seg.from = { ...pose };
    seg.vel = vel;
    seg.introFrom = introMix;
    seg.dur = C.introSkipDur;
    seg.skipped = true;
    segT = 0;
  }

  function enterSelect() {
    setState(STATE.SELECT);
  }

  function rotateSeg(h, dur, thenDrop) {
    push({
      to: selectPose(h), dur, ease: C.rotateEase,
      start: () => hooks.onState?.(STATE.SELECT, index),
      end: () => { pose.h = normH(h); if (thenDrop) drop(true); else hooks.onState?.(STATE.SELECT, index); },
    });
  }

  function rotate(dir, thenDrop = false) {
    if (state !== STATE.SELECT || busy()) return;
    index = ((index + dir) % SECTOR_COUNT + SECTOR_COUNT) % SECTOR_COUNT;
    rotateSeg(pose.h + dir * SECTOR_RAD, C.rotateDur, thenDrop);
  }

  /** 가장 짧은 방향으로 i번 밭까지 회전 */
  function rotateTo(i, thenDrop = false) {
    if (state !== STATE.SELECT || busy()) return;
    let d = i - index;
    if (d > SECTOR_COUNT / 2) d -= SECTOR_COUNT;
    if (d < -SECTOR_COUNT / 2) d += SECTOR_COUNT;
    if (d === 0) { if (thenDrop) drop(); return; }
    index = i;
    rotateSeg(pose.h + d * SECTOR_RAD, C.rotateDur * Math.min(2, Math.abs(d) ** 0.5), thenDrop);
  }

  /** SELECT → 무대: 무대 load 시작 + 허브 곡선 하강(후반에 덮개) → 대기 → 미끄러져 착지 */
  function drop(chained = false) {
    // 배치 7 A9: 회전·드래그 중 Enter → 문 사이로 하강하던 버그. 회전 끝에서 이어 부를 때(chained)만 busy를 건너뜀
    if (state !== STATE.SELECT || (!chained && busy())) return;
    setState(STATE.DROP);
    startLoad();
    const h = pose.h;
    const i = index;
    push({
      to: doorFrontPose(h), dur: SM.drop.dur, curve: { c1: SM.drop.c1, c2: SM.drop.c2 },
      start: () => sfx('swoop', { phase: 'drop' }),
      tick: (k) => { doors[i] = smooth(D.openFrom, 1, k); },
    });
    passDoor();
  }

  function leaveField(nextState) {
    endView(false);
    controls.enabled = false;
    orbitOver = null;
    hooks.onLeaveField?.(index);
    setState(nextState);
  }

  /** 무대 → SELECT(같은 달): 무대 안에서 물러남 → dispose → 허브 곡선 상승 */
  function rise() {
    if (state !== STATE.FIELD || leaveBlocked()) return;
    leaveField(STATE.RISE);
    sfx('swoop', { phase: 'rise' });
    stageOut(() => hubUp());
  }

  /** 무대 → 옆 달 무대: 물러남 → dispose → 하늘에서 옆 달로 → 다음 무대 대기 → 미끄러짐 */
  function switchTo(dir) {
    if (state !== STATE.FIELD || leaveBlocked()) return;
    leaveField(STATE.SWITCH);
    sfx('swoop', { phase: 'switch' });
    stageOut(() => {
      const h = pose.h;
      const h2 = h + dir * SECTOR_RAD;
      const i0 = index;
      index = ((index + dir) % SECTOR_COUNT + SECTOR_COUNT) % SECTOR_COUNT;
      const i1 = index;
      hooks.onState?.(STATE.SWITCH, index);
      startLoad();
      pose = doorThroughPose(h);
      apply(pose);
      doors[i0] = 1;
      // 베지어 꼭대기(u=0.5) = 직선 + 0.75 × 제어점 오프셋 → lift·back이 그대로 꼭대기 값
      const c = { y: SM.switch.lift / 0.75, s: -SM.switch.back / 0.75 };
      push({
        to: doorFrontPose(h2), dur: SM.switch.dur, curve: { c1: c, c2: c },
        veil: (k) => 1 - smooth(0, SM.switch.veilOut, k),
        tick: (k) => {
          doors[i0] = 1 - smooth(0, D.closeTo, k);
          doors[i1] = smooth(D.openFrom, 1, k);
        },
        end: () => { pose.h = normH(h2); doors[i0] = 0; },
      });
      passDoor(normH(h2));
    });
  }

  function normH(h) {
    const T = Math.PI * 2;
    return ((h % T) + T) % T;
  }

  // ---------- 드래그 회전 (SELECT) ----------
  // 포인터가 정한 목표 heading을 지수 감쇠로 따라감(무게감). 놓으면 속도(플릭)를 반영해
  // 가장 가까운 45°로 스냅, 거리에 비례한 시간으로.
  let dragging = false;
  let dragBase = 0;
  let dragTarget = 0;
  let dragVel = 0;            // rad/s (목표 heading 기준)
  let dragLastH = 0;
  let dragLastT = 0;
  let dragIndex = -1;
  function dragStart() {
    if (state !== STATE.SELECT || busy()) return false;
    dragging = true;
    dragBase = dragTarget = dragLastH = pose.h;
    dragVel = 0;
    dragLastT = clock;
    dragIndex = index;
    return true;
  }
  function dragMove(dxPx) {
    if (!dragging) return;
    dragTarget = dragBase - (dxPx / C.dragPxPerSector) * SECTOR_RAD;
    const now = clock;
    const dt = now - dragLastT;
    if (dt > 0.004) {
      const v = (dragTarget - dragLastH) / dt;
      dragVel = dragVel * 0.6 + v * 0.4;
      dragLastH = dragTarget;
      dragLastT = now;
    }
  }
  function updateDrag(dt) {
    pose = selectPose(pose.h + (dragTarget - pose.h) * (1 - Math.exp(-dt / C.drag.follow)));
    apply(pose);
    const i = indexOfHeading(pose.h);
    if (i !== dragIndex) { dragIndex = i; hooks.onDrag?.(i); }
  }
  function dragEnd() {
    if (!dragging) return;
    dragging = false;
    const idle = clock - dragLastT;
    const vel = idle > 0.12 ? 0 : dragVel;
    const lead = THREE.MathUtils.clamp(vel * C.drag.flick, -SECTOR_RAD * 0.75, SECTOR_RAD * 0.75);
    const i = Math.round((dragTarget + lead) / SECTOR_RAD);
    index = ((i % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT;
    const h = i * SECTOR_RAD;
    const dist = Math.abs(h - pose.h) / SECTOR_RAD;
    push({
      to: selectPose(h), dur: THREE.MathUtils.clamp(C.drag.snapMin + C.drag.snapPerSector * dist, C.drag.snapMin, C.drag.snapMax),
      ease: C.drag.snapEase,
      end: () => { pose.h = normH(h); hooks.onState?.(STATE.SELECT, index); },
    });
  }

  // ---------- 스크린샷용 즉시 이동 ----------
  function jump(target, i = 0) {
    queue.length = 0; seg = null; dragging = false;
    token++; waiting = false;
    if (state === STATE.FIELD) leaveField(STATE.SELECT);
    if (stageCam || state === STATE.DROP || state === STATE.SWITCH) { hooks.hideStage?.(index); stageCam = null; }
    endView(false);
    index = i;
    const h = i * SECTOR_RAD;
    introMix = 0;
    veil = 0;
    doors.fill(0);
    if (target === STATE.ENTRY || target === STATE.INTRO) {
      pose = introPose(); introMix = 1; apply(pose); setState(STATE.ENTRY);
    } else if (target === STATE.FIELD) {
      pose = doorThroughPose(h); apply(pose);
      doors[i] = 1;
      setState(STATE.DROP);
      startLoad();
      awaitStage(true);
    } else {
      pose = selectPose(h); apply(pose); enterSelect();
    }
  }

  apply(pose);

  return {
    get state() { return state; },
    get index() { return index; },
    /** 하늘·헛간 보간용 연속 인덱스 */
    get blend() { return pose.h / SECTOR_RAD; },
    get introMix() { return introMix; },
    /** 허브 ↔ 무대 전환 덮개 0..1 (main이 그 달 지평선 색으로 그림) */
    get veil() { return veil; },
    /** 달 인덱스별 문 열림 0(평소 틈)..1(다 열림) — hub/doors.js가 읽음 */
    doors,
    /** 무대 로드가 SM.waitDots보다 늦어지는 중 ("…" 표시) */
    get waiting() { return waiting && waitT > SM.waitDots; },
    busy,
    update,
    startIntro, skipIntro,
    rotate, rotateTo, drop, rise, switchTo,
    fieldView,
    fieldOrbit,
    dragStart, dragMove, dragEnd,
    jump,
  };
}
