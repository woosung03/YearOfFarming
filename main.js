// 「한해 농사」 진입점: 렌더러·씬·루프·입력 배선. 각 시스템은 src/, 작품은 works/.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from './src/config.js';
import { SECTOR_COUNT, sectorFrame, indexOfMonth } from './src/layout.js';
import { createWorld } from './src/world.js';
import { createSky } from './src/sky.js';
import { createBarn } from './src/barn.js';
import { createUI } from './src/ui.js';
import { createCtx, placeWork } from './src/ctx.js';
import { createCameraDirector, STATE } from './src/camera.js';

const params = new URLSearchParams(location.search);
const SHOT = params.has('shot');   // tools/shot 전용: 입구 생략 + window.__yof

// ---------- 렌더러·씬 ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: SHOT });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
controls.minDistance = C.field.minDist;
controls.maxDistance = C.field.maxDist;
controls.minPolarAngle = C.field.minPolar;
controls.maxPolarAngle = C.field.maxPolar;

const world = createWorld(scene);
const sky = createSky(scene);
const barn = createBarn(scene);
const ui = createUI();

// ---------- 작품 8개 ----------
const works = new Array(SECTOR_COUNT).fill(null);
const ctxs = new Array(SECTOR_COUNT).fill(null);   // tools/shot용 (__yof.ctx)

async function loadWorks() {
  await Promise.all(CONFIG.layout.months.map(async (m) => {
    const mod = await import(`./works/m${String(m).padStart(2, '0')}.js`);
    const i = indexOfMonth(mod.month);
    const frame = sectorFrame(i);
    const ctx = createCtx({ scene, frame, sky, ui, controls, director });
    ctxs[i] = ctx;
    const work = await mod.createWork(ctx);
    placeWork(work.group, frame);
    scene.add(work.group);
    works[i] = work;
  }));
}

// ---------- 카메라 감독 ----------
const director = createCameraDirector({
  camera, canvas, controls,
  hooks: {
    onState(state, index) {
      if (state === STATE.SELECT) {
        ui.showHint(CONFIG.layout.months[index]);
        world.setHighlight(index);
      } else {
        ui.hideHint();
        world.setHighlight(-1);
      }
    },
    onDrag(index) { ui.showHint(CONFIG.layout.months[index]); world.setHighlight(index); },
    onLanded(index) {
      ui.showCard(CONFIG.layout.months[index]);
      works[index]?.onEnter?.();
    },
    onLeaveField(index) {
      ui.hideCard();
      works[index]?.onExit?.();
      sky.override(null);
    },
    // 효과음 자리 (design-camera §3: 사운드 미정). name = 'whoosh'(단계 급하강/상승) | 'thud'(단계 정지)
    //   | 'swoop'(호: info.phase = prep·land·rise·return·switch) | 'land'(착지 완료)
    onSfx(name, info) {},
  },
});

ui.onBack(() => director.rise());

// ---------- 입력 ----------
function enter() {
  if (director.state !== STATE.ENTRY) return;
  ui.fadeEntry();
  director.startIntro();
  setTimeout(() => ui.hideEntry(), 1500);
}
document.getElementById('entry').addEventListener('click', enter);

window.addEventListener('keydown', (ev) => {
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
      else if (ev.key !== 'Enter' && ev.key !== 'r' && ev.key !== 'R') works[director.index]?.onKey?.(ev);
      break;
    default: break;   // 전환 중 입력 무시 (큐잉 없음)
  }
});

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const _local = new THREE.Vector3();
let down = null;   // { x, y, dragging }

function setNdc(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}

function pickSelect() {
  const hits = raycaster.intersectObjects([...world.sectors, barn.group], true);
  return hits[0]?.object.userData ?? null;
}

function forwardToWork(type, ev) {
  const work = works[director.index];
  if (!work?.onPointer) return;
  const hit = raycaster.intersectObject(work.group, true)[0] ?? null;
  work.onPointer({
    type,
    button: type === 'move' ? -1 : ev.button,
    hit,
    point: hit ? work.group.worldToLocal(_local.copy(hit.point)).clone() : null,
    ndc: ndc.clone(),
    ray: raycaster.ray.clone(),
    native: ev,
  });
}

canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('pointerdown', (ev) => {
  setNdc(ev);
  if (director.state === STATE.INTRO) { director.skipIntro(); return; }
  if (director.state === STATE.SELECT && ev.button === 0) {
    down = { x: ev.clientX, y: ev.clientY, dragging: false };
  }
  if (director.state === STATE.FIELD) forwardToWork('down', ev);
});
window.addEventListener('pointermove', (ev) => {
  setNdc(ev);
  if (down && director.state === STATE.SELECT) {
    const dx = ev.clientX - down.x;
    if (!down.dragging && Math.abs(dx) > 6) down.dragging = director.dragStart();
    if (down.dragging) director.dragMove(dx);
  }
  if (director.state === STATE.FIELD) forwardToWork('move', ev);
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
  if (director.state === STATE.FIELD) forwardToWork('up', ev);
});

// 마우스 휠 = SELECT 회전 (deltaY 누적, 전환 중엔 버림 — 큐잉 없음). FIELD 휠은 OrbitControls 줌.
let wheelAcc = 0;
canvas.addEventListener('wheel', (ev) => {
  if (director.state !== STATE.SELECT) { wheelAcc = 0; return; }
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
});

// ---------- 루프 ----------
const timer = new THREE.Timer();
timer.connect(document);   // 탭이 숨겨졌다 돌아올 때 dt 튐 방지
function frame() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.1);
  const t = timer.getElapsed();
  director.update(dt);
  sky.setCameraHeight(camera.position.y);
  sky.setBlend(director.blend, director.introMix);
  barn.setBlend(director.blend);
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const w = works[i];
    if (!w) continue;
    const front = i === director.index;
    const s = director.state === STATE.FIELD && front ? 'field'
      : director.state === STATE.SELECT && front ? 'focus' : 'idle';
    w.update?.(dt, t, s);
  }
  if (controls.enabled) controls.update();
  renderer.render(scene, camera);
}

await loadWorks();
renderer.setAnimationLoop(frame);

if (SHOT) {
  if (!params.has('flow')) ui.hideEntry();   // ?shot&flow = 입구부터 실제 입력으로
  window.__yof = {
    ready: true,
    get state() { return director.state; },
    get busy() { return director.busy(); },
    /** state: 'ENTRY' | 'SELECT' | 'FIELD', month: 3..12 */
    goto(state, month = 3) { director.jump(state, indexOfMonth(month)); },
    /** 그 달 작품의 ctx (예: __yof.ctx(9).view({ target: [0,0,0], distance: 60 })) */
    ctx(month) { return ctxs[indexOfMonth(month)]; },
    /** 그 달 작품 로컬 좌표 → 화면 픽셀 [x, y] (flow에서 작품 오브젝트 클릭용) */
    project(month, [x, y, z]) {
      const f = sectorFrame(indexOfMonth(month));
      const v = new THREE.Vector3(x, y, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, f.rotationY).add(f.center).project(camera);
      const r = canvas.getBoundingClientRect();
      return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
    },
    /** 카메라 궤적 기록용: [x, y, z, 시선 pitch(°), canvas filter] */
    get cam() {
      const d = camera.getWorldDirection(new THREE.Vector3());
      return [...camera.position.toArray(), THREE.MathUtils.radToDeg(Math.asin(-d.y)), canvas.style.filter];
    },
  };
}
