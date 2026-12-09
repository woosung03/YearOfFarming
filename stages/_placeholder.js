// 배치 5 자리표시 무대 (8달 공용 — 배치 6에서 stages/mXX.js가 달마다 교체).
// 그 달 땅(가꾸는 밭 + 계절 둘레)만. 밭 클릭 = 도장 (사용자 2026-12-09 "네모 박스 지우자" — 빛나는 큐브 삭제). 계약 = src/stage-ctx.js 머리 주석.
import { buildStage } from './_stage.js';

export async function load(ctx) {
  const P = ctx.config.placeholder;
  const st = buildStage(ctx);
  return {
    scene: st.scene,
    camera: { pose: { position: [...P.camera.position], target: [...P.camera.target] } },
    update() {},
    onPointer(ev) {
      if (ev.type === 'down' && ev.button === 0 && ev.point && st.land.contains(ev.point.x, ev.point.z)) {
        if (ctx.ui.stamp()) ctx.ui.setHint('수확했습니다. (자리표시 무대)');
      }
    },
    render: st.post ? (renderer, camera) => st.post.render(renderer, camera) : undefined,
    resize: st.post ? (w, h) => st.post.resize(w, h) : undefined,
    dispose: () => st.dispose(),
  };
}
