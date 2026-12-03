// 배치 0 자리표시 작품: 받침 + 큐브. 클릭하면 튀어 오르고 수확 도장.
// 각 works/mXX.js가 배치 1에서 이것을 진짜 작품으로 바꾼다. 계약 = src/ctx.js 머리 주석.

export function createPlaceholderWork(ctx, color) {
  const { THREE } = ctx;
  const group = new THREE.Group();
  group.name = `work_m${String(ctx.month).padStart(2, '0')}`;

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.4, 0.4, 24),
    new THREE.MeshStandardMaterial({ color: '#6B5A48', roughness: 1 }),
  );
  plinth.position.y = 0.2;
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.6, 1.6),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0 }),
  );
  cube.position.y = 1.4;
  cube.name = 'placeholder_cube';
  // 정면(+Z = 관람자 쪽) 표시
  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.3),
    new THREE.MeshStandardMaterial({ color: '#ffffff' }),
  );
  nose.position.set(0, 0, 0.9);
  cube.add(nose);
  for (const m of [plinth, cube, nose]) { m.castShadow = true; m.receiveShadow = true; }
  group.add(plinth, cube);

  let bounce = 0;
  let spin = 0;

  return {
    group,
    update(dt, t, state) {
      spin += dt * (state === 'idle' ? 0.2 : 0.6);
      cube.rotation.y = Math.sin(spin) * 0.4;
      bounce = Math.max(0, bounce - dt * 1.5);
      cube.position.y = 1.4 + Math.sin(bounce * Math.PI) * 1.2;
      cube.material.emissiveIntensity = state === 'focus' ? 0.25 + 0.15 * Math.sin(t * 3) : 0;
    },
    onEnter() { ctx.ui.setHint(`${ctx.info.hint} (자리표시: 큐브를 클릭)`); },
    onExit() { bounce = 0; },
    onPointer(ev) {
      if (ev.type === 'down' && ev.button === 0 && ev.hit) {
        bounce = 1;
        ctx.ui.stamp();
      }
    },
    dispose() {
      group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    },
  };
}
