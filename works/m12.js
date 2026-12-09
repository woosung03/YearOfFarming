// 12월 · 여명 — 겨울 새벽, 눈 녹는 작은 새 밭. 설계 = .claude/skills/design-works/m12.md (§배치 3 재기획)
// 주 Reaction-Diffusion(#11, Gray-Scott): 작은 새 밭(반지름 46~82) 위 눈 = CPU 격자(≈137 × 95칸, 0.42 m).
//   V(녹음) 가 밭 가장자리 몇 자리에서 시작해 반응확산 무늬로 번진다. 칸마다 녹음의 누적 최댓값 → DataTexture →
//   눈 덮개 셰이더가 녹은 자리를 뚫고(경계 = 젖은 물기), 그 칸의 새싹이 타임랩스로 돋는다.
//   마우스 높이 = 해 고도: 해가 높을수록 초당 반응확산 단계 수(실질 속도)와 공급률 F ↑ → 빨리·촘촘히 녹음.
//   큰 밭 나머지는 눈 덮인 채(하지 않기로 한 개발 항목) — 격자는 작은 밭 안에만 있다.
// 보조 Shape Morphing(#38): 녹은 칸 비율이 임계를 넘으면 남은 눈이 걷히고, 새싹 끝 빛 점들이 날아올라
//   3월과 같은 씨앗(m03_seed 표면 점) 모양으로 모여 돌다가 밭 가운데로 내려앉아 심김 → 도장 (한 해의 순환).
// 격자 갱신 = FIELD에서만 (focus = 가장자리가 아주 느리게, 녹은 비율 상한까지). idle = 정지.
import { smooth, clamp01, lerp, damp, glowTexture, disposeTree } from './_lib_e.js';
import { loadSeed } from '../stages/_tree.js';
import { mulberry32 } from '../src/algo/noise.js';

