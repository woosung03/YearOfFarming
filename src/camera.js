// 카메라 감독 (design-camera): INTRO → SELECT ⇄ DROP → FIELD → RISE / SWITCH.
//
// 포즈 = { h, s, y, ls, ly } : heading h 방향 수평선 위에서
//   카메라 = polar(h, s, y), 시선 = polar(h, ls, ly). s<0이면 마당 반대편.
// 키프레임 세그먼트를 순서대로 재생한다 (design-camera §공통). 세그먼트 종류:
//   포즈 보간   { to, dur, ease(이름 | 채널별 {h,s,y,ls,ly}), hold, bump{y} }
//   호(arc)     { to, arc: true, arcEase{ang,r,look}, fromOrbit } — 시선점 기준 구면 보간
//               (착지 스윕·상승 시작: 출발점이 궤도 카메라라 자유로운 구간)
//   준비·마당 복귀는 포즈 보간 + bump(높이 sin² 종 모양) — 밭 중심을 보며 마당 위를 넘어감
//   단계(dash)  { dash: ±1 } — 급하강/급상승 + 정지(hold) 동안 관성 바운스·흔들림, 휙 훅
// 탈색·블러는 CSS 트랜지션이 아니라 여기서 프레임마다 단계에 맞춰 쓴다 (fadeFilter·writeFilter).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MID_R, SECTOR_COUNT, SECTOR_RAD, indexOfHeading, polar } from './layout.js';

const C = CONFIG.camera;
const D = C.drop;

