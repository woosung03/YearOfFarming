// 카메라 감독 (design-camera): INTRO → SELECT ⇄ DROP → FIELD → RISE / SWITCH.
//
// 포즈 = { h, s, y, ls, ly } : heading h 방향 수평선 위에서
//   카메라 = polar(h, s, y), 시선 = polar(h, ls, ly). s<0이면 마당 반대편.
// 키프레임 세그먼트를 순서대로 재생한다 (design-camera §공통). 세그먼트 두 종류:
//   포즈 보간 { to, dur, ease(이름 | 채널별 {h,s,y,ls,ly}) | vel(에르미트) } — INTRO(·단축)·SELECT 회전·드래그 스냅
//   곡선     { to, curve: { c1, c2 }, dur, fromOrbit } — DROP·RISE·SWITCH.
//            포즈 공간 3차 베지어 하나를 ease 하나(기본 'smoother' = 5차 최소 저크)로 재생 →
//            위치·시선 모두 속도·가속도 0에서 출발·도착, 중간 정지·끊김 없음.
//            fromOrbit = 출발이 궤도 카메라(사용자가 돌려 본 위치)면 기본 시점과의 차이를
//            같은 진행도로 줄여 나감 (출발 순간 위치·시선 연속).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MID_R, SECTOR_COUNT, SECTOR_RAD, indexOfHeading, polar } from './layout.js';

const C = CONFIG.camera;
const M = C.move;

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

export const STATE = Object.freeze({
  ENTRY: 'ENTRY', INTRO: 'INTRO', SELECT: 'SELECT', DROP: 'DROP',
  FIELD: 'FIELD', RISE: 'RISE', SWITCH: 'SWITCH',
});

const selectPose = (h) => ({ h, s: -C.select.back, y: C.select.y, ls: C.select.lookR, ly: 0 });
const fieldPose = (h) => ({ h, s: C.field.camR, y: C.field.eyeY, ls: MID_R, ly: C.field.lookY });   // 시선 = 밭 중심 = 궤도 중심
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

/**
 * @param deps { camera, controls, hooks }
 *   hooks: { onState(state, index), onLanded(index), onLeaveField(index), onDrag(index),
 *            onSfx(name, info) — 효과음 자리 (사운드 미정, 지금은 빈 훅) }
 */