export const month = 12;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w12;
  const PL = W.plot;
  const RD = W.rd;
  const SN = W.snow;
  const SP = W.sprout;
  const GA = W.gather;
  const SU = W.sun;
  const group = new THREE.Group();
  group.name = 'work_m12';
  const R = ctx.sector.center.length();          // 마당 중심 = 로컬 (0, 0, R)
  const HALF = ctx.sector.span / 2;
  const IN_R = ctx.sector.innerR;
  const OUT_R = ctx.sector.outerR;
  const toLocal = (r, phi) => [r * Math.sin(phi), R - r * Math.cos(phi)];
  // 부채꼴 경계에서 d만큼 안쪽(경계와 평행한 선)이 반지름 r을 지나는 각도
  const sidePhi = (r, d) => HALF - Math.asin(Math.min(1, d / r));
  /** 밭 틀 안쪽 흙 (여백 m) */
  const inPlot = (x, z, m) => {
    const r = Math.hypot(x, R - z);
    const phi = Math.atan2(x, R - z);
    return r > PL.r0 + PL.board + m && r < PL.r1 - PL.board - m
      && r * Math.sin(HALF - Math.abs(phi)) > PL.edge + PL.board + m;
  };
  const rand = mulberry32(RD.seed);

  // ---------- 작은 새 밭 (glb 원점 = 마당 중심) ----------
  const plot = await ctx.loadGLB('models/m12_plot.glb');
  plot.name = 'm12_plot';
  plot.position.set(0, 0, R);
  group.add(plot);

  // ---------- 반응확산 격자 (밭을 담는 상자, 정사각 칸) ----------
  const xMax = PL.r1 * Math.sin(HALF);
  const zMin = R - PL.r1;
  const zMax = R - PL.r0 * Math.cos(HALF);
  const NX = Math.ceil((2 * xMax) / RD.cell);
  const NZ = Math.ceil((zMax - zMin) / RD.cell);
  const box = { x0: -xMax, z0: zMin, w: NX * RD.cell, d: NZ * RD.cell };
  const mask = new Uint8Array(NX * NZ);
  for (let j = 1; j < NZ - 1; j++) {
    for (let i = 1; i < NX - 1; i++) {
      mask[j * NX + i] = inPlot(box.x0 + (i + 0.5) * RD.cell, box.z0 + (j + 0.5) * RD.cell, 0.15) ? 1 : 0;
    }
  }
  const gs = createGrayScott(NX, NZ, mask, RD);
  gs.seedEdges(rand);
  const meltData = new Uint8Array(NX * NZ);
  const meltTex = new THREE.DataTexture(meltData, NX, NZ, THREE.RedFormat, THREE.UnsignedByteType);
  meltTex.unpackAlignment = 1;                    // 폭이 4의 배수가 아님
  meltTex.magFilter = THREE.LinearFilter;
  meltTex.minFilter = THREE.LinearFilter;
  meltTex.generateMipmaps = false;
  function upload() {
    const M = gs.M;
    for (let k = 0; k < M.length; k++) meltData[k] = Math.round(M[k] * 255);
    meltTex.needsUpdate = true;
  }
  upload();

  // ---------- 눈 덮개: 밭 안 흙 위 한 장 — 녹음 텍스처로 뚫림 ----------
  const SU_ = {
    uMelt: { value: meltTex },
    uTh: { value: RD.melted },
    uAll: { value: 0 },
    uRim: { value: SN.rim },
    uWet: { value: new THREE.Color(SN.wet) },
    uWetRough: { value: SN.wetRough },
    uBox: { value: new THREE.Vector4(box.x0, box.z0, 1 / box.w, 1 / box.d) },
  };
  const cover = new THREE.Mesh(plotCoverGeometry(THREE, PL, R, sidePhi, SN.y), snowMaterial(THREE, SN, SU_));
  cover.name = 'm12_snowcover';
  cover.receiveShadow = true;
  cover.castShadow = false;
  group.add(cover);

  // ---------- 공용 유니폼 (새싹·빛 점) ----------
  const U = {
    uTime: { value: 0 },
    uGrowT: { value: SP.grow },
    uFogMix: { value: W.fogMix },
  };

  // ---------- 새싹: 밭 안 고른 격자 → InstancedMesh, aSp = (돋은 시각 | -1, 난수, 키) ----------
  const spr = [];   // { x, z, cell }
  for (let x = -xMax; x <= xMax; x += SP.spacing) {
    for (let z = zMin; z <= zMax; z += SP.spacing) {
      const px = x + (rand() - 0.5) * SP.spacing * SP.jitter * 2;
      const pz = z + (rand() - 0.5) * SP.spacing * SP.jitter * 2;
      if (!inPlot(px, pz, 0.5)) continue;
      const ci = Math.floor((px - box.x0) / RD.cell);
      const cj = Math.floor((pz - box.z0) / RD.cell);
      spr.push({ x: px, z: pz, cell: cj * NX + ci });
    }
  }
  const NS = spr.length;
  const aSpArr = new Float32Array(NS * 3);
  const sproutGeo = sproutGeometry(THREE);
  const aSp = new THREE.InstancedBufferAttribute(aSpArr, 3);
  sproutGeo.setAttribute('aSp', aSp);
  const sprouts = new THREE.InstancedMesh(sproutGeo, sproutMaterial(THREE, SP, U), NS);
  sprouts.name = 'm12_sprouts';
  sprouts.castShadow = false;           // 정점 변형이 그림자 패스에 없음
  sprouts.receiveShadow = true;
  sprouts.frustumCulled = false;
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    spr.forEach((s, k) => {
      e.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      sprouts.setMatrixAt(k, m4.compose(v.set(s.x, PL.soil - 0.08, s.z), q.setFromEuler(e), one));
      aSpArr.set([-1, rand(), lerp(SP.hMin, SP.hMax, rand())], k * 3);
    });
  }
  group.add(sprouts);
  let unborn = NS;
  /** 녹은 칸의 새싹을 돋게 (돋은 시각 = 지금) */
  function sproutCheck(now, spread = 0) {
    if (!unborn) return;
    const M = gs.M;
    let changed = false;
    for (let k = 0; k < NS; k++) {
      if (aSpArr[k * 3] >= 0 || M[spr[k].cell] < SP.bornAt) continue;
      aSpArr[k * 3] = now + aSpArr[k * 3 + 1] * spread;
      unborn--;
      changed = true;
    }
    if (changed) { aSp.needsUpdate = true; tipB.needsUpdate = true; }
  }

  // ---------- 3월 씨앗 (심길 것) + 표면 점 ----------
  const seed = await loadSeed(ctx);
  seed.name = 'm12_seed';
  const seedSprout = seed.getObjectByName('m03_sprout');
  if (seedSprout) seedSprout.visible = false;    // 씨앗만 (새싹은 3월의 것)
  seed.updateMatrixWorld(true);
  const seedMesh = seed.getObjectByName('m03_seed')?.isMesh ? seed.getObjectByName('m03_seed')
    : (() => { let m = null; seed.traverse((o) => { if (!m && o.isMesh && o.visible) m = o; }); return m; })();
  const seedBB = new THREE.Box3().setFromObject(seedMesh);
  const SEED_H = seedBB.max.y - seedBB.min.y;
  const SEED_MID = (seedBB.max.y + seedBB.min.y) / 2;
  const sp = surfacePoints(seedMesh.geometry, NS, mulberry32(RD.seed + 7));
  {
    const v = new THREE.Vector3();
    const rel = seedMesh.matrixWorld;   // seed 루트 = 원점이라 world = 루트 공간
    for (let k = 0; k < NS; k++) {
      v.fromArray(sp, k * 3).applyMatrix4(rel).toArray(sp, k * 3);
    }
  }
  const PLANT = new THREE.Vector3(0, 0, R - (PL.r0 + PL.r1) / 2);   // 밭 가운데
  seed.position.set(PLANT.x, -GA.bury * SEED_H * GA.seedPlant - seedBB.min.y * GA.seedPlant, PLANT.z);
  seed.rotation.set(0.15, 0.6, 0.08);
  seed.scale.setScalar(0);
  seed.visible = false;
  seed.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  group.add(seed);
  const seedHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: GA.haloColor, transparent: true, depthWrite: false, opacity: 0,
    blending: THREE.AdditiveBlending,
  }));
  seedHalo.position.set(PLANT.x, SEED_H * GA.seedPlant * (0.5 - GA.bury) + 0.3, PLANT.z);
  seedHalo.scale.setScalar(GA.halo);
  seedHalo.visible = false;
  group.add(seedHalo);

  // ---------- 새싹 끝 빛 점 → 씨앗 모양 (Points 하나 = Shape Morphing) ----------
  const tipPos = new Float32Array(NS * 3);
  const tipR = new Float32Array(NS);
  spr.forEach((s, k) => { tipPos.set([s.x, PL.soil - 0.08, s.z], k * 3); tipR[k] = rand(); });
  const tipGeo = new THREE.BufferGeometry();
  tipGeo.setAttribute('position', new THREE.BufferAttribute(tipPos, 3));
  const tipB = new THREE.BufferAttribute(aSpArr, 3);   // 새싹과 같은 배열 (돋은 시각·키)
  tipGeo.setAttribute('aB', tipB);
  tipGeo.setAttribute('aSeedP', new THREE.BufferAttribute(sp, 3));
  tipGeo.setAttribute('aR', new THREE.BufferAttribute(tipR, 1));
  const hoverC = new THREE.Vector3(PLANT.x, GA.hoverY, PLANT.z);
  const plantC = new THREE.Vector3(PLANT.x, seed.position.y + SEED_MID * GA.seedPlant, PLANT.z);
  const MU = {
    uG: { value: -1 },
    uHover: { value: hoverC },
    uPlant: { value: plantC },
    uSeedMid: { value: SEED_MID },
  };
  const tips = new THREE.Points(tipGeo, tipMaterial(THREE, W.tip, GA, U, MU));
  tips.name = 'm12_tips';
  tips.frustumCulled = false;
  tips.renderOrder = 2;
  group.add(tips);

  // ---------- 밭 전체 눈밭: 바닥 반짝임 + 공중 눈 결정 (Points 하나, GPU) ----------
  const GL = W.glitter;
  const gpos = [];
  const gAt = [];
  const r2a = IN_R * IN_R;
  const r2b = OUT_R * OUT_R;
  const sample = () => {
    for (let t = 0; t < 40; t++) {
      const r = Math.sqrt(lerp(r2a, r2b, rand()));
      const [x, z] = toLocal(r, (rand() * 2 - 1) * HALF);
      if (ctx.sector.contains(x, z)) return [x, z];
    }
    return [0, 0];
  };
  for (let i = 0; i < GL.ground; i++) {
    const [x, z] = sample();
    if (inPlot(x, z, -0.6)) continue;   // 작은 밭 안은 눈 덮개가 따로
    gpos.push(x, 0.06, z);
    gAt.push(rand() * 60, 0);
  }
  for (let i = 0; i < GL.air; i++) {
    const [x, z] = sample();
    gpos.push(x, rand() * GL.airTop, z);
    gAt.push(rand() * 60, 1);
  }
  const glitGeo = new THREE.BufferGeometry();
  glitGeo.setAttribute('position', new THREE.Float32BufferAttribute(gpos, 3));
  glitGeo.setAttribute('aG', new THREE.Float32BufferAttribute(gAt, 2));
  const glitter = new THREE.Points(glitGeo, glitterMaterial(THREE, GL, U));
  glitter.name = 'm12_snowglitter';
  glitter.frustumCulled = false;
  group.add(glitter);
  const cNight = new THREE.Color(GL.night);
  const cDay = new THREE.Color(GL.day);

  // ---------- 눈밭 물들임: 해가 오르면 분홍 → 금빛, 해 쪽(바깥 호)이 더 ----------
  const TI = W.tint;
  const tintGeo = sectorFan(THREE, R, IN_R, OUT_R, HALF, 40, 20);
  {
    const p = tintGeo.attributes.position;
    const col = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), R - p.getZ(i));
      col.set([1, 1, 1, lerp(0.35, 1, (r - IN_R) / (OUT_R - IN_R))], i * 4);
    }
    tintGeo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  }
  const tint = new THREE.Mesh(tintGeo, new THREE.MeshBasicMaterial({
    color: TI.dawn, vertexColors: true, transparent: true, opacity: 0, depthWrite: false,
  }));
  tint.name = 'm12_snowtint';
  tint.position.y = 0.025;
  tint.renderOrder = -1;
  tint.frustumCulled = false;
  tint.visible = false;
  group.add(tint);
  const cDawn = new THREE.Color(TI.dawn);
  const cGold = new THREE.Color(TI.day);

  // ---------- 해: 원반 + 빛무리 + 광선 (바깥 호 너머 지평선) ----------
  const sun = new THREE.Group();
  sun.name = 'm12_sun';
  const disc = new THREE.Mesh(
    new THREE.SphereGeometry(SU.radius, 24, 16),
    new THREE.MeshBasicMaterial({ color: SU.color, fog: false, toneMapped: false }),
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: SU.glowColor, transparent: true, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(SU.glow);
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({
    map: raysTexture(THREE), color: SU.glowColor, transparent: true, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending, opacity: 0,
  }));
  rays.scale.setScalar(SU.rays);
  sun.add(halo, rays, disc);
  sun.visible = false;
  group.add(sun);

  const SK = W.sky;
  const cTop = SK.top.map((h) => new THREE.Color(h));
  const cBot = SK.bottom.map((h) => new THREE.Color(h));
  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();
  const three = (arr, k, out) => (k < 0.5 ? out.copy(arr[0]).lerp(arr[1], k * 2) : out.copy(arr[1]).lerp(arr[2], k * 2 - 1));
  const threeN = (arr, k) => (k < 0.5 ? lerp(arr[0], arr[1], k * 2) : lerp(arr[1], arr[2], k * 2 - 1));

  let p = 0;          // 해 진행 0..1
  let pTarget = 0;
  let pApplied = -1;
  /** 해 진행에 따른 작품 안 모습 (해·눈밭 반짝임·물들임) */
  function applyLocal() {
    const elev = THREE.MathUtils.degToRad(lerp(SU.elevMin, SU.elevMax, p));
    sun.position.set(SU.x, Math.sin(elev) * SU.dist, -Math.cos(elev) * SU.dist);
    halo.material.opacity = 0.45 + 0.55 * p;
    rays.material.opacity = smooth((p - 0.2) / 0.6) * 0.8;
    glitter.material.userData.u.uSun.value = p;
    glitter.material.color.copy(cNight).lerp(cDay, smooth(p));
    tint.material.opacity = TI.alpha * smooth(p / 0.7);
    tint.material.color.copy(cDawn).lerp(cGold, smooth((p - 0.35) / 0.65));
    tint.visible = tint.material.opacity > 0.002;
    pApplied = p;
  }
  function applySun() {
    applyLocal();
    ctx.sky.override({
      top: `#${three(cTop, p, tmpA).getHexString()}`,
      bottom: `#${three(cBot, p, tmpB).getHexString()}`,
      sunElev: lerp(SU.elevMin, SU.elevMax, p),
      sunIntensity: threeN(SK.sunIntensity, p),
      weight: 1,
    });
  }
  applyLocal();

  // ---------- 진행: melt → sweep(남은 눈 걷힘) → gather(빛 점 → 씨앗) → planted ----------
  let phase = 'melt';
  let phaseT = 0;
  let stepAcc = 0;
  let covered = gs.coverage();
  const T_PLANT = GA.times[2];

  function startSweep(now) {
    phase = 'sweep';
    phaseT = 0;
    sproutCheck(now);
  }
  function plantSeed() {
    phase = 'planted';
    MU.uG.value = 1e4;
    tips.visible = false;
    seed.visible = true;
    seedHalo.visible = true;
    ctx.ui.stamp();
  }
  /** 나갈 때: 걷히던 눈·모이던 빛은 끝난 상태로 (도장) */
  function finishAll() {
    if (phase !== 'sweep' && phase !== 'gather') return;
    gs.M.fill(1);
    upload();
    SU_.uAll.value = 1;
    const now = U.uTime.value;
    for (let k = 0; k < NS; k++) if (aSpArr[k * 3] < 0 || aSpArr[k * 3] > now) aSpArr[k * 3] = now - SP.grow;
    unborn = 0;
    aSp.needsUpdate = true;
    tipB.needsUpdate = true;
    seed.scale.setScalar(GA.seedPlant);
    seedHalo.material.opacity = 0.55;
    plantSeed();
  }

  // ---------- 안내 줄 ----------
  let hintKey = '';
  function refreshHint() {
    let key = 'sun';
    if (phase === 'planted') key = 'planted';
    else if (phase !== 'melt') key = 'gather';
    else if (p > 0.35 || covered > RD.focusCap + 0.05) key = 'melt';
    if (key === hintKey) return;
    hintKey = key;
    ctx.ui.setHint({
      sun: ctx.info.hint,
      melt: '해가 높을수록 눈이 빨리 녹습니다.',
      gather: '새싹의 빛이 모여 씨앗이 됩니다.',
      planted: '내년의 씨앗을 심었습니다.',
    }[key]);
  }

  /** 반응확산 단계 진행 (rate = 초당 단계, cap = 녹은 비율 상한) */
  function advance(dt, rate, feed, cap) {
    stepAcc = Math.min(stepAcc + rate * dt, RD.maxPerFrame);
    const n = Math.floor(stepAcc);
    if (!n || covered >= cap) return false;
    stepAcc -= n;
    gs.step(n, feed);
    covered = gs.coverage();
    upload();
    return true;
  }

  // 장식 요소는 포인터 판정에서 뺌 (main이 이동마다 작품 그룹을 raycast)
  group.traverse((o) => { o.raycast = () => {}; });

  return {
    group,
    update(dt, t, state) {
      sun.visible = state === 'field';
      if (state === 'idle') return;
      U.uTime.value = t;
      if (state === 'focus') {
        // SELECT 정면: 해가 낮게 걸린 새벽 — 가장자리 눈이 아주 느리게 녹음 (녹은 비율 상한까지)
        if (phase === 'melt' && advance(dt, RD.focusSteps, RD.feedMin, RD.focusCap)) sproutCheck(t);
        return;
      }
      // ---- field ----
      p = damp(p, pTarget, SU.follow, dt);
      if (Math.abs(p - pApplied) > 0.002) applySun();
      rays.material.rotation += dt * 0.03;
      if (phase === 'melt') {
        if (advance(dt, lerp(RD.stepsMin, RD.stepsMax, p), lerp(RD.feedMin, RD.feedMax, p), 2)) sproutCheck(t);
        if (covered >= RD.done) startSweep(t);
      } else if (phase === 'sweep') {
        // 남은 눈 섬이 가장자리부터 줄어듦 (녹음 확장) → 끝 무렵 전부 걷힘
        phaseT += dt;
        const k = clamp01(phaseT / SN.sweep);
        gs.thaw(Math.max(1, Math.round(dt * 14)));
        upload();
        SU_.uAll.value = smooth((k - 0.55) / 0.45);
        sproutCheck(t, 0.6);
        if (k >= 1) {
          phase = 'gather';
          phaseT = 0;
          for (let i = 0; i < NS; i++) if (aSpArr[i * 3] < 0) aSpArr[i * 3] = t;
          unborn = 0;
          aSp.needsUpdate = true;
          tipB.needsUpdate = true;
        }
      } else if (phase === 'gather') {
        phaseT += dt;
        MU.uG.value = phaseT;
        const k = smooth((phaseT - T_PLANT + 0.45) / 0.45);
        seed.visible = k > 0;
        seed.scale.setScalar(GA.seedPlant * k);
        seedHalo.visible = k > 0;
        seedHalo.material.opacity = 0.55 * k;
        if (phaseT >= T_PLANT) plantSeed();
      } else if (phase === 'planted') {
        seedHalo.material.opacity = 0.45 + 0.15 * Math.sin(t * 1.6);
      }
      refreshHint();
    },
    onEnter() {
      p = 0; pTarget = 0;
      stepAcc = 0;
      applySun();
      hintKey = '';
      refreshHint();
    },
    onExit() {
      finishAll();
      p = 0; pTarget = 0;
      applyLocal();
      sun.visible = false;
    },
    onPointer(ev) {
      if (ev.type === 'move') pTarget = clamp01((ev.ndc.y - SU.ndcMin) / (SU.ndcMax - SU.ndcMin));
    },
    dispose() {
      meltTex.dispose();
      disposeTree(group);
    },
  };
}

