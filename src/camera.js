// 카메라 감독 (design-camera): INTRO → SELECT ⇄ DROP → FIELD → RISE / SWITCH.
// 배치 0 = 흐름이 도는 뼈대. 연출 다듬기는 배치 1 (wt-a).
//
// 포즈 = { h, s, y, ls, ly } : heading h 방향 수평선 위에서
//   카메라 = polar(h, s, y), 시선 = polar(h, ls, ly). s<0이면 마당 반대편.
// 키프레임 세그먼트를 순서대로 재생한다 (design-camera §공통).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { MID_R, SECTOR_COUNT, SECTOR_RAD, indexOfHeading, polar } from './layout.js';

const C = CONFIG.camera;

const EASE = {
  linear: (k) => k,
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
  in: (k) => k * k * k,
  out: (k) => 1 - Math.pow(1 - k, 3),
};

export const STATE = Object.freeze({
  ENTRY: 'ENTRY', INTRO: 'INTRO', SELECT: 'SELECT', DROP: 'DROP',
  FIELD: 'FIELD', RISE: 'RISE', SWITCH: 'SWITCH',
});

const selectPose = (h) => ({ h, s: -C.select.dist, y: C.select.y, ls: MID_R, ly: 0 });
const topPose = (h, y) => ({ h, s: MID_R, y, ls: MID_R + 0.05, ly: 0 });
const fieldPose = (h) => ({ h, s: MID_R - C.field.back, y: C.field.eyeY, ls: MID_R, ly: C.field.lookY });
const introPose = () => ({ h: 0, s: 0, y: C.introStartY, ls: 0.05, ly: 0 });

function poseToCart(p, pos = new THREE.Vector3(), look = new THREE.Vector3()) {
  polar(p.h, p.s, p.y, pos);
  polar(p.h, p.ls, p.ly, look);
  return { pos, look };
}

