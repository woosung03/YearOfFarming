// 성능 계측 (design-overview §2-7). ?perf면 화면 구석에 fps·최악 프레임·draw call·삼각형·메모리 표시.
// renderer.info.autoReset을 끄고 프레임마다 직접 리셋 → 후처리(여러 번 render)도 한 프레임으로 센다.
// tools/shot --perf는 window.__yof.perf.reset() 뒤 몇 초 있다가 read()로 창 통계를 읽는다.
import { CONFIG } from './config.js';

const P = CONFIG.perf;

export function createPerf(renderer, { show = false } = {}) {
  renderer.info.autoReset = false;
  const cpuAcc = new Map();       // label → { ms, n } (오버레이 창)
  const winCpu = new Map();       // label → { ms, n } (read 창)
  let last = 0;
  let frames = 0, worst = 0, acc = 0;            // 오버레이 창
  let wFrames = 0, wWorst = 0, wStart = performance.now(), wCalls = 0, wTris = 0;   // read 창
  let shown = { fps: 0, worst: 0 };
  let mode = 'hub';

  let el = null;
  if (show) {
    el = document.createElement('pre');
    el.id = 'perf';
    document.body.appendChild(el);
  }

  function addCpu(map, label, ms) {
    const c = map.get(label) || { ms: 0, n: 0 };
    c.ms += ms; c.n += 1;
    map.set(label, c);
  }

  function cpu(label, ms) {
    addCpu(cpuAcc, label, ms);
    addCpu(winCpu, label, ms);
  }

  function time(label) {
    const t0 = performance.now();
    return () => cpu(label, performance.now() - t0);
  }

  /** 프레임 시작 (렌더 전) */
  function begin() {
    renderer.info.reset();
  }

  /** 프레임 끝 (렌더 후) — mode = 'hub' | 'stage' */
  function end(m) {
    mode = m;
    const now = performance.now();
    if (last) {
      const dt = now - last;
      frames++; acc += dt; worst = Math.max(worst, dt);
      wFrames++; wWorst = Math.max(wWorst, dt);
    }
    last = now;
    const r = renderer.info.render;
    wCalls = Math.max(wCalls, r.calls);
    wTris = Math.max(wTris, r.triangles);
    if (acc >= P.window * 1000) {
      shown = { fps: frames / (acc / 1000), worst };
      frames = 0; acc = 0; worst = 0;
      if (el) draw();
      cpuAcc.clear();
    }
  }

  function draw() {
    const r = renderer.info.render;
    const m = renderer.info.memory;
    const b = P.budget[mode];
    const flag = (v, lim) => (v > lim ? ' ▲' : '');
    const lines = [
      `${mode}  ${shown.fps.toFixed(0)} fps  최악 ${shown.worst.toFixed(1)} ms${flag(shown.worst, P.budget.worstMs)}`,
      `draw ${r.calls}${flag(r.calls, b.calls)}  tri ${(r.triangles / 1000).toFixed(0)}k${flag(r.triangles, b.triangles)}`,
      `geo ${m.geometries}  tex ${m.textures}`,
    ];
    for (const [label, c] of cpuAcc) {
      const per = c.ms / Math.max(1, shown.fps * P.window);
      lines.push(`cpu ${label} ${per.toFixed(2)} ms${flag(per, P.budget.cpuMs)}`);
    }
    el.textContent = lines.join('\n');
  }

  /** read 창 시작 */
  function reset() {
    wFrames = 0; wWorst = 0; wStart = performance.now(); wCalls = 0; wTris = 0;
    winCpu.clear();
  }

  /** read 창 통계 */
  function read() {
    const secs = (performance.now() - wStart) / 1000;
    const m = renderer.info.memory;
    const cpuOut = {};
    for (const [label, c] of winCpu) cpuOut[label] = +(c.ms / Math.max(1, wFrames)).toFixed(3);
    return {
      mode,
      seconds: +secs.toFixed(2),
      frames: wFrames,
      fps: +(wFrames / Math.max(secs, 1e-3)).toFixed(1),
      worstMs: +wWorst.toFixed(1),
      calls: wCalls,
      triangles: wTris,
      geometries: m.geometries,
      textures: m.textures,
      programs: renderer.info.programs?.length ?? 0,
      cpu: cpuOut,
    };
  }

  return { begin, end, cpu, time, reset, read };
}