// =====================================================================================
// Reaction-Diffusion (Gray-Scott) — CPU 격자, 순수 (THREE 없음)
// =====================================================================================
/**
 * U(눈·기질) · V(녹음·따뜻함). 한 단계 (dt = 1, 9점 라플라시안):
 *   U' = U + du·∇²U − U·V² + F·(1 − U)
 *   V' = V + dv·∇²V + U·V² − (F + k)·V
 * 밭 틀 = no-flux 경계: mask 밖 이웃 칸(유령 칸)에 단계마다 안쪽 칸 값을 복사 → 경계를 가로지르는 확산 0
 *   (U 1 고정이면 경계 띠 전체가 공급을 받아 테두리가 한꺼번에 녹음). M = 녹음 누적 최댓값 (vLo..vHi → 0..1, 다시 얼지 않음)
 */
export function createGrayScott(nx, nz, mask, o) {
  const N = nx * nz;
  let U = new Float32Array(N).fill(1);
  let V = new Float32Array(N);
  let U2 = new Float32Array(N).fill(1);
  let V2 = new Float32Array(N);
  const M = new Float32Array(N);
  let maskCount = 0;
  for (let i = 0; i < N; i++) maskCount += mask[i];
  const inv = 1 / (o.vHi - o.vLo);
  // 유령 칸: mask 밖이면서 mask 안 이웃(8방향)이 있는 칸 → 그 안쪽 칸 하나 (dst, src 쌍)
  const ghost = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (mask[k]) continue;
      let src = -1;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const x = i + a;
        const y = j + b;
        if (x >= 0 && y >= 0 && x < nx && y < nz && mask[y * nx + x]) { src = y * nx + x; break; }
      }
      if (src >= 0) ghost.push(k, src);
    }
  }
  const NG = ghost.length;
  return {
    M,
    nx, nz,
    /** 밭 가장자리에서 seedIn칸 안쪽 자리 몇 곳에 V 원판 (서로 떨어지게) */
    seedEdges(rnd) {
      const d = o.seedIn;
      const ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && mask[j * nx + i];
      const cand = [];
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          if (!ok(i, j)) continue;
          let inner = true;
          for (let a = -d; a <= d && inner; a++) for (let b = -d; b <= d; b++) if (!ok(i + a, j + b)) { inner = false; break; }
          const edge = !ok(i + d + 2, j) || !ok(i - d - 2, j) || !ok(i, j + d + 2) || !ok(i, j - d - 2);
          if (inner && edge) cand.push(i, j);
        }
      }
      const picked = [];
      const minD2 = ((nx + nz) * 2 / o.seeds) ** 2 * 0.5;
      for (let tries = 0; tries < 2000 && picked.length < o.seeds * 2 && cand.length; tries++) {
        const k = Math.floor(rnd() * (cand.length / 2)) * 2;
        const ci = cand[k];
        const cj = cand[k + 1];
        if (picked.some((_, m) => m % 2 === 0 && (picked[m] - ci) ** 2 + (picked[m + 1] - cj) ** 2 < minD2)) continue;
        picked.push(ci, cj);
      }
      const r = o.seedR;
      for (let m = 0; m < picked.length; m += 2) {
        for (let b = -r; b <= r; b++) {
          for (let a = -r; a <= r; a++) {
            if (a * a + b * b > r * r || !ok(picked[m] + a, picked[m + 1] + b)) continue;
            const i = (picked[m + 1] + b) * nx + picked[m] + a;
            U[i] = 0.5;
            V[i] = 1;
          }
        }
      }
    },
    /** n 단계 진행 (공급률 feed) */
    step(n, feed) {
      const du = o.du;
      const dv = o.dv;
      const fk = feed + o.kill;
      for (let s = 0; s < n; s++) {
        for (let g = 0; g < NG; g += 2) { U[ghost[g]] = U[ghost[g + 1]]; V[ghost[g]] = V[ghost[g + 1]]; }
        for (let j = 1; j < nz - 1; j++) {
          let i = j * nx + 1;
          for (let x = 1; x < nx - 1; x++, i++) {
            if (!mask[i]) { U2[i] = 1; V2[i] = 0; continue; }
            const u = U[i];
            const v = V[i];
            const lu = 0.2 * (U[i - 1] + U[i + 1] + U[i - nx] + U[i + nx])
              + 0.05 * (U[i - nx - 1] + U[i - nx + 1] + U[i + nx - 1] + U[i + nx + 1]) - u;
            const lv = 0.2 * (V[i - 1] + V[i + 1] + V[i - nx] + V[i + nx])
              + 0.05 * (V[i - nx - 1] + V[i - nx + 1] + V[i + nx - 1] + V[i + nx + 1]) - v;
            const uvv = u * v * v;
            U2[i] = u + du * lu - uvv + feed * (1 - u);
            V2[i] = v + dv * lv + uvv - fk * v;
          }
        }
        let t = U; U = U2; U2 = t;
        t = V; V = V2; V2 = t;
      }
      for (let i = 0; i < N; i++) {
        if (!mask[i]) continue;
        const m = (V[i] - o.vLo) * inv;
        if (m > M[i]) M[i] = m > 1 ? 1 : m;
      }
    },
    /** 녹은 칸 비율 (mask 안, M ≥ melted) */
    coverage() {
      let c = 0;
      for (let i = 0; i < N; i++) if (mask[i] && M[i] >= o.melted) c++;
      return maskCount ? c / maskCount : 0;
    },
    /** 다 녹은 뒤: 남은 눈 섬이 가장자리부터 줄어듦 — M = max(M, 이웃 평균 + 0.04), 격자 전체 */
    thaw(n) {
      for (let s = 0; s < n; s++) {
        for (let j = 0; j < nz; j++) {
          for (let i = 0; i < nx; i++) {
            const k = j * nx + i;
            const a = M[i > 0 ? k - 1 : k] + M[i < nx - 1 ? k + 1 : k] + M[j > 0 ? k - nx : k] + M[j < nz - 1 ? k + nx : k];
            const m = a * 0.25 + 0.04;
            V2[k] = m > M[k] ? Math.min(1, m) : M[k];
          }
        }
        M.set(V2);
      }
      V2.fill(0);
    },
  };
}