export function createCameraDirector({ camera, controls, hooks }) {
  let state = STATE.ENTRY;
  let index = 0;              // 현재(정면) 밭 인덱스
  let pose = introPose();     // 마지막으로 계산한 포즈 (FIELD 중엔 착지 포즈)
  let introMix = 1;           // 1 = 중립 새벽색
  const queue = [];
  let seg = null;
  let segT = 0;

  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const lookNow = new THREE.Vector3();   // 마지막으로 바라본 점
  let view = null;            // FIELD 안 시점 이동 트윈 (ctx.view) { fromPos, fromLook, toPos, toLook, dur, t, orbitWas, resolve }
  const _a = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

  function setState(s) {
    state = s;
    hooks.onState?.(state, index);
  }

  function sfx(name, info) { hooks.onSfx?.(name, { state, index, ...info }); }

  function apply(p, offPos = null, offLook = null, k = 0) {
    poseToCart(p, _pos, _look);
    if (offPos) { _pos.addScaledVector(offPos, k); _look.addScaledVector(offLook, k); }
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
    if (seg.curve) {
      // 실제 출발 위치·시선과 곡선 출발점의 차이 (궤도 카메라·ctx.view로 옮긴 시점)
      poseToCart(seg.from, _a.pos, _a.look);
      seg.offPos = camera.position.clone().sub(_a.pos);
      seg.offLook = (seg.fromOrbit ? controls.target : lookNow).clone().sub(_a.look);
    }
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
    if (view) updateView(dt);
    if (dragging) updateDrag(dt);
    if (!seg && queue.length) next();
    if (!seg) return;

    segT += dt;
    const k = seg.dur > 0 ? Math.min(1, segT / seg.dur) : 1;
    if (seg.curve) {
      const u = ease(seg.ease || M.ease)(k);
      pose = curvePose(seg.from, seg.to, seg.curve.c1, seg.curve.c2, u);
      apply(pose, seg.offPos, seg.offLook, 1 - u);
    } else if (seg.vel) {
      pose = hermitePose(seg.from, seg.to, seg.vel, seg.dur, k);
      apply(pose);
    } else {
      pose = lerpPose(seg.from, seg.to, channelK(seg.ease || 'inOut', k));
      apply(pose);
    }
    if (seg.introFade) introMix = seg.introFrom * (1 - ease(seg.vel ? 'out' : seg.ease?.y || 'inOut')(k));

    if (k >= 1) {
      const done = seg;
      seg = null;
      pose = { ...done.to };
      done.end?.();
      if (queue.length) next();
    }
  }

  function busy() { return seg !== null || queue.length > 0 || view !== null || dragging; }

  // ---------- FIELD 안 시점 이동 (ctx.view — design-overview §2-5) ----------
  const _off = new THREE.Vector3();
  function setDistLimits(d) {
    controls.minDistance = Math.min(C.field.minDist, d ?? Infinity);
    controls.maxDistance = Math.max(C.field.maxDist, d ?? 0);
  }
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
   * i번 밭이 FIELD일 때만. opts = null(착지 시점으로 복귀) |
   *   { target: Vector3(월드), distance?, height?, dur? }
   *   distance = target까지 거리(기본: 지금 거리), height = target 기준 카메라 높이(기본: 지금 방향 유지)
   * @returns Promise — 이동이 끝나거나 FIELD를 벗어나면 resolve
   */
  function fieldView(i, opts) {
    if (state !== STATE.FIELD || i !== index || seg || queue.length) return Promise.resolve();
    endView(true);
    let toLook, toPos;
    if (!opts) {
      poseToCart(fieldPose(pose.h), _a.pos, _a.look);
      toLook = _a.look.clone(); toPos = _a.pos.clone();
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
        toPos, toLook, dur: opts?.dur ?? C.field.viewDur, t: 0,
        orbitWas: controls.enabled, resolve,
      };
      controls.enabled = false;
    });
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
    // 채널별 지금 속도 (단위/초) = 원래 보간의 수치 미분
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
      end: () => { pose.h = normH(h); if (thenDrop) drop(); else hooks.onState?.(STATE.SELECT, index); },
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

  function land(h) {
    pose = fieldPose(h);
    poseToCart(pose, _pos, _look);
    controls.target.copy(_look);
    camera.position.copy(_pos);
    camera.lookAt(_look);
    lookNow.copy(_look);
    controls.update();
    // 정면 기준 좌우 회전 제한
    const az = Math.atan2(_pos.x - _look.x, _pos.z - _look.z);
    controls.minAzimuthAngle = az - C.field.maxAzimuth;
    controls.maxAzimuthAngle = az + C.field.maxAzimuth;
    controls.enabled = true;
    setState(STATE.FIELD);
    hooks.onLanded?.(index);
  }

  /** SELECT → FIELD: 곡선 하나 (마당 위를 지나 밭 입구로 내려감) */
  function drop() {
    if (state !== STATE.SELECT) return;
    setState(STATE.DROP);
    const h = pose.h;
    push({
      to: fieldPose(h), dur: M.drop.dur, curve: { c1: M.drop.c1, c2: M.drop.c2 },
      start: () => sfx('swoop', { phase: 'drop' }),
      end: () => { sfx('land'); land(h); },
    });
  }

  function leaveField(nextState) {
    endView(false);
    setDistLimits(null);
    controls.enabled = false;
    hooks.onLeaveField?.(index);
    setState(nextState);
  }

  /** FIELD → SELECT(같은 달): DROP 곡선을 거꾸로, 지금 궤도 위치에서 출발 */
  function rise() {
    if (state !== STATE.FIELD || busy()) return;
    leaveField(STATE.RISE);
    const h = pose.h;
    push({
      to: selectPose(h), dur: M.rise.dur, curve: { c1: M.drop.c2, c2: M.drop.c1 }, fromOrbit: true,
      start: () => sfx('swoop', { phase: 'rise' }),
      end: () => enterSelect(),
    });
  }

  /** FIELD → 옆 달 FIELD: 마당 둘레를 따라 heading 45°를 이어서 도는 호 하나 (높이 살짝 올림) */
  function switchTo(dir) {
    if (state !== STATE.FIELD || busy()) return;
    leaveField(STATE.SWITCH);
    const h2 = pose.h + dir * SECTOR_RAD;
    // 베지어 꼭대기(u=0.5) 높이 = 직선 + 0.75 × 제어점 오프셋 → lift·back이 그대로 꼭대기 값이 되게
    const up = M.switch.lift / 0.75;
    const back = -M.switch.back / 0.75;
    const c = { y: up, s: back };
    push({
      to: fieldPose(h2), dur: M.switch.dur, curve: { c1: c, c2: c }, fromOrbit: true,
      start: () => {
        index = ((index + dir) % SECTOR_COUNT + SECTOR_COUNT) % SECTOR_COUNT;
        hooks.onState?.(STATE.SWITCH, index);
        sfx('swoop', { phase: 'switch' });
      },
      end: () => { sfx('land'); land(normH(h2)); },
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
    // 마지막 움직임 후 오래 멈춰 있었으면 플릭 없음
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
    if (state === STATE.FIELD) leaveField(STATE.SELECT);
    index = i;
    const h = i * SECTOR_RAD;
    introMix = 0;
    if (target === STATE.ENTRY || target === STATE.INTRO) {
      pose = introPose(); introMix = 1; apply(pose); setState(STATE.ENTRY);
    } else if (target === STATE.FIELD) {
      land(h);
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
    busy,
    update,
    startIntro, skipIntro,
    rotate, rotateTo, drop, rise, switchTo,
    fieldView,
    dragStart, dragMove, dragEnd,
    jump,
  };
}
