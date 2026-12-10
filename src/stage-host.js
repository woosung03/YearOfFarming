// 무대 호스트 (design-overview §2-0 원칙 1 "지금 보는 장면만 존재한다"):
// DROP·SWITCH 시작에 그 달 stages/mXX.js의 load(ctx)를 부르고(허브 하강과 겹쳐 돎), 덮개가 짙을 때 보여 주고,
// RISE·SWITCH에서 덮개가 짙을 때 dispose. 한 번에 무대 하나만. 이웃 ±1달은 glb(assets)만 미리 받아 둠.
import * as THREE from 'three';
import { monthOfIndex } from './layout.js';
import { loadGLB } from './loader.js';
import { createStageCtx } from './stage-ctx.js';

const pad = (m) => String(m).padStart(2, '0');
const importStage = (m) => import(`../stages/m${pad(m)}.js`);

export function createStageHost({ renderer, camera, controls, ui, perf, director }) {
  let pending = null;     // { index, month, stage, ctx }  로드 끝, 아직 안 보임
  let active = null;      // 보이는 무대
  let token = 0;
  const prefetched = new Set();
  const raycaster = new THREE.Raycaster();
  const _hits = [];

  function check(stage, m) {
    const miss = ['scene', 'camera', 'update', 'dispose'].filter((k) => !stage?.[k]);
    if (miss.length) throw new Error(`stages/m${pad(m)}.js load()가 ${miss.join(', ')} 없이 돌아옴 (src/stage-ctx.js 계약)`);
    if (!stage.camera.pose?.position || !stage.camera.pose?.target) throw new Error(`stages/m${pad(m)}.js camera.pose 형식`);
  }

  /** DROP·SWITCH 시작 — 무대 카메라 사양을 resolve */
  async function load(index) {
    const my = ++token;
    drop(pending);
    pending = null;
    const month = monthOfIndex(index);
    const mod = await importStage(month);
    const ctx = createStageCtx({ month, renderer, camera, ui, perf, controls, director: director() });
    const stage = await mod.load(ctx);
    check(stage, month);
    if (my !== token) { stage.dispose(); throw new Error('stale'); }
    pending = { index, month, stage, ctx };
    return stage.camera;
  }

  function drop(s) {
    if (!s) return;
    s.stage.dispose();
  }

  /** 덮개가 가장 짙을 때: 무대 장면으로 */
  function show(index) {
    if (!pending || pending.index !== index) return;
    active = pending;
    pending = null;
    active.stage.resize?.(window.innerWidth, window.innerHeight);
  }

  /** 덮개가 가장 짙을 때: 무대 해제, 허브로 */
  function hide() {
    token++;
    drop(active);
    drop(pending);
    active = null;
    pending = null;
  }

  /** 착지 뒤 여유 프레임에 이웃 ±1달 glb만 캐시 (장면 생성 안 함) */
  function prefetchAround(index) {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    for (const d of [1, -1]) {
      const m = monthOfIndex(index + d);
      if (prefetched.has(m)) continue;
      prefetched.add(m);
      idle(() => importStage(m)
        .then((mod) => Promise.all((mod.assets || []).map((p) => loadGLB(p))))
        .catch((e) => console.error('[stage] prefetch', m, e)));
    }
  }

  function pick(ndc) {
    raycaster.setFromCamera(ndc, camera);
    _hits.length = 0;
    raycaster.intersectObject(active.stage.scene, true, _hits);
    return _hits[0] ?? null;
  }

  return {
    load, show, hide, prefetchAround,
    get active() { return active; },
    get activeMonth() { return active?.month ?? null; },
    /** 이전 달 → 이 달 진행 (무대가 intro를 돌려줬을 때만, 아니면 null) — tools/shot이 변화 뒤를 찍으려고 */
    get introK() { return active?.stage.intro ? active.stage.intro.raw : null; },
    update(dt, t) { active?.stage.update(dt, t); },
    enter() { active?.stage.onEnter?.(); },
    exit() { active?.stage.onExit?.(); },
    key(ev) { active?.stage.onKey?.(ev); },
    pointer(type, ev, ndc) {
      const s = active?.stage;
      if (!s?.onPointer) return;
      // hit·point는 무대가 읽을 때만 레이캐스트 (땅 수십만 tri — pointermove마다 돌지 않게, 배치 6 피드백 제안)
      raycaster.setFromCamera(ndc, camera);
      let hit, picked = false;
      const getHit = () => { if (!picked) { picked = true; hit = pick(ndc); } return hit; };
      s.onPointer({
        type,
        button: type === 'move' ? -1 : ev.button,
        get hit() { return getHit(); },
        get point() { const h = getHit(); return h ? h.point.clone() : null; },
        ndc: ndc.clone(),
        ray: raycaster.ray.clone(),
        native: ev,
      });
    },
    /** 무대가 보이면 그리고 true */
    render() {
      if (!active) return false;
      const s = active.stage;
      if (s.render) s.render(renderer, camera);
      else renderer.render(s.scene, camera);
      return true;
    },
    resize(w, h) { active?.stage.resize?.(w, h); },
  };
}