/** 메시 표면 위 점 n개 (삼각형 넓이 비례) */
function surfacePoints(geo, n, rnd) {
  const pos = geo.attributes.position;
  const idx = geo.index;
  const tri = idx ? idx.count / 3 : pos.count / 3;
  const vi = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  const cum = new Float64Array(tri);
  let sum = 0;
  const P = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  for (let t = 0; t < tri; t++) {
    const [a, b, c] = [P(vi(t, 0)), P(vi(t, 1)), P(vi(t, 2))];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    sum += 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    cum[t] = sum;
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = rnd() * sum;
    let lo = 0;
    let hi = tri - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
    const [a, b, c] = [P(vi(lo, 0)), P(vi(lo, 1)), P(vi(lo, 2))];
    let u = rnd();
    let v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    for (let k = 0; k < 3; k++) out[i * 3 + k] = a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v;
  }
  return out;
}

// =====================================================================================
// 도형
// =====================================================================================
/** 밭 틀 안 흙 위 눈 덮개: 호를 따라 줄, 양옆은 부채꼴 경계와 평행한 선까지 (y = 높이) */
function plotCoverGeometry(THREE, PL, R, sidePhi, y) {
  const segR = 32;
  const segA = 48;
  const r0 = PL.r0 + PL.board;
  const r1 = PL.r1 - PL.board;
  const pos = [];
  const nrm = [];
  const idx = [];
  for (let j = 0; j <= segR; j++) {
    const r = lerp(r0, r1, j / segR);
    const lim = sidePhi(r, PL.edge + PL.board);
    for (let i = 0; i <= segA; i++) {
      const phi = -lim + (2 * lim * i) / segA;
      pos.push(r * Math.sin(phi), y, R - r * Math.cos(phi));
      nrm.push(0, 1, 0);
    }
  }
  for (let j = 0; j < segR; j++) {
    for (let i = 0; i < segA; i++) {
      const a = j * (segA + 1) + i;
      const b = a + segA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);   // 위를 향함
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** 새싹 하나 (높이 1 = 꼭대기): 엇갈린 줄기 두 장 + 떡잎 두 장. 노멀 = 위쪽 (멀리서 부드럽게) */
function sproutGeometry(THREE) {
  const P = [];
  const w = 0.035;
  const sh = 0.68;
  // 줄기 (X·Z 평면 두 장)
  P.push(-w, 0, 0, w, 0, 0, w, sh, 0, -w, 0, 0, w, sh, 0, -w, sh, 0);
  P.push(0, 0, -w, 0, 0, w, 0, sh, w, 0, 0, -w, 0, sh, w, 0, sh, -w);
  // 떡잎 (마름모, 양옆으로 비스듬히)
  for (const s of [-1, 1]) {
    const b = [0, sh - 0.02, 0];
    const tip = [s * 0.5, 1.0, 0];
    const l = [s * 0.25, 0.9, 0.16];
    const r = [s * 0.25, 0.9, -0.16];
    P.push(...b, ...l, ...tip, ...b, ...tip, ...r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const n = new Float32Array(P.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

/** 부채꼴(마당 중심 (0, R) 기준, 반지름 r0..r1, 각도 ±half) 평면 격자 — y = 0 */
function sectorFan(THREE, R, r0, r1, half, segA, segR) {
  const pos = [];
  const idx = [];
  for (let j = 0; j <= segR; j++) {
    const r = lerp(r0, r1, j / segR);
    for (let i = 0; i <= segA; i++) {
      const phi = -half + (2 * half * i) / segA;
      pos.push(r * Math.sin(phi), 0, R - r * Math.cos(phi));
    }
  }
  for (let j = 0; j < segR; j++) {
    for (let i = 0; i < segA; i++) {
      const a = j * (segA + 1) + i;
      const b = a + segA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** 해 광선: 가운데서 뻗는 가는 빛살 12개 */
function raysTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let k = 0; k < 12; k++) {
    g.rotate((Math.PI * 2) / 12);
    const len = k % 2 ? 100 : 124;
    const grad = g.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -5);
    g.lineTo(len, 0);
    g.lineTo(0, 5);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =====================================================================================
// 셰이더 (내장 재질 + onBeforeCompile — 조명·안개·그림자 받기는 Three 그대로)
// =====================================================================================
/** 안개를 덜 받음 (uFogMix 0..1) — SELECT 부감의 새벽 안개 속에서도 새싹·빛 점이 읽히게 */
const FOG_PARTIAL = /* glsl */`
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp(- fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * uFogMix);
  #endif`;

/** 눈 덮개: 녹음 텍스처(R) ≥ 경계면 버림(흙이 보임), 경계 바로 앞 = 젖은 물기(어둡고 매끈 → 반짝) */
function snowMaterial(THREE, SN, SU_) {
  const mat = new THREE.MeshStandardMaterial({ color: SN.color, roughness: SN.roughness, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SU_);
    shader.vertexShader = 'uniform vec4 uBox;\nvarying vec2 vMUv;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        vMUv = vec2((position.x - uBox.x) * uBox.z, (position.z - uBox.y) * uBox.w);`);
    shader.fragmentShader = /* glsl */`
      uniform sampler2D uMelt;
      uniform float uTh, uAll, uRim, uWetRough;
      uniform vec3 uWet;
      varying vec2 vMUv;
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float m12_m = texture2D(uMelt, vMUv).r;
        float m12_th = mix(uTh, -0.02, uAll);
        if (m12_m >= m12_th) discard;
        float m12_rim = smoothstep(m12_th - uRim, m12_th, m12_m);
        diffuseColor.rgb = mix(diffuseColor.rgb, uWet, m12_rim * 0.8);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, uWetRough, m12_rim);`);
  };
  mat.customProgramCacheKey = () => 'm12-snow';
  return mat;
}

/** 새싹: aSp = (돋은 시각 | -1, 난수, 키). 돋으면 grow초 동안 튀어 오르듯 자람, 갓 돋은 끝은 금빛 */
function sproutMaterial(THREE, SP, U) {
  const mat = new THREE.MeshStandardMaterial({
    color: SP.color, roughness: 0.75, metalness: 0, side: THREE.DoubleSide,
  });
  const SU_ = { uTipCol: { value: new THREE.Color(SP.tipGlow) } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, SU_);
    shader.vertexShader = /* glsl */`
      attribute vec3 aSp;
      uniform float uTime, uGrowT;
      varying float vGlow;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        float m12_k = aSp.x < 0.0 ? 0.0 : clamp((uTime - aSp.x) / uGrowT, 0.0, 1.0);
        float m12_b = m12_k - 1.0;
        float m12_e = 1.0 + 2.70158 * m12_b * m12_b * m12_b + 1.70158 * m12_b * m12_b;   // easeOutBack
        float m12_s = aSp.z * m12_e * step(0.0001, m12_k);
        vec3 transformed = position * m12_s;
        transformed.x += sin(uTime * 1.1 + aSp.y * 40.0) * 0.05 * position.y * m12_s;   // 새벽 바람
        vGlow = m12_k > 0.0 ? position.y * position.y * exp(-max(uTime - aSp.x, 0.0) * 0.7) : 0.0;`);
    shader.fragmentShader = /* glsl */`
      uniform vec3 uTipCol;
      uniform float uFogMix;
      varying float vGlow;
    ` + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.12 + uTipCol * vGlow * 1.5;`)
      .replace('#include <fog_fragment>', FOG_PARTIAL);
  };
  mat.customProgramCacheKey = () => 'm12-sprout';
  return mat;
}

/**
 * 새싹 끝 빛 점 → 씨앗 (Shape Morphing). position = 새싹 뿌리, aB = (돋은 시각, 난수, 키), aSeedP = 씨앗 표면 점,
 * aR = 난수. uG = 모임 시작 뒤 시각(-1 = 아직): 점마다 조금씩 늦게 날아올라 → 큰 씨앗 모양(돌며) → 밭 가운데로 내려앉아 작아짐
 */
function tipMaterial(THREE, TP, GA, U, MU) {
  const mat = new THREE.PointsMaterial({
    color: TP.color, size: TP.size, map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const [tForm, tDown, tPlant] = GA.times;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, MU, {
      uGT: { value: new THREE.Vector4(tForm, tDown, tPlant, GA.stagger) },
      uBig: { value: GA.seedBig },
      uSmall: { value: GA.seedPlant },
      uArc: { value: GA.arc },
    });
    shader.vertexShader = /* glsl */`
      attribute vec3 aB;
      attribute vec3 aSeedP;
      attribute float aR;
      uniform float uTime, uGrowT, uG, uSeedMid, uBig, uSmall, uArc;
      uniform vec3 uHover, uPlant;
      uniform vec4 uGT;
      varying float vI;
    ` + shader.vertexShader
      .replace('#include <project_vertex>', /* glsl */`
        float m12_born = aB.x < 0.0 ? 0.0 : clamp((uTime - aB.x) / uGrowT, 0.0, 1.0);
        vec3 m12_tip = position + vec3(0.0, aB.z * m12_born, 0.0);
        vec3 m12_p = m12_tip;
        float m12_i = m12_born * (0.45 + 0.25 * sin(uTime * 2.0 + aR * 50.0));
        float m12_sz = 1.0;
        if (uG >= 0.0) {
          float kL = smoothstep(0.0, uGT.x - uGT.w, uG - aR * uGT.w);
          float kD = smoothstep(uGT.y, uGT.z, uG);
          float ang = uTime * 0.6;
          vec3 sp = aSeedP - vec3(0.0, uSeedMid, 0.0);
          sp = vec3(cos(ang) * sp.x + sin(ang) * sp.z, sp.y, -sin(ang) * sp.x + cos(ang) * sp.z);
          vec3 c = mix(uHover, uPlant, kD * kD);
          vec3 seedPos = c + sp * mix(uBig, uSmall, kD);
          float e = kL * kL * (3.0 - 2.0 * kL);
          m12_p = mix(m12_tip, seedPos, e) + vec3(0.0, sin(3.14159 * kL) * uArc * (0.6 + 0.8 * aR), 0.0);
          m12_i = mix(m12_i, 1.0, smoothstep(0.0, 0.2, kL)) * (1.0 - smoothstep(uGT.z - 0.4, uGT.z, uG));
          m12_sz = mix(1.0, 1.5, kL) * mix(1.0, 0.45, kD);
        }
        vI = m12_i;
        vec4 mvPosition = modelViewMatrix * vec4(m12_p, 1.0);
        gl_Position = projectionMatrix * mvPosition;`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * m12_sz * step(0.002, vI);');
    shader.fragmentShader = 'uniform float uFogMix;\nvarying float vI;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.a *= vI;')
      .replace('#include <fog_fragment>', FOG_PARTIAL);
  };
  mat.customProgramCacheKey = () => 'm12-tip';
  return mat;
}

/** 눈밭 반짝임: aG = (위상, 종류 0 바닥·1 공중). 바닥 = 드문드문 반짝, 공중 = 천천히 내려앉는 눈 결정 (해가 오르면 밝게) */
function glitterMaterial(THREE, GL, U) {
  const mat = new THREE.PointsMaterial({
    color: GL.night, size: GL.size, map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const GU = { uSun: { value: 0 }, uAirTop: { value: GL.airTop }, uFall: { value: GL.fall } };
  mat.userData.u = GU;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: U.uTime }, GU);
    shader.vertexShader = /* glsl */`
      attribute vec2 aG;
      uniform float uTime, uSun, uAirTop, uFall;
      varying float vI;
    ` + shader.vertexShader
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = position;
        float m12_sz = 1.0;
        if (aG.y > 0.5) {
          float sp = 0.6 + 0.4 * fract(aG.x * 3.7);
          transformed.y = mod(position.y - uTime * uFall * sp, uAirTop);
          transformed.x += sin(uTime * 0.5 + aG.x) * 0.8;
          transformed.z += cos(uTime * 0.4 + aG.x * 1.3) * 0.6;
          vI = (0.2 + 0.5 * uSun) * smoothstep(0.0, 1.5, transformed.y) * smoothstep(uAirTop, uAirTop - 2.0, transformed.y);
          m12_sz = 0.55;
        } else {
          float tw = pow(0.5 + 0.5 * sin(uTime * (1.1 + fract(aG.x * 7.3) * 2.2) + aG.x), 12.0);
          vI = (0.1 + 0.9 * tw) * (0.35 + 0.65 * uSun);
          m12_sz = 0.6 + 0.8 * tw;
        }`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * m12_sz;');
    shader.fragmentShader = 'varying float vI;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.a *= vI;');
  };
  mat.customProgramCacheKey = () => 'm12-glitter';
  return mat;
}
