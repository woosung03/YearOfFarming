// 배치 5 자리표시 무대 (8달 공용 — 배치 6에서 stages/mXX.js가 달마다 교체).
// 쐐기 디오라마 + 주인공 자리 큐브(빛남 → 블룸 확인), 큐브 클릭 = 도장. 계약 = src/stage-ctx.js 머리 주석.
import { buildStage } from './_stage.js';

export async function load(ctx) {
  const { THREE } = ctx;
  const P = ctx.config.placeholder;
  const st = buildStage(ctx);
  const glow = new THREE.Color(ctx.sky.palette.horizon).lerp(new THREE.Color('#FFE2B0'), 0.5);
  const hero = new THREE.Mesh(
    new THREE.BoxGeometry(P.hero.size, P.hero.size, P.hero.size),
    new THREE.MeshStandardMaterial({ color: '#D8CBB4', emissive: glow, emissiveIntensity: P.hero.glow, roughness: 0.6 }),
  );
  hero.name = 'stage_hero';
  hero.position.y = P.hero.y;
  hero.castShadow = true;
  st.scene.add(hero);

  let held = false;
  return {
    scene: st.scene,
    camera: { pose: { position: [...P.camera.position], target: [...P.camera.target] } },
    update(dt) {
      hero.rotation.y += dt * P.hero.spin * (held ? 4 : 1);
    },
    onPointer(ev) {
      if (ev.type === 'down' && ev.button === 0 && ev.hit?.object === hero) {
        held = true;
        if (ctx.ui.stamp()) ctx.ui.setHint('수확했습니다. (자리표시 무대)');
      } else if (ev.type === 'up') {
        held = false;
      }
    },
    render: st.post ? (renderer, camera) => st.post.render(renderer, camera) : undefined,
    resize: st.post ? (w, h) => st.post.resize(w, h) : undefined,
    dispose: () => st.dispose(),
  };
}