const EASE = {
  linear: (k) => k,
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  inOutCubic: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  inOutSine: (k) => -(Math.cos(Math.PI * k) - 1) / 2,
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

const selectPose = (h) => ({ h, s: -C.select.dist, y: C.select.y, ls: MID_R, ly: 0 });
const topPose = (h, y) => ({ h, s: MID_R, y, ls: MID_R + 0.05, ly: 0 });
const fieldPose = (h) => ({ h, s: MID_R - C.field.back, y: C.field.eyeY, ls: MID_R, ly: C.field.lookY });
const introPose = () => ({ h: C.intro.twist, s: 0, y: C.introStartY, ls: 0.05, ly: 0 });

function poseToCart(p, pos = new THREE.Vector3(), look = new THREE.Vector3()) {
  polar(p.h, p.s, p.y, pos);
  polar(p.h, p.ls, p.ly, look);
  return { pos, look };
}

const POSE_KEYS = ['h', 's', 'y', 'ls', 'ly'];
const shortAngle = (d) => Math.atan2(Math.sin(d), Math.cos(d));

/**
 * @param deps { camera, canvas, controls, hooks }
 *   hooks: { onState(state, index), onLanded(index), onLeaveField(index), onDrag(index),
 *            onSfx(name, info) — 효과음 자리 (사운드 미정, 지금은 빈 훅) }
 */
export function createCameraDirector({ camera, canvas, controls, hooks }) {
  let state = STATE.ENTRY;
  let index = 0;              // 현재(정면) 밭 인덱스
  let pose = introPose();     // 마지막으로 계산한 포즈 (FIELD 중엔 착지 포즈)
  let introMix = 1;           // 1 = 중립 새벽색
  const queue = [];
  let seg = null;
  let segT = 0;

  const shake = new THREE.Vector3();
  let bounce = null;          // { t, dur, amp, dir } — 단계 정지 순간의 관성 바운스

  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const lookNow = new THREE.Vector3();   // 세그먼트가 마지막으로 바라본 점 (호 시작점)
  let view = null;            // FIELD 안 시점 이동 트윈 (ctx.view) { fromPos, fromLook, toPos, toLook, dur, t, orbitWas, resolve }
  const _a = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

  function setState(s) {
    state = s;
    hooks.onState?.(state, index);
  }

  function sfx(name, info) { hooks.onSfx?.(name, { state, index, ...info }); }

  // ---------- 탈색·블러 (단계 동기) ----------
  // sat·blur는 각자 from→to 선형 페이드, 단계 급하강 동안엔 블러 펄스(sin)를 더한다.
  const filt = {
    sat: { v: 1, from: 1, to: 1, t: 0, dur: 0 },
    blur: { v: 0, from: 0, to: 0, t: 0, dur: 0 },
    str: '',
  };
  function fadeFilter(on, dur = C.filterMs / 1000, blurDur = dur) {
    const set = (ch, to, d) => { ch.from = ch.v; ch.to = to; ch.t = 0; ch.dur = d; };
    set(filt.sat, on ? C.desat : 1, dur);
    set(filt.blur, on ? C.blurPx : 0, blurDur);
  }
  function snapFilter(on) {
    fadeFilter(on, 0, 0);
    stepFilter(0);
    writeFilter(0);
  }
  function stepFilter(dt) {
    for (const ch of [filt.sat, filt.blur]) {
      ch.t += dt;
      const k = ch.dur > 0 ? Math.min(1, ch.t / ch.dur) : 1;
      ch.v = ch.from + (ch.to - ch.from) * EASE.inOutSine(k);
    }
  }
  function writeFilter(pulse) {
    const sat = filt.sat.v;
    const blur = filt.blur.v + D.dashBlurPx * pulse;
    const str = sat > 0.995 && blur < 0.02 ? 'none' : `saturate(${sat.toFixed(3)}) blur(${blur.toFixed(2)}px)`;
    if (str !== filt.str) { canvas.style.filter = str; filt.str = str; }
  }

  // ---------- 흔들림: 단계 정지 순간 관성 바운스 ----------
  // 진행 방향으로 조금 더 밀렸다가 감쇠 진동하며 돌아온다 (0에서 시작 → 위치 연속).
  // 진폭 = 기본 + 높이 비례 (낮을수록 같은 m가 크게 보이므로).
  function startBounce(dir, y, dur) {
    bounce = { t: 0, dur: Math.max(dur, 0.15), amp: D.shake + D.shakeRel * y, dir };
    sfx('thud', { y });
  }
  function stepShake(dt) {
    if (!bounce) { shake.set(0, 0, 0); return; }
    bounce.t += dt;
    const b = bounce;
    if (b.t >= b.dur) { bounce = null; shake.set(0, 0, 0); return; }
    const env = Math.exp(-b.t / (b.dur * D.shakeDecay));
    const a = b.amp * env;
    const j = a * D.shakeJitter;
    shake.set(
      (Math.random() - 0.5) * j,
      b.dir * a * Math.sin(Math.PI * 2 * D.shakeHz * b.t) + (Math.random() - 0.5) * j,
      (Math.random() - 0.5) * j,
    );
  }

  function apply(p) {
    poseToCart(p, _pos, _look);
    camera.position.copy(_pos).add(shake);
    camera.lookAt(_look);
    lookNow.copy(_look);
  }

  function push(s) { queue.push(s); }

  function next() {
    seg = queue.shift() || null;
    segT = 0;
    if (!seg) return;
    if (seg.arc) {
      const fromLook = seg.fromOrbit ? controls.target : lookNow;
      seg.from = { pos: camera.position.clone().sub(shake), look: fromLook.clone() };
    } else {
      seg.from = { ...pose };
    }
    if (seg.dash) sfx('whoosh', { to: seg.to.y });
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

  // 호(arc): 시선점은 직선, 카메라는 시선점 기준 구면 좌표(거리·천정각·방위)로 보간.
  const _offA = new THREE.Vector3();
  const _offB = new THREE.Vector3();
  const _toPos = new THREE.Vector3();
  const _toLook = new THREE.Vector3();
  function arcStep(s, k) {
    poseToCart(s.to, _toPos, _toLook);
    const ae = s.arcEase || {};
    const kAng = ease(ae.ang || 'inOutSine')(k);
    const kR = ease(ae.r || 'inOutSine')(k);
    const kLook = ease(ae.look || 'inOutSine')(k);
    _offA.copy(s.from.pos).sub(s.from.look);
    _offB.copy(_toPos).sub(_toLook);
    const rA = _offA.length(), rB = _offB.length();
    const thA = Math.acos(THREE.MathUtils.clamp(_offA.y / rA, -1, 1));
    const thB = Math.acos(THREE.MathUtils.clamp(_offB.y / rB, -1, 1));
    const azA = Math.atan2(_offA.x, _offA.z);
    const azB = Math.atan2(_offB.x, _offB.z);
    const r = rA + (rB - rA) * kR;
    const th = thA + (thB - thA) * kAng;
    const az = azA + shortAngle(azB - azA) * kAng;
    _look.lerpVectors(s.from.look, _toLook, kLook);
    _pos.set(Math.sin(th) * Math.sin(az), Math.cos(th), Math.sin(th) * Math.cos(az)).multiplyScalar(r).add(_look);
    camera.position.copy(_pos).add(shake);
    camera.lookAt(_look);
    lookNow.copy(_look);
  }

  let clock = 0;              // director 시계 (드래그 속도 측정용)
  function update(dt) {
    clock += dt;
    stepShake(dt);
    stepFilter(dt);
    if (view) updateView(dt);
    if (dragging) updateDrag(dt);
    if (!seg && queue.length) next();

    let pulse = 0;
    if (seg) {
      segT += dt;
      const move = seg.dur;
      const k = move > 0 ? Math.min(1, segT / move) : 1;

      if (seg.arc) {
        arcStep(seg, k);
        if (k >= 1) pose = { ...seg.to };
      } else {
        pose = lerpPose(seg.from, seg.to, channelK(seg.ease || 'inOut', k));
        if (seg.bump) pose.y += seg.bump.y * Math.sin(Math.PI * k) ** 2;
        apply(pose);
      }
      if (seg.introFade) introMix = seg.introFrom * (1 - ease(seg.ease?.y || 'inOut')(k));
      if (seg.dash) {
        if (segT < move) pulse = Math.sin(Math.PI * Math.min(1, segT / move));
        else if (!seg._bounced) { seg._bounced = true; startBounce(seg.dash, seg.to.y, seg.hold || 0); }
      }

      if (segT >= move + (seg.hold || 0)) {
        const done = seg;
        seg = null;
        done.end?.();
        if (queue.length) next();
      }
    }
    writeFilter(pulse);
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

  /** 남은 진행을 introSkipDur 안에 끝냄 — 지금 속도를 살려 감속(ease out)하며 도착 */
  function skipIntro() {
    if (state !== STATE.INTRO || !seg || seg.skipped) return;
    seg.from = { ...pose };
    seg.introFrom = introMix;
    seg.ease = { all: 'out', y: 'out' };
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

  const dashSeg = (h, y, dir) => ({ to: topPose(h, y), dur: D.stepDur, ease: D.dashEase, hold: D.stepHold, dash: dir });

  /** 준비(호) → 끊김 하강 3단 → 착지 스윕(호). prep=false면 이미 밭 위 부감(SWITCH) */
  function dropSegments(h, prep = true) {
    if (prep) {
      push({
        to: topPose(h, C.select.y + D.prepRise), dur: D.prepDur, ease: D.prepEase, bump: { y: D.prepBump },
        start: () => { fadeFilter(true, D.prepDur); sfx('swoop', { phase: 'prep' }); },
      });
    }
    for (const y of D.steps) push(dashSeg(h, y, -1));
    push({
      to: fieldPose(h), dur: D.landDur, arc: true, arcEase: D.landEase,
      start: () => { fadeFilter(false, D.landDur, D.landBlurDur); sfx('swoop', { phase: 'land' }); },
      end: () => { sfx('land'); land(h); },
    });
  }

  function land(h) {
    pose = fieldPose(h);
    poseToCart(pose, _pos, _look);
    controls.target.copy(_look);
    camera.position.copy(_pos);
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

  function drop() {
    if (state !== STATE.SELECT) return;
    setState(STATE.DROP);
    dropSegments(pose.h, true);
  }

  function leaveField(nextState) {
    endView(false);
    setDistLimits(null);
    controls.enabled = false;
    hooks.onLeaveField?.(index);
    setState(nextState);
  }

  /** 상승 스윕(호, 궤도 카메라 위치에서) → 끊김 상승 3단 (7 → 18 → 40 → 70) */
  function riseSegments(h) {
    const low = D.steps[D.steps.length - 1];
    push({
      to: topPose(h, low), dur: D.riseDur, arc: true, fromOrbit: true, arcEase: D.riseEase,
      start: () => { fadeFilter(true); sfx('swoop', { phase: 'rise' }); },
    });
    const ups = [...D.steps].reverse().slice(1).concat([C.select.y]);
    for (const y of ups) push(dashSeg(h, y, +1));
  }

  function rise() {
    if (state !== STATE.FIELD || busy()) return;
    leaveField(STATE.RISE);
    const h = pose.h;
    riseSegments(h);
    push({
      to: selectPose(h), dur: D.returnDur, ease: D.returnEase, bump: { y: D.prepBump },
      start: () => { fadeFilter(false, D.returnDur); sfx('swoop', { phase: 'return' }); },
      end: () => enterSelect(),
    });
  }

  /** RISE 3단 → 한 번의 호 비행(heading 이동 + y 70→140→70 종 모양) → DROP 3단 → 착지 */
  function switchTo(dir) {
    if (state !== STATE.FIELD || busy()) return;
    leaveField(STATE.SWITCH);
    const h = pose.h;
    riseSegments(h);
    const h2 = h + dir * SECTOR_RAD;
    push({
      to: topPose(h2, C.select.y), dur: C.switchDur,
      ease: { all: C.switchEase }, bump: { y: C.switchY - C.select.y },
      start: () => {
        index = ((index + dir) % SECTOR_COUNT + SECTOR_COUNT) % SECTOR_COUNT;
        hooks.onState?.(STATE.SWITCH, index);
        sfx('swoop', { phase: 'switch' });
      },
    });
    dropSegments(h2, false);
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
    queue.length = 0; seg = null; shake.set(0, 0, 0); bounce = null; dragging = false;
    snapFilter(false);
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
  snapFilter(false);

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
