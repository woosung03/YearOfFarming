// 무대 호스트 (design-overview §2-0 원칙 1 "지금 보는 장면만 존재한다"):
// DROP·SWITCH 시작에 그 달 stages/mXX.js의 load(ctx)를 부르고(허브 하강과 겹쳐 돎), 덮개가 짙을 때 보여 주고,
// RISE·SWITCH에서 덮개가 짙을 때 dispose. 한 번에 무대 하나만. 이웃 ±1달은 glb(assets)만 미리 받아 둠.
import * as THREE from 'three';
import { monthOfIndex } from './layout.js';
import { loadGLB } from './loader.js';
import { createStageCtx } from './stage-ctx.js';
import { CONFIG } from './config.js';
import { applyToon } from '../stages/_toon.js';

const QS = new URLSearchParams(location.search);
const SHOT = QS.has('shot');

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
    if (SHOT && Number(QS.get('failstage')) === month) throw new Error(`failstage test m${month}`);   // A11 검사용 (?shot&failstage=9)
    const stage = await mod.load(ctx);
    check(stage, month);
    if (my !== token) { stage.dispose(); throw new Error('stale'); }
    toon(stage, month);
    // 배치 7 A6: 덮개가 가린 동안 셰이더 예열 — 착지 첫 프레임·intro 시작의 컴파일 끊김을 줄임.
    //   무대는 composer 타깃(선형·톤매핑 없음)에 그리므로 같은 조건의 작은 타깃을 걸고 컴파일해야 같은 프로그램이 나온다
    await warm(stage);
    if (my !== token) { stage.dispose(); throw new Error('stale'); }
    pending = { index, month, stage, ctx };
    return stage.camera;
  }

  /** 배치 7 A4: 무대 재질에 툰 define (CONFIG.stage.toon, 달 config toon: false·?toon=off = 끔) */
  function toon(stage, month) {
    const T = CONFIG.stage.toon;
    if (!T || QS.get('toon') === 'off' || CONFIG.stages?.[month]?.toon === false || stage.toon === false) return;
    applyToon(stage.scene, { ...T, ...(CONFIG.stages?.[month]?.toon || {}) });
  }

  async function warm(stage) {
    if (!renderer.compileAsync) return;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(rt);
      const job = renderer.compileAsync(stage.scene, camera);   // compile 자체는 여기서 동기로 끝나고(타깃 조건 반영), 링크 완료만 기다림
      renderer.setRenderTarget(prev);
      const extra = stage.warm ? stage.warm(renderer) : null;   // 무대 장면 밖 재질 (12월 RD 패스 등) — 무대가 스스로 예열
      await Promise.race([Promise.all([job, extra]), new Promise((r) => setTimeout(r, 4000))]);
      if (!(QS.get('off') || '').split(',').includes('warmdraw')) warmDraw(stage, rt);   // 진단 ?off=warmdraw
    } catch (e) {
      console.warn('[stage] warm skipped', e);
    } finally {
      renderer.setRenderTarget(prev);
      rt.dispose();
    }
  }

  /**
   * 배치 8 §2: 숨은 것까지 한 번 그려 둠 (덮개가 가린 동안, 1×1 타깃 — 화면엔 안 나옴).
   * compileAsync는 숨은 재질도 컴파일하지만 ① 그림자 깊이 재질(모프·인스턴스 변형)은 그림자 패스에서야,
   * ② 지오메트리·인스턴스·모프 텍스처 업로드는 처음 그릴 때야 일어난다 → 클릭해서 처음 보이는 프레임이 멈칫했다.
   * 숨은 물체를 잠깐 보이게(+ 화면 밖 컬링 끔) 한 번 그리고 되돌린다. 빛은 지금 보이는 것만 — 빛 수가 바뀌면 프로그램이 달라져서.
   */
  function warmDraw(stage, rt) {
    const scene = stage.scene;
    const lit = new Set();
    scene.traverseVisible((o) => { if (o.isLight) lit.add(o); });
    const shown = [], unculled = [], dark = [];
    scene.traverse((o) => {
      if (o.isLight) return;
      if (!o.visible) { o.visible = true; shown.push(o); }
      if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled) { o.frustumCulled = false; unculled.push(o); }
    });
    scene.traverse((o) => { if (o.isLight && o.visible && !lit.has(o)) { o.visible = false; dark.push(o); } });
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
    } catch (e) {
      console.warn('[stage] warm draw skipped', e);
    } finally {
      renderer.setRenderTarget(prev);
      for (const o of shown) o.visible = false;
      for (const o of unculled) o.frustumCulled = true;
      for (const o of dark) o.visible = true;
    }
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
    toon(active.stage, active.month);   // load 뒤에 생긴 재질도 (이미 붙은 재질은 건너뜀)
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
