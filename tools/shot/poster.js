// 포스터 장면 스크립트 (배치 7 계획서 §2 H3) — shot.py와 Chrome에서 똑같이 도는 페이지 안 코드.
// index.html?shot&freeze&seed=7 로 연 페이지에서: await window.__yofPoster.run(m) → { mid, end } 각 순간에 onShot(name) 호출.
// 입력은 __yof.pointer(OrbitControls를 거치지 않음), 시간은 __yof.advance/until(고정 모드면 가상 시간 = 같은 명령 같은 화면).
// 순간 판정은 무대가 돌려주는 stage.poster(진행 상태)로 — 벽시계·힌트 문구에 기대지 않는다.
(() => {
  const Y = () => window.__yof;
  const P = (m) => Y().poster(m) || {};

  async function land(m, { intro = true } = {}) {
    Y().goto('FIELD', m);
    const ok = await Y().until(() => Y().state === 'FIELD' && Y().stageMonth === m && !Y().busy, { max: 120 });
    if (!ok) throw new Error(`poster m${m}: FIELD에 못 내려감`);
    if (intro) await Y().until(() => Y().introK === null || Y().introK >= 1, { max: 40 });
  }

  const at = (m, p) => Y().project(m, p);
  function click(m, p) {
    const [x, y] = Array.isArray(p) && p.length === 3 ? at(m, p) : p;
    Y().pointer('down', x, y, 1);
    Y().pointer('up', x, y, 0);
  }
  const center = () => [innerWidth / 2, innerHeight / 2];

  // 달마다: mid·end 두 순간 (계획서 §2 H3)
  const R = {
    async 3(shot) {
      await land(3);
      click(3, [0, 0, -2.5]);                                   // 가운데 이랑에 심기 (seed.ridges)
      await Y().until(() => P(3).growP >= 2.5, { max: 40 });    // 3세대 무렵
      await shot('mid');
      await Y().until(() => P(3).done, { max: 60 });            // 뿌리 다 자람 = 도장
      await Y().advance(1);
      await shot('end');
    },
    async 4(shot) {
      await land(4);
      const L = Y().config.stages[4].lanterns;
      for (const [i, [x, z]] of L.pos.entries()) {
        const p = at(4, [x, L.hitY * L.scale, z]);
        await Y().until(() => { Y().pointer('move', p[0], p[1], 0); return P(4).lit >= i + 1; }, { max: 10 });
        await Y().advance(0.6);
        await shot(i === 0 ? 'mid' : 'end');
      }
    },
    async 5(shot) {
      await land(5, { intro: false });                          // 덩굴 자람 = intro 자체 (누르면 건너뜀 → 누르지 않음)
      await Y().until(() => Y().introK >= 0.7, { max: 30 });
      await shot('mid');
      await Y().until(() => Y().introK >= 1, { max: 30 });
      await Y().advance(1);
      await shot('end');
    },
    async 6(shot) {
      await land(6);
      const press = () => { const [x, y] = at(6, [0, 2, 0]); Y().pointer('down', x, y, 1); };
      press();
      await Y().advance(4.5);
      await shot('mid');
      const ok = await Y().until(() => {                        // 밤이 끝나면 다시 누름 (카메라가 물러나니 매번 다시 투영)
        const s = P(6);
        if (!s.holding && s.night <= 0 && !s.stamped) press();
        return s.stamped;
      }, { max: 240, stepSec: 0.25 });
      if (!ok) console.warn('[shot] poster m6: 도장 전 시간 초과');
      Y().pointer('up', ...center(), 0);
      await Y().advance(3);
      await shot('end');
    },
    async 9(shot) {
      await land(9);
      for (let i = 0; i < 10; i++) { click(9, center()); await Y().advance(0.1); }
      await Y().until(() => P(9).lv >= 5, { max: 30 });
      await shot('mid');
      await Y().until(() => P(9).lv >= 10, { max: 30 });
      await Y().advance(2.6);
      await shot('end');
    },
    async 10(shot) {
      await land(10);
      Y().pointer('down', ...center(), 1);
      await Y().until(() => P(10).gauge >= 0.5, { max: 10 });
      await shot('mid');
      await Y().until(() => P(10).phase !== 'tower', { max: 10 });
      Y().pointer('up', ...center(), 0);
      await Y().advance(2.6);                                   // 하늘로 패닝
      await shot('end');
    },
    async 11(shot) {
      await land(11);
      // 배치 8: 끌어서 세 줄 긋기 (칸 열 1·4 세로, 칸 줄 3 가로) — draw.preset과 다른 무늬도 보이게
      const A = Y().config.stages[11].area, cx = (i) => A.x0 + (i + 0.5) * A.cell, cz = (j) => A.z0 + (j + 0.5) * A.cell;
      const z0 = A.z0 + 0.3, z1 = A.z0 + A.rows * A.cell - 0.3, x0 = A.x0 + 0.3, x1 = A.x0 + A.cols * A.cell - 0.3;
      const strokes = [[[cx(1), 0, z1], [cx(1), 0, z0]], [[x0, 0, cz(3)], [x1, 0, cz(3)]], [[cx(6), 0, z0], [cx(6), 0, z1]]];
      for (const [a, b] of strokes) {
        const pa = at(11, a), pb = at(11, b);
        Y().pointer('down', pa[0], pa[1], 1);
        for (let k = 1; k <= 6; k++) Y().pointer('move', pa[0] + (pb[0] - pa[0]) * k / 6, pa[1] + (pb[1] - pa[1]) * k / 6, 1);
        Y().pointer('up', pb[0], pb[1], 0);
        await Y().advance(0.7);
      }
      await Y().until(() => P(11).tau >= P(11).TOTAL / 2, { max: 60 });
      await shot('mid');
      await Y().until(() => P(11).tau >= P(11).TOTAL, { max: 60 });   // 끝난 뒤 다시 누르면 처음부터 → 누르지 않음
      await Y().advance(0.5);
      await shot('end');
    },
    async 12(shot) {
      await land(12);
      const PL = Y().config.stages[12].plot;
      click(12, [PL.cx, PL.raise, PL.cz]);
      const rd = Y().config.stages[12].rd;
      await Y().until(() => P(12).coverage >= rd.done * 0.5, { max: 60 });
      await shot('mid');
      await Y().until(() => P(12).phase === 'done', { max: 60 });
      await Y().advance(1);
      await shot('end');
    },
  };

  let resume = null;
  window.__yofPoster = {
    months: Object.keys(R).map(Number),
    /** 지금 찍기를 기다리는 순간 ('mid' | 'end'), 없으면 null — pause 모드 */
    waiting: null,
    /** 끝난 run의 기록 / 오류 */
    log: null, error: null, done: false,
    /**
     * onShot = async (name) => {} 이면 그 순간에 부름. onShot = 'pause' 이면 waiting에 이름을 두고 resume()까지 멈춤
     * (시간도 멈춰 있음) — 바깥(shot.py page.screenshot, Chrome 스크린샷)에서 찍고 resume().
     */
    async run(m, onShot = 'pause') {
      if (!R[m]) throw new Error(`poster: ${m}월 스크립트 없음`);
      Object.assign(this, { waiting: null, log: [], error: null, done: false });
      try {
        await R[m](async (name) => {
          this.log.push({ name, t: Y().time, state: { ...P(m) } });
          if (onShot === 'pause') { this.waiting = name; await new Promise((r) => { resume = r; }); this.waiting = null; }
          else await onShot(name);
        });
      } catch (e) { this.error = String(e?.message || e); }
      this.done = true;
      return this.log;
    },
    resume() { const r = resume; resume = null; r?.(); },
    land, click,
  };
})();
