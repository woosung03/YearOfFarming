// 「한해 농사」 진입점: 렌더러·허브 씬·무대 호스트·루프·입력 배선 (C안 — design-overview §2-0).
// 허브 = 하늘 섬 위 원 그래프(src/world.js) + 섬·문(src/hub/). 달 무대 = stages/mXX.js — 들어갈 때 load, 나올 때 dispose.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from './src/config.js';
import { indexOfMonth } from './src/layout.js';
import { createWorld } from './src/world.js';
import { createSky } from './src/sky.js';
import { createBarn } from './src/barn.js';
import { createUI } from './src/ui.js';
import { createIsland } from './src/hub/island.js';
import { createDoors, doorLightColor } from './src/hub/doors.js';
import { createStageHost } from './src/stage-host.js';
import { createPerf } from './src/perf.js';
import { createCameraDirector, STATE } from './src/camera.js';

const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');   // tools/shot 전용: 입구 생략 + window.__yof
const PERF = params.has('perf');   // 성능 오버레이 (design-overview §2-7)

// ---------- 렌더러·허브 씬 ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.render.maxPixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const C = CONFIG.camera;
const camera = new THREE.PerspectiveCamera(C.fov, window.innerWidth / window.innerHeight, C.near, C.far);

const controls = new OrbitControls(camera, canvas);
controls.enabled = false;
controls.enableDamping = true;
controls.enablePan = false;

const world = createWorld(scene);
const sky = createSky(scene);
const barn = createBarn(scene);
const island = createIsland(scene);
const doors = createDoors(scene);
const ui = createUI();
const perf = createPerf(renderer, { show: PERF });

// ---------- 엔딩 (design-ui — 사용자 2026-12-10 ★) ----------
// 8번째 도장 → 다음에 마당(SELECT)에 멈춰 선 순간 시작: 12월 쪽으로 돌고, 하늘이 금빛 새벽으로, 문구 + 처음으로(R)
const EN = CONFIG.ending;
const ending = { pending: false, active: false, t: 0, shown: false };
function startEnding() {
  ending.pending = false;
  ending.active = true;
  ending.t = 0;
  ending.shown = false;
  ui.hideHint();
  ui.hideSummary();
  director.rotateTo(indexOfMonth(EN.month));
}
function updateEnding(dt) {
  if (ending.pending && !ending.active && director.state === STATE.SELECT && !director.busy()) startEnding();
  if (!ending.active) return;
  ending.t += dt;
  const k = THREE.MathUtils.smoothstep(ending.t, 0, EN.rise);
  sky.override({ ...EN.sky, weight: k });
  if (!ending.shown && ending.t >= EN.textDelay) { ending.shown = true; ui.showEnding(); }
}
function restart() {
  ending.pending = ending.active = ending.shown = false;
  sky.override(null);
  ui.hideEnding();
  ui.resetStamps();
  director.jump(STATE.ENTRY);
  ui.showEntry();
}

// ---------- 카메라 감독 + 무대 호스트 ----------
let director = null;
const host = createStageHost({ renderer, camera, controls, ui, perf, director: () => director });
director = createCameraDirector({
  camera, controls,
  hooks: {
    onState(state, index) {
      if (state === STATE.SELECT && ending.active) {
        ui.hideHint();
      } else if (state === STATE.SELECT) {
        ui.showHint(CONFIG.layout.months[index]);
        world.setHighlight(index);
      } else {
        ui.hideHint();
        world.setHighlight(-1);
      }
    },
    onDrag(index) { ui.showHint(CONFIG.layout.months[index]); world.setHighlight(index); },
    loadStage: (index) => host.load(index),
    showStage: (index) => host.show(index),
    hideStage: () => host.hide(),
    onLoadFail() { ui.toast('이 달을 불러오지 못했어요. Enter로 다시 들어가 보세요'); },
    onLanded(index) {
      ui.showCard(CONFIG.layout.months[index]);
      host.enter();
      host.prefetchAround(index);
    },
    onLeaveField() {
      ui.hideCard();
      host.exit();
    },
    // 효과음 자리 (사운드 범위 밖). name = 'swoop'(전환 시작: info.phase = drop·rise·switch) | 'door'(문간 통과) | 'land'(무대 착지)
    onSfx(name, info) {},
  },
});

ui.onBack(() => director.rise());
ui.onStamp((_m, n) => { if (n >= CONFIG.layout.months.length) ending.pending = true; });
ui.onRestart(restart);

// ---------- 입력 ----------
function enter() {
  if (director.state !== STATE.ENTRY) return;
  ui.fadeEntry();
  director.startIntro();
  setTimeout(() => ui.hideEntry(), 1500);
}
document.getElementById('entry').addEventListener('click', enter);

