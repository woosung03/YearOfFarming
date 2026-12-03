// 3월 설렘 — 파종. 설계 = .claude/skills/design-works/m03.md
// 갓 갈아놓은 고랑 + 맥동하는 빛나는 씨앗. 씨앗 클릭 → 새싹이 트고(Shape Key) 빛이 고랑 밖으로 번짐,
// 클릭마다 한 단계씩 자람(3단계) → 도장. 꽃가루 빛·봄비·옅은 안개는 FIELD/SELECT 정면에서만.
import {
  glowSprite, glowTexture, ringTexture, groundDecal, boxParticles, part, materialsByName, tagged,
  disposeTree, damp, heartbeat, easeOutCubic, clamp01,
} from './_lib_d.js';

export const month = 3;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w03;
  const group = new THREE.Group();
  group.name = 'work_m03';

  // ---------- 오브젝트 ----------
  const [furrow, seedRoot] = await Promise.all([
    ctx.loadGLB('models/m03_furrow.glb'),
    ctx.loadGLB('models/m03_seed.glb'),
  ]);
  group.add(furrow);
  seedRoot.position.fromArray(C.seedPos);
  seedRoot.userData.m03Click = true;
  group.add(seedRoot);
  const sprout = part(seedRoot, 'm03_sprout');
  const seedMat = materialsByName(seedRoot).m03_seed_glow;
  seedMat.emissive = new THREE.Color(C.seedGlow);
  const sproutMat = materialsByName(sprout).m03_sprout;
  sproutMat.emissive = sproutMat.color.clone();
  sproutMat.emissiveIntensity = C.sproutGlow;
  const keys = sprout.morphTargetInfluences;   // [stage1, stage2, stage3] (절대 모양, 합 = 1로 섞음)

  const seedCenter = new THREE.Vector3(...C.seedPos).add(new THREE.Vector3(0, 0.2, 0));
  const halo = glowSprite(THREE, C.haloColor, C.haloSize, C.haloOpacity);
  halo.position.copy(seedCenter);
  halo.userData.m03Click = true;   // 작은 씨앗 대신 빛 덩어리를 눌러도 됨
  group.add(halo);

  const groundGlow = groundDecal(THREE, glowTexture(THREE), C.groundGlowColor, C.groundGlowOpacity);
  groundGlow.position.set(C.seedPos[0], C.ringY - 0.02, C.seedPos[2]);
  group.add(groundGlow);
  const ring = groundDecal(THREE, ringTexture(THREE), C.ringColor, 0);
  ring.position.set(C.seedPos[0], C.ringY, C.seedPos[2]);
  ring.visible = false;
  group.add(ring);

  // ---------- 분위기 (field/focus에서만 보임) ----------
  const ambient = new THREE.Group();
  ambient.visible = false;
  group.add(ambient);
  const { center, box } = C.area;
  const pollen = boxParticles(THREE, { count: C.pollen.count, box, center, color: C.pollen.color, size: C.pollen.size, opacity: C.pollen.opacity });
  ambient.add(pollen.points);

  const rainPos = new Float32Array(C.rain.count * 6);
  for (let i = 0; i < C.rain.count; i++) {
    const x = center[0] + (Math.random() - 0.5) * box[0];
    const y = center[1] + (Math.random() - 0.5) * box[1];
    const z = center[2] + (Math.random() - 0.5) * box[2];
    rainPos.set([x, y, z, x, y + C.rain.len, z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
    color: C.rain.color, transparent: true, opacity: C.rain.opacity, depthWrite: false,
  }));
  rain.raycast = () => {};
  rain.frustumCulled = false;
  ambient.add(rain);

  const fogs = [];
  for (let i = 0; i < C.fog.count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(THREE), color: C.fog.color, opacity: C.fog.opacity, transparent: true, depthWrite: false,
    }));
    const a = (i / C.fog.count) * Math.PI * 2;
    s.userData.base = new THREE.Vector3(center[0] + Math.cos(a) * box[0] * 0.32, 0.9 + (i % 3) * 0.35, center[2] + Math.sin(a) * box[2] * 0.3);
    s.userData.phase = a;
    s.position.copy(s.userData.base);
    s.scale.set(C.fog.size, C.fog.size * 0.45, 1);
    s.raycast = () => {};
    fogs.push(s);
    ambient.add(s);
  }

  // ---------- 상태 ----------
  let stage = 0;          // 0 = 씨앗, 1..3 = 새싹 단계 (FIELD를 떠나도 유지 — 자란 밭)
  let grow = 1;           // 지금 단계로 넘어가는 진행 0..1
  let ringT = -1;         // 빛 고리 진행 (s), <0 = 없음
  let burst = 0;          // 꽃가루 상승 가속
  let glowR = C.groundGlowR[0];

  function applyKeys() {
    keys.fill(0);
    const k = easeOutCubic(grow);
    if (stage >= 1) keys[stage - 1] = k;
    if (stage >= 2) keys[stage - 2] = 1 - k;
  }

  function hint() {
    ctx.ui.setHint(stage < C.stages
      ? `${ctx.info.hint} (새싹 ${stage} / ${C.stages})`
      : `새싹이 ${C.stages}단계까지 자랐습니다.`);
  }

  function sprout1() {
    if (stage >= C.stages) return;
    stage += 1;
    grow = 0;
    ringT = 0;
    ring.visible = true;
    burst = C.pollen.burst;
    hint();
    if (stage === C.stages) ctx.ui.stamp();
  }

  applyKeys();

  return {
    group,
    update(dt, t, state) {
      // 씨앗 맥동 (모든 상태 — 재질 값 몇 개라 가벼움)
      const hb = heartbeat((t / C.pulsePeriod) % 1);
      seedMat.emissiveIntensity = C.glowBase + C.glowAmp * hb;
      halo.scale.setScalar(C.haloSize * (1 + C.haloPulse * hb) * (1 + 0.25 * stage));
      if (grow < 1) { grow = Math.min(1, grow + dt / C.growDur); applyKeys(); }
      glowR = damp(glowR, C.groundGlowR[stage], 1.5, dt);
      groundGlow.scale.setScalar(glowR * (1 + 0.06 * hb));

      if (ringT >= 0) {
        ringT += dt;
        const k = clamp01(ringT / C.ringDur);
        ring.scale.setScalar(0.3 + easeOutCubic(k) * C.ringMaxR);
        ring.material.opacity = C.ringOpacity * (1 - k);
        if (k >= 1) { ringT = -1; ring.visible = false; }
      }

      ambient.visible = state !== 'idle';
      if (state === 'idle') return;
      // 꽃가루: 천천히 떠오름 + 살랑
      burst = damp(burst, 0, 0.8, dt);
      const rise = C.pollen.rise * (1 + burst) * dt;
      for (let i = 0; i < pollen.count; i++) {
        pollen.pos[i * 3 + 1] += rise;
        pollen.pos[i * 3] += Math.sin(t * 0.7 + i) * C.pollen.sway * dt;
        pollen.wrapY(i, true);
      }
      pollen.commit();
      // 봄비
      const lo = center[1] - box[1] / 2;
      const fall = C.rain.speed * dt;
      for (let i = 0; i < C.rain.count; i++) {
        const o = i * 6;
        rainPos[o + 1] -= fall; rainPos[o + 4] -= fall;
        if (rainPos[o + 1] < lo) { rainPos[o + 1] += box[1]; rainPos[o + 4] += box[1]; }
      }
      rainGeo.attributes.position.needsUpdate = true;
      // 안개 판: 아주 느리게 흔들림
      for (const s of fogs) {
        const p = s.userData.phase;
        s.position.set(
          s.userData.base.x + Math.sin(t * C.fog.drift + p) * 0.8,
          s.userData.base.y,
          s.userData.base.z + Math.cos(t * C.fog.drift * 0.7 + p) * 0.5,
        );
      }
    },
    onEnter() { hint(); },
    onExit() {
      // 진행 중인 연출만 끝낸다 (자란 단계는 유지)
      grow = 1; applyKeys();
      ringT = -1; ring.visible = false;
      burst = 0;
    },
    onPointer(ev) {
      if (ev.type !== 'down' || ev.button !== 0 || !ev.hit) return;
      if (tagged(ev.hit.object, 'm03Click')) sprout1();
    },
    dispose() { disposeTree(group); },
  };
}