/**
 * @param deps { camera, canvas, controls, hooks }
 *   hooks: { onState(state, index), onLanded(index), onLeaveField(index) }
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
  let shakeLeft = 0;
  let shakeDur = 0;

  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  let view = null;            // FIELD 안 시점 이동 트윈 (ctx.view) { fromPos, fromLook, toPos, toLook, dur, t, orbitWas, resolve }
  const _a = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const _b = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

  function setState(s) {
    state = s;
    hooks.onState?.(state, index);
  }

  function setFilter(on) {
    canvas.style.filter = on ? `saturate(${C.desat}) blur(${C.blurPx}px)` : 'saturate(1) blur(0px)';
  }

  function apply(p) {
    poseToCart(p, _pos, _look);
    camera.position.copy(_pos).add(shake);
    camera.lookAt(_look);
  }

  function push(s) { queue.push(s); }

  /** 세그먼트: { to: pose | {cart}, dur, ease, hold, shake, start(), end() } — from은 시작 시점의 현재 값 */
  function next() {
    seg = queue.shift() || null;
    segT = 0;
    if (!seg) return;
    seg.from = seg.fromCart
      ? { cart: { pos: camera.position.clone().sub(shake), look: controls.target.clone() } }
      : { ...pose };
    seg.start?.();
  }

  function lerpPose(a, b, k) {
    return {
      h: a.h + (b.h - a.h) * k,
      s: a.s + (b.s - a.s) * k,
      y: a.y + (b.y - a.y) * k,
      ls: a.ls + (b.ls - a.ls) * k,
      ly: a.ly + (b.ly - a.ly) * k,
    };
  }

  function update(dt) {
    if (shakeLeft > 0) {
      shakeLeft -= dt;
      const amp = C.drop.shake * Math.max(0, shakeLeft / shakeDur);
      shake.set((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
    } else {
      shake.set(0, 0, 0);
    }

    if (view) updateView(dt);
    if (!seg && queue.length) next();
    if (!seg) return;

    segT += dt;
    const move = seg.dur;
    const k = move > 0 ? Math.min(1, segT / move) : 1;
    const e = EASE[seg.ease || 'inOut'](k);

    if (seg.from.cart) {
      const a = seg.from.cart;
      poseToCart(seg.to, _b.pos, _b.look);
      _pos.lerpVectors(a.pos, _b.pos, e);
      _look.lerpVectors(a.look, _b.look, e);
      camera.position.copy(_pos).add(shake);
      camera.lookAt(_look);
      if (k >= 1) pose = { ...seg.to };
    } else {
      pose = lerpPose(seg.from, seg.to, e);
      apply(pose);
    }
    if (seg.introFade) introMix = 1 - e;

    if (segT >= move + (seg.hold || 0)) {
      const done = seg;
      seg = null;
      done.end?.();
      if (queue.length) next();
    }
  }

  function busy() { return seg !== null || queue.length > 0 || view !== null; }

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
  function startIntro() {
    if (state !== STATE.ENTRY) return;
    setState(STATE.INTRO);
    push({
      to: selectPose(0), dur: C.introDur, ease: 'inOut', introFade: true,
      end: () => { introMix = 0; enterSelect(); },
    });
  }

  function skipIntro() {
    if (state !== STATE.INTRO || !seg) return;
    // 남은 진행을 introSkipDur 안에 끝냄
    const k = Math.min(1, segT / seg.dur);
    seg.from = lerpPose(seg.from, seg.to, EASE.inOut(k));
    seg.dur = C.introSkipDur;
    segT = 0;
  }

  function enterSelect() {
    setState(STATE.SELECT);
  }

  function rotate(dir, thenDrop = false) {
    if (state !== STATE.SELECT || busy()) return;
    index = ((index + dir) % SECTOR_COUNT + SECTOR_COUNT) % SECTOR_COUNT;
    const h = pose.h + dir * SECTOR_RAD;
    push({
      to: selectPose(h), dur: C.rotateDur, ease: 'inOut',
      start: () => hooks.onState?.(STATE.SELECT, index),
      end: () => { pose.h = normH(h); if (thenDrop) drop(); else hooks.onState?.(STATE.SELECT, index); },
    });
  }

  /** 가장 짧은 방향으로 i번 밭까지 회전 */
  function rotateTo(i, thenDrop = false) {
    if (state !== STATE.SELECT || busy()) return;
    let d = i - index;
    if (d > SECTOR_COUNT / 2) d -= SECTOR_COUNT;
    if (d < -SECTOR_COUNT / 2) d += SECTOR_COUNT;
    if (d === 0) { if (thenDrop) drop(); return; }
    index = i;
    const h = pose.h + d * SECTOR_RAD;
    push({
      to: selectPose(h), dur: C.rotateDur * Math.min(2, Math.abs(d) ** 0.5), ease: 'inOut',
      start: () => hooks.onState?.(STATE.SELECT, index),
      end: () => { pose.h = normH(h); if (thenDrop) drop(); else hooks.onState?.(STATE.SELECT, index); },
    });
  }

  function dropSegments(h, fromY) {
    const D = C.drop;
    push({ to: topPose(h, fromY), dur: D.prepDur, ease: 'inOut', start: () => setFilter(true) });
    for (const y of D.steps) {
      push({
        to: topPose(h, y), dur: D.stepDur, ease: 'in', hold: D.stepHold,
        end: () => {},
        start() { this._shakeAt = true; },
      });
    }
    push({
      to: fieldPose(h), dur: D.landDur, ease: 'inOut',
      start: () => setFilter(false),
      end: () => land(h),
    });
  }

  function land(h) {
    pose = fieldPose(h);
    poseToCart(pose, _pos, _look);
    controls.target.copy(_look);
    camera.position.copy(_pos);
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
    dropSegments(pose.h, C.select.y);
  }

  function leaveField(nextState) {
    endView(false);
    setDistLimits(null);
    controls.enabled = false;
    hooks.onLeaveField?.(index);
    setState(nextState);
  }

  function riseSegments(h) {
    const D = C.drop;
    push({ to: topPose(h, D.steps[D.steps.length - 1]), dur: D.landDur, ease: 'inOut', fromCart: true, start: () => setFilter(true) });
    const ups = [...D.steps].reverse().slice(1).concat([C.select.y]);
    for (const y of ups) push({ to: topPose(h, y), dur: D.stepDur, ease: 'out', hold: D.stepHold });
  }

  function rise() {
    if (state !== STATE.FIELD || busy()) return;
    leaveField(STATE.RISE);
    const h = pose.h;
    riseSegments(h);
    push({
      to: selectPose(h), dur: D_RET(), ease: 'inOut',
      start: () => setFilter(false),
      end: () => enterSelect(),
    });
  }

  function switchTo(dir) {
    if (state !== STATE.FIELD || busy()) return;
    leaveField(STATE.SWITCH);
    const h = pose.h;
    riseSegments(h);
    push({ to: topPose(h, C.switchY), dur: 0.3, ease: 'out' });
    const h2 = h + dir * SECTOR_RAD;
    push({
      to: topPose(h2, C.switchY), dur: C.switchMoveDur, ease: 'inOut',
      start: () => { index = ((index + dir) % SECTOR_COUNT + SECTOR_COUNT) % SECTOR_COUNT; hooks.onState?.(STATE.SWITCH, index); },
    });
    dropSegments(h2, C.switchY);
  }

  const D_RET = () => C.drop.prepDur * 1.5;

  function normH(h) {
    const T = Math.PI * 2;
    return ((h % T) + T) % T;
  }

  // ---------- 드래그 회전 (SELECT) ----------
  let dragBase = null;
  function dragStart() {
    if (state !== STATE.SELECT || busy()) return false;
    dragBase = pose.h;
    return true;
  }
  function dragMove(dxPx) {
    if (dragBase === null) return;
    pose = selectPose(dragBase - (dxPx / C.dragPxPerSector) * SECTOR_RAD);
    apply(pose);
    hooks.onDrag?.(indexOfHeading(pose.h));
  }
  function dragEnd() {
    if (dragBase === null) return;
    dragBase = null;
    const i = Math.round(pose.h / SECTOR_RAD);
    index = ((i % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT;
    const h = i * SECTOR_RAD;
    push({
      to: selectPose(h), dur: 0.4, ease: 'out',
      end: () => { pose.h = normH(h); hooks.onState?.(STATE.SELECT, index); },
    });
  }

  // ---------- 스크린샷용 즉시 이동 ----------
  function jump(target, i = 0) {
    queue.length = 0; seg = null; shake.set(0, 0, 0); shakeLeft = 0;
    setFilter(false);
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

  // 흔들림: 단계 세그먼트가 끝나는 순간(정지 시작) 걸기
  const origUpdate = update;
  function updateWithShake(dt) {
    const before = seg;
    const beforeT = segT;
    origUpdate(dt);
    if (before && before._shakeAt && beforeT < before.dur && (segT >= before.dur || seg !== before)) {
      shakeDur = shakeLeft = before.hold || 0.25;
      before._shakeAt = false;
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
    update: updateWithShake,
    startIntro, skipIntro,
    rotate, rotateTo, drop, rise, switchTo,
    fieldView,
    dragStart, dragMove, dragEnd,
    jump,
  };
}