window.addEventListener('keydown', (ev) => {
  if (ending.active) {
    if (ev.key === 'r' || ev.key === 'R') restart();
    return;
  }
  if (ui.summaryOpen()) {
    if (ev.key === 'Escape') ui.hideSummary();
    return;
  }
  switch (director.state) {
    case STATE.ENTRY: enter(); break;
    case STATE.INTRO: director.skipIntro(); break;
    case STATE.SELECT:
      if (ev.key === 'ArrowRight') director.rotate(+1);
      else if (ev.key === 'ArrowLeft') director.rotate(-1);
      else if (ev.key === 'Enter') director.drop();
      break;
    case STATE.FIELD:
      if (ev.key === 'Escape') director.rise();
      else if (ev.key === 'ArrowRight') director.switchTo(+1);
      else if (ev.key === 'ArrowLeft') director.switchTo(-1);
      else if (ev.key !== 'Enter' && ev.key !== 'r' && ev.key !== 'R') host.key(ev);
      break;
    default: break;   // 전환 중 입력 무시 (큐잉 없음)
  }
});

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null;   // { x, y, dragging }

function setNdc(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
}

function pickSelect() {
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects([...world.sectors, barn.group], true);
  return hits[0]?.object.userData ?? null;
}

canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('pointerdown', (ev) => {
  setNdc(ev);
  if (ending.active) return;
  if (director.state === STATE.INTRO) { director.skipIntro(); return; }
  if (director.state === STATE.SELECT && ev.button === 0) {
    down = { x: ev.clientX, y: ev.clientY, dragging: false };
  }
  if (director.state === STATE.FIELD) host.pointer('down', ev, ndc);
});
window.addEventListener('pointermove', (ev) => {
  setNdc(ev);
  if (down && director.state === STATE.SELECT) {
    const dx = ev.clientX - down.x;
    if (!down.dragging && Math.abs(dx) > 6) down.dragging = director.dragStart();
    if (down.dragging) director.dragMove(dx);
  }
  if (director.state === STATE.FIELD) host.pointer('move', ev, ndc);
});
window.addEventListener('pointerup', (ev) => {
  setNdc(ev);
  if (down) {
    if (down.dragging) director.dragEnd();
    else if (director.state === STATE.SELECT) {
      const picked = pickSelect();
      if (picked?.pick === 'barn') ui.showSummary();
      else if (picked?.pick === 'sector') director.rotateTo(picked.index, true);
    }
    down = null;
  }
  if (director.state === STATE.FIELD) host.pointer('up', ev, ndc);
});

// 마우스 휠 = SELECT 회전 (deltaY 누적, 전환 중엔 버림 — 큐잉 없음). FIELD 휠은 OrbitControls 줌.
let wheelAcc = 0;
canvas.addEventListener('wheel', (ev) => {
  if (director.state !== STATE.SELECT || ending.active) { wheelAcc = 0; return; }
  ev.preventDefault();
  if (director.busy()) { wheelAcc = 0; return; }
  wheelAcc += ev.deltaMode === 1 ? ev.deltaY * 40 : ev.deltaY;
  if (Math.abs(wheelAcc) >= C.wheelPerSector) {
    director.rotate(wheelAcc > 0 ? +1 : -1);
    wheelAcc = 0;
  }
}, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  host.resize(window.innerWidth, window.innerHeight);
});

// 덮개 색 = 바라보는 달의 문빛 (지평선색 → 흰빛, 연속 인덱스로 보간 — 옆 달로 갈 때 색이 튀지 않게)
const _veil = new THREE.Color();
function veilColor(f) {
  return `#${doorLightColor(f, _veil).getHexString()}`;
}

// ---------- 루프 ----------
const timer = new THREE.Timer();
timer.connect(document);   // 탭이 숨겨졌다 돌아올 때 dt 튐 방지
function step(dt, t) {
  director.update(dt);
  updateEnding(dt);
  ui.setVeil(director.veil, veilColor(director.blend));
  ui.setLoading(director.waiting);
  if (controls.enabled) controls.update();
  if (host.active) {
    // 무대만 존재: 허브는 갱신도 그리기도 멈춤 (원칙 1)
    host.update(dt, t);
  } else {
    sky.setCameraHeight(camera.position.y);
    sky.setBlend(director.blend, director.introMix);
    barn.setBlend(director.blend);
    doors.update(director.doors);
    island.update(dt, director.blend);
  }
}
/** 그리기만 — 무대면 'stage', 허브면 'hub' */
function draw() {
  if (host.render()) return 'stage';
  renderer.render(scene, camera);
  return 'hub';
}
function frame() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();
  perf.begin();
  step(dt, t);
  perf.end(draw());
}

// ?shot&freeze = 시간 고정 (tools/shot H1): 루프를 멈추고 __yof.advance(초)만 시간을 민다.
// index.html의 shot 전용 인라인 스크립트가 performance.now를 가상 시계(__yofClock)로 바꿔 둠 → 무대의 실시간 시계도 같이 멈춘다.
const FREEZE = SHOT && params.has('freeze') && !!window.__yofClock;
let vt = 0;
renderer.setAnimationLoop(FREEZE ? null : frame);

if (SHOT) {
  if (!params.has('flow')) ui.hideEntry();   // ?shot&flow = 입구부터 실제 입력으로
  window.__yof = {
    ready: true,
    config: CONFIG,
    /** 허브 씬 (진단용 — draw call 세기 등) */
    hubScene: scene,
    get state() { return director.state; },
    get busy() { return director.busy(); },
    get veil() { return director.veil; },
    /** 달 인덱스별 문 열림 0..1 */
    get doors() { return Array.from(director.doors); },
    /** 지금 보이는 무대의 달 (허브면 null) */
    get stageMonth() { return host.activeMonth; },
    get introK() { return host.introK; },
    /** 엔딩: { pending, active, shown } · ending() = 도장 8개 찍고 SELECT(3월)로 → 엔딩 시작 */
    get ending() { return { ...ending }; },
    stampAll() { for (const m of CONFIG.layout.months) ui.stamp(m); },
    get stampCount() { return ui.stampCount(); },
    /** state: 'ENTRY' | 'SELECT' | 'FIELD', month: 3..12 — FIELD는 무대 load가 끝나야 state === 'FIELD' */
    goto(state, month = 3) { director.jump(state, indexOfMonth(month)); },
    /** 지금 무대의 ctx (그 달 무대가 보일 때만) */
    ctx(month) { return host.active?.month === month ? host.active.ctx : null; },
    /** 무대 좌표 → 화면 픽셀 [x, y] (그 달 무대가 보일 때) */
    project(month, [x, y, z]) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      const r = canvas.getBoundingClientRect();
      return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
    },
    /** 카메라 궤적 기록용: [x, y, z, 시선 pitch(°)] */
    get cam() {
      const d = camera.getWorldDirection(new THREE.Vector3());
      return [...camera.position.toArray(), THREE.MathUtils.radToDeg(Math.asin(-d.y))];
    },
    /** 성능 창 통계 (tools/shot --perf): reset() → n초 → read() */
    perf: { reset: () => perf.reset(), read: () => perf.read() },
    /** 지금 무대 객체 (그 달 무대가 보일 때만) — stage.poster로 내부 진행 상태를 읽는다 */
    stage(month) { return host.active?.month === month ? host.active.stage : null; },
    /** 무대 내부 진행 상태 { phase, … } (무대가 poster를 돌려줄 때만) */
    poster(month) { return host.active?.month === month ? (host.active.stage.poster ?? null) : null; },
    /** OrbitControls를 거치지 않고 무대에 바로 포인터 (화면 픽셀 x, y) — buttons: 누른 상태 1, 뗀 상태 0 */
    pointer(type, x, y, buttons = type === 'up' ? 0 : 1) {
      const native = { clientX: x, clientY: y, button: 0, buttons, pointerType: 'mouse' };
      setNdc(native);
      if (director.state === STATE.FIELD) host.pointer(type, native, ndc);
    },
    /** 시간 고정 모드인지 (?shot&freeze) */
    freeze: FREEZE,
    /** 고정 모드의 가상 시간(초) */
    get time() { return vt; },
    /**
     * 고정 모드: sec초를 1/fps 고정 간격으로 진행. every 스텝마다 한 번 그리고 한 틱 양보(비동기 GPU 읽기·로드가 돌게).
     * 같은 명령 = 같은 화면 (H1). 고정 모드가 아니면 실제 시간으로 sec초 기다림.
     */
    async advance(sec, { fps = 60, every = 1 } = {}) {
      if (!FREEZE) { await new Promise((r) => setTimeout(r, sec * 1000)); return null; }
      const h = 1 / fps;
      let n = Math.max(1, Math.round(sec * fps));
      while (n > 0) {
        const k = Math.min(n, every);
        for (let i = 0; i < k; i++) { vt += h; window.__yofClock.set(vt * 1000); step(h, vt); }
        n -= k;
        perf.begin();
        perf.end(draw());
        await new Promise((r) => setTimeout(r, 0));
      }
      return vt;
    },
    /** 조건이 참이 될 때까지 진행 (고정 모드면 가상 시간, 아니면 실제 시간) — 시간 초과면 false */
    async until(pred, { max = 60, stepSec = 0.1, ...o } = {}) {
      for (let s = 0; s < max; s += stepSec) {
        if (pred()) return true;
        await this.advance(stepSec, o);
      }
      return !!pred();
    },
    /** 화면 비율로 본 주인공 상자 (H7): 무대 좌표 상자 [min, max] → { h, cx, cy } (화면 높이·폭 대비) */
    heroBox(month, min, max) {
      if (host.active?.month !== month) return null;
      const r = canvas.getBoundingClientRect();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Vector3(i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]).project(camera);
        const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { h: y1 - y0, w: x1 - x0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, px: [r.width, r.height] };
    },
  };
  if (FREEZE) draw();
}
