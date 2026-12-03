// 12월 · 여명 — 겨울 새벽, 작은 새 밭. 설계 = .claude/skills/design-works/m12.md (§배치 2 퀄업)
// 주 Space Colonization(#13): 작은 새 밭(부채꼴 안쪽, 반지름 26~68)에 유인점 60개(= 할 일). 안쪽 틀 옆 뿌리에서 가지가
//   유인점 쪽으로 뻗고, 닿은 유인점은 사라지며 그 자리에 작물(기존 glb)이 맺힌다. 유인점이 적어 금방 다 닿음.
//   풀이는 결정적(시드 고정)이라 미리 풀어 두고, 가지·작물·유인점 모습은 '보여 준 반복 수' uGrow 하나의 함수(GPU).
//   클릭 = 성장 단계(타임랩스) — 해가 높을수록(마우스 높이) 한 번에 더 많이·더 빨리.
// 보조 Shape Morphing(#38): 내년 소원 글자 → 캔버스 글자 윤곽 점 → 흩어짐 → 씨앗 모양으로 보간 → 밭 바깥 눈밭에 심김 →
//   새 유인점이 되어 다시 풀이(이미 보인 반복은 그대로) → 가지가 그쪽으로 뻗음. 심으면 도장.
// 밭 전체 = 새벽 눈밭(바닥 반짝임·공중 눈 결정, GPU), 해는 바깥 호 너머. FIELD 아닌 상태는 갱신 없음, focus만 미리보기.
import { smooth, clamp01, lerp, damp, clickTracker, glowTexture, disposeTree } from './_lib_e.js';
import { mulberry32 } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';

export const month = 12;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w12;
  const PL = W.plot;
  const SC = W.sc;
  const SU = W.sun;
  const WI = W.wish;
  const G = W.grow;
  const group = new THREE.Group();
  group.name = 'work_m12';
  const R = ctx.sector.center.length();          // 마당 중심 = 로컬 (0, 0, R)
  const HALF = ctx.sector.span / 2;
  const IN_R = ctx.sector.innerR;
  const OUT_R = ctx.sector.outerR;
  const toLocal = (r, phi) => [r * Math.sin(phi), R - r * Math.cos(phi)];
  // 부채꼴 경계에서 d만큼 안쪽(경계와 평행한 선)이 반지름 r을 지나는 각도
  const sidePhi = (r, d) => HALF - Math.asin(Math.min(1, d / r));
  const inPlot = (x, z, m) => {
    const r = Math.hypot(x, R - z);
    const phi = Math.atan2(x, R - z);
    return r > PL.r0 + PL.board + m && r < PL.r1 - PL.board - m
      && r * Math.sin(HALF - Math.abs(phi)) > PL.edge + PL.board + m;
  };

  // ---------- 작은 새 밭 (glb 원점 = 마당 중심) ----------
  const plot = await ctx.loadGLB('models/m12_plot.glb');
  plot.name = 'm12_plot';
  plot.position.set(0, 0, R);
  group.add(plot);

  // ---------- 유인점: Poisson 원판 표본(공용 src/algo)에서 60개 ----------
  const rand = mulberry32(SC.seed);
  const zMin = R - PL.r1;
  const zMax = R - PL.r0 * Math.cos(HALF);
  const xMax = PL.r1 * Math.sin(HALF);
  const flat = poissonPick(SC.attractors, { minX: -xMax, maxX: xMax, minZ: zMin, maxZ: zMax },
    (x, z) => inPlot(x, z, SC.inset), SC.seed);
  const NBASE = flat.length / 2;
  const attrs = [];   // { x, y, z, appear, seed, kind, s, yaw }
  for (let i = 0; i < NBASE; i++) {
    attrs.push({
      x: flat[i * 2], y: lerp(SC.yMin, SC.yMax, rand()), z: flat[i * 2 + 1], appear: 0, seed: false,
      kind: i % W.crop.kinds.length, s: lerp(W.crop.scaleMin, W.crop.scaleMax, rand()), yaw: rand() * Math.PI * 2,
    });
  }
  // 내년 씨앗 자리 (심기 전에는 풀이에 없음 = appear ∞)
  for (let i = 0; i < WI.max; i++) {
    const [x, z] = toLocal(WI.slotR, WI.slotPhi[i] * HALF);
    attrs.push({ x, y: 0.2, z, appear: Infinity, seed: true, kind: -1, s: 0, yaw: rand() * Math.PI * 2 });
  }
  const NA = attrs.length;
  const rootR = PL.r0 + PL.board + 0.6;
  const roots = SC.roots.map((k) => {
    const [x, z] = toLocal(rootR, k * sidePhi(rootR, PL.edge + 1.5));
    return [x, PL.soil, z];
  });
  const solveOpts = {
    roots, influence: SC.influence, kill: SC.kill, step: SC.step, yMin: SC.yMin, yMax: SC.yMax, maxIt: SC.maxIt,
  };
  let sol = solveSC(attrs, solveOpts);
  const fullOf = (s) => s.end + 1 + W.crop.grow;   // 마지막 작물까지 다 자란 uGrow

  // ---------- 공용 유니폼 ----------
  const U = {
    uGrow: { value: 0 },
    uTime: { value: 0 },
    uNightCol: { value: new THREE.Color(SC.night).multiplyScalar(SC.nightGlow) },
    uFrontCol: { value: new THREE.Color(SC.frontGlow) },
    uFront: { value: SC.front },
    uFogMix: { value: W.fogMix },
  };

  // ---------- 가지: 원기둥 하나를 InstancedMesh로 (자람·굵어짐 = 정점 셰이더) ----------
  const CAP = 720;
  const segGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, false);
  segGeo.translate(0, 0.5, 0);
  const aBr = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  segGeo.setAttribute('aBr', aBr);
  const branches = new THREE.InstancedMesh(segGeo, branchMaterial(THREE, SC, U), CAP);
  branches.name = 'm12_branches';
  branches.castShadow = false;           // 정점 변형이 그림자 패스에 없음
  branches.receiveShadow = true;
  branches.frustumCulled = false;
  group.add(branches);

  // ---------- 가지 끝 작물: 종류·부품(재질)마다 InstancedMesh (Shape Key 'grow' = 셰이더 보간) ----------
  const lib = await ctx.loadGLB('models/m12_crops.glb');
  lib.updateMatrixWorld(true);
  const m4 = new THREE.Matrix4();
  const m4b = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const cropSets = W.crop.kinds.map((name, kk) => {
    const kindObj = lib.getObjectByName(name);
    const inv = new THREE.Matrix4().copy(kindObj.matrixWorld).invert();
    const list = attrs.map((a, i) => i).filter((i) => attrs[i].kind === kk);
    const aCr = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2);
    kindObj.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone();
      const pos = geo.attributes.position;
      const mp = geo.morphAttributes.position?.[0];
      const d = new Float32Array(pos.count * 3);
      if (mp) {
        const rel = geo.morphTargetsRelative;
        for (let i = 0; i < pos.count; i++) {
          d[i * 3] = mp.getX(i) - (rel ? 0 : pos.getX(i));
          d[i * 3 + 1] = mp.getY(i) - (rel ? 0 : pos.getY(i));
          d[i * 3 + 2] = mp.getZ(i) - (rel ? 0 : pos.getZ(i));
        }
      }
      geo.morphAttributes = {};
      geo.morphTargetsRelative = false;
      geo.setAttribute('aGrowD', new THREE.BufferAttribute(d, 3));
      geo.setAttribute('aCr', aCr);
      const local = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      const im = new THREE.InstancedMesh(geo, cropMaterial(o.material, W.crop, U), list.length);
      im.name = `m12_tip_${o.name}`;
      im.castShadow = false;
      im.receiveShadow = true;
      im.frustumCulled = false;
      list.forEach((ai, j) => {
        const a = attrs[ai];
        e.set(0, a.yaw, 0);
        m4.compose(v3.set(a.x, a.y - 0.15, a.z), q.setFromEuler(e), s3.setScalar(a.s));
        im.setMatrixAt(j, m4b.multiplyMatrices(m4, local));
      });
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    });
    list.forEach((ai, j) => { aCr.array[j * 2 + 1] = rand(); });
    return { list, aCr };
  });

  // ---------- 유인점 빛 (Points 하나: 살아 있으면 맥동, 닿으면 번쩍하고 사라짐, 씨앗은 남음) ----------
  const apos = new Float32Array(NA * 3);
  const aA = new Float32Array(NA * 4);   // appear(보임 ≥ 0) · 닿은 반복 · 씨앗 · 위상
  attrs.forEach((a, i) => {
    apos.set([a.x, a.y, a.z], i * 3);
    aA.set([a.seed ? -1 : 0, 1e4, a.seed ? 1 : 0, rand() * 40], i * 4);
  });
  const attrGeo = new THREE.BufferGeometry();
  attrGeo.setAttribute('position', new THREE.BufferAttribute(apos, 3));
  attrGeo.setAttribute('aA', new THREE.BufferAttribute(aA, 4));
  const attrPts = new THREE.Points(attrGeo, attractorMaterial(THREE, W.attractor, U));
  attrPts.name = 'm12_attractors';
  attrPts.frustumCulled = false;
  attrPts.renderOrder = 1;
  group.add(attrPts);

  // ---------- 끌림 선: 지금 자라는 반복에서 유인점 → 끌리는 가지 끝 ----------
  const pullPos = new Float32Array(NA * 6);
  const pullGeo = new THREE.BufferGeometry();
  pullGeo.setAttribute('position', new THREE.BufferAttribute(pullPos, 3).setUsage(THREE.DynamicDrawUsage));
  pullGeo.setDrawRange(0, 0);
  const pulls = new THREE.LineSegments(pullGeo, new THREE.LineBasicMaterial({
    color: W.pull.color, transparent: true, opacity: W.pull.opacity, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  pulls.name = 'm12_pulls';
  pulls.frustumCulled = false;
  pulls.renderOrder = 1;
  group.add(pulls);
  let pullShown = -1;
  function showPulls(force) {
    const it = Math.floor(U.uGrow.value + 1e-6) + 1;   // 자라고 있는(또는 다음) 반복
    if (it === pullShown && !force) return;
    pullShown = it;
    const pl = sol.pulls[it] || [];
    for (let k = 0; k < pl.length; k += 2) {
      const a = attrs[pl[k]];
      const n = sol.nodes[pl[k + 1]];
      pullPos.set([a.x, a.y, a.z, n.x, n.y, n.z], k * 3);
    }
    pullGeo.attributes.position.needsUpdate = true;
    pullGeo.setDrawRange(0, pl.length);
  }

  // 풀이 결과 → 가지 인스턴스·작물 맺힘 시각·유인점 닿은 시각 (풀 때마다, 이벤트성)
  function layout() {
    const { nodes, killIt, killer } = sol;
    const N = nodes.length;
    // 파이프 모형: 끝(잎) 수 → 굵기 r = rTip·√(잎 수)
    const kids = new Int32Array(N);
    for (let n = 0; n < N; n++) if (nodes[n].parent >= 0) kids[nodes[n].parent]++;
    const w = new Float32Array(N);
    for (let n = 0; n < N; n++) w[n] = kids[n] === 0 ? 1 : 0;
    for (let a = 0; a < NA; a++) if (killer[a] >= 0) w[killer[a]] += 1;   // 작물 잔가지도 끝
    for (let n = N - 1; n >= 0; n--) if (nodes[n].parent >= 0) w[nodes[n].parent] += w[n];
    let k = 0;
    const seg = (ax, ay, az, bx, by, bz, birth, rF) => {
      if (k >= CAP) return;
      v3.set(bx - ax, by - ay, bz - az);
      const len = v3.length();
      if (len < 1e-4) return;
      v3.divideScalar(len);
      const back = Math.min(rF * 0.7, len * 0.4);   // 마디가 벌어지지 않게 뒤로 조금 겹침
      q.setFromUnitVectors(UP, v3);
      m4.compose(s3.set(ax - v3.x * back, ay - v3.y * back, az - v3.z * back), q, new THREE.Vector3(1, len + back, 1));
      branches.setMatrixAt(k, m4);
      aBr.array.set([birth, SC.rTip, rF, 0], k * 4);
      k++;
    };
    for (let n = 0; n < N; n++) {
      const nd = nodes[n];
      if (nd.parent < 0) continue;
      const pa = nodes[nd.parent];
      seg(pa.x, pa.y, pa.z, nd.x, nd.y, nd.z, nd.birth, Math.min(SC.rMax, SC.rTip * Math.sqrt(w[n])));
    }
    for (let a = 0; a < NA; a++) {
      if (killer[a] < 0) continue;
      const nd = nodes[killer[a]];
      const t = attrs[a];
      seg(nd.x, nd.y, nd.z, t.x, t.y, t.z, killIt[a] + 1, SC.rTip);
      aA[a * 4 + 1] = killIt[a];
    }
    for (let a = 0; a < NA; a++) if (killer[a] < 0) aA[a * 4 + 1] = 1e4;
    branches.count = k;
    branches.instanceMatrix.needsUpdate = true;
    aBr.needsUpdate = true;
    attrGeo.attributes.aA.needsUpdate = true;
    for (const cs of cropSets) {
      cs.list.forEach((ai, j) => { cs.aCr.array[j * 2] = killer[ai] >= 0 ? killIt[ai] + 1 : 1e4; });
      cs.aCr.needsUpdate = true;
    }
    showPulls(true);
  }
  layout();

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
    if (inPlot(x, z, -0.6)) continue;   // 흙 위에는 안 뿌림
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

  // ---------- 눈밭 물들임 (MAY): 해가 오르면 분홍 → 금빛, 해 쪽(바깥 호)이 더 ----------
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

  // ---------- 보조 Shape Morphing: 소원 글자 → 흩어짐 → 씨앗 모양 → 심김 ----------
  const NP = WI.points;
  const seedObj = lib.getObjectByName('m12_seed');
  const seedGeo = seedObj.geometry;
  seedGeo.computeBoundingBox();
  const SEED_H = seedGeo.boundingBox.max.y - seedGeo.boundingBox.min.y;
  const mPos = new Float32Array(WI.max * NP * 3);    // 글자 윤곽 점 (화면 평면 오프셋, m) — 심을 때 채움
  const mScat = new Float32Array(WI.max * NP * 3);
  const mSeed = new Float32Array(WI.max * NP * 3);
  const mW = new Float32Array(WI.max * NP * 2);
  {
    const sp = surfacePoints(seedGeo, NP, mulberry32(SC.seed + 7));
    for (let w = 0; w < WI.max; w++) {
      for (let i = 0; i < NP; i++) {
        const k = w * NP + i;
        const j = (i * 7919 + w * 31) % NP;   // 소원마다 다른 짝 (같은 씨앗 표면)
        mSeed.set([sp[j * 3], sp[j * 3 + 1], sp[j * 3 + 2]], k * 3);
        // 흩어지는 자리: 반지름 scatter 공 안
        let x; let y; let z;
        do { x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1; } while (x * x + y * y + z * z > 1);
        mScat.set([x * WI.scatter, y * WI.scatter * 0.7 + WI.scatter * 0.2, z * WI.scatter], k * 3);
        mW.set([w, rand()], k * 2);
      }
    }
  }
  const morphGeo = new THREE.BufferGeometry();
  morphGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  morphGeo.setAttribute('aScatter', new THREE.BufferAttribute(mScat, 3));
  morphGeo.setAttribute('aSeedP', new THREE.BufferAttribute(mSeed, 3));
  morphGeo.setAttribute('aW', new THREE.BufferAttribute(mW, 2));
  const MU = {
    uT: { value: new Array(WI.max).fill(-1) },
    uHover: { value: Array.from({ length: WI.max }, () => new THREE.Vector3()) },
    uPlant: { value: Array.from({ length: WI.max }, () => new THREE.Vector3()) },
    uClock: { value: 0 },
  };
  const morph = new THREE.Points(morphGeo, morphMaterial(THREE, WI, MU, SEED_H));
  morph.name = 'm12_wish_morph';
  morph.frustumCulled = false;
  morph.renderOrder = 2;
  morph.visible = false;
  group.add(morph);

  // 심긴 씨앗 (InstancedMesh, m12_seed 물방울형 = 3월 씨앗 형태)
  const seedMat = seedObj.material.clone();
  seedMat.emissive = new THREE.Color(WI.seedGlow);
  seedMat.emissiveIntensity = 0.9;
  const seeds = new THREE.InstancedMesh(seedGeo, seedMat, WI.max);
  seeds.name = 'm12_wish_seeds';
  seeds.castShadow = false;
  seeds.frustumCulled = false;
  m4.makeScale(0, 0, 0);
  for (let i = 0; i < WI.max; i++) seeds.setMatrixAt(i, m4);
  group.add(seeds);
  function setSeed(i, k) {
    const a = attrs[NBASE + i];
    const s = WI.seedPlant * Math.max(k, 0);
    e.set(0.18, a.yaw, 0.1);
    seeds.setMatrixAt(i, m4.compose(v3.set(a.x, -0.3 * SEED_H * s, a.z), q.setFromEuler(e), s3.setScalar(s)));
    seeds.instanceMatrix.needsUpdate = true;
  }

  const wishes = [];   // { i, t, done }
  const box = document.createElement('div');
  box.className = 'w12-wish';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = WI.maxLen;
  input.placeholder = '내년에 심을 것';
  input.setAttribute('aria-label', '내년에 심을 것');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '심기';
  box.append(input, btn);
  document.body.appendChild(box);
  // 입력 중 키(← → Esc Enter R…)가 카메라·전환으로 가지 않게
  const stopKey = (ev) => ev.stopPropagation();
  input.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); submitWish(); }
    else if (ev.key === 'Escape') input.blur();
  });
  input.addEventListener('keyup', stopKey);
  btn.addEventListener('click', () => submitWish());

  const T_PLANT = WI.times[4];
  function submitWish() {
    const text = input.value.trim().slice(0, WI.maxLen);
    if (!text || wishes.length >= WI.max) return;
    input.value = '';
    const i = wishes.length;
    const pts = textPoints(text, NP, mulberry32(SC.seed + 100 + i), WI);
    mPos.set(pts, i * NP * 3);
    morphGeo.attributes.position.addUpdateRange(i * NP * 3, NP * 3);
    morphGeo.attributes.position.needsUpdate = true;
    const a = attrs[NBASE + i];
    MU.uHover.value[i].set(a.x * WI.hoverPull, WI.hoverY, a.z);   // 글자는 밭 가운데 쪽 하늘에, 씨앗만 제 자리로
    MU.uPlant.value[i].set(a.x, 0, a.z);
    MU.uT.value[i] = 0;
    morph.visible = true;
    wishes.push({ i, t: 0, done: false });
    if (wishes.length >= WI.max) box.classList.remove('w12-show');
    btn.blur();
    input.blur();
  }

  /** 씨앗이 심김 → 새 유인점. 이미 보인 반복은 바꾸지 않게 다음다음 반복부터 끌어당김 → 다시 풀이 */
  function plant(w) {
    w.done = true;
    w.t = T_PLANT;
    MU.uT.value[w.i] = -1;
    setSeed(w.i, 1);
    const ai = NBASE + w.i;
    const wasFull = gTarget >= fullOf(sol) - 1e-6;
    attrs[ai].appear = Math.floor(gDisp + 1e-6) + 2;
    aA[ai * 4] = 0;
    sol = solveSC(attrs, solveOpts);
    layout();
    if (wasFull) gTarget = fullOf(sol);   // 다 자란 뒤 심었으면 새 가지가 저절로 씨앗 쪽으로
    if (!wishes.some((x) => !x.done)) morph.visible = false;
    ctx.ui.stamp();
  }

  // ---------- 안내 줄 ----------
  let hintKey = '';
  function refreshHint() {
    let key = 'sun';
    if (wishes.some((w) => w.done)) key = 'planted';
    else if (gDisp >= fullOf(sol) - 1e-3) key = 'wish';
    else if (gTarget > 0 || p > 0.6) key = 'grow';
    if (key === hintKey) return;
    hintKey = key;
    ctx.ui.setHint({
      sun: ctx.info.hint,
      grow: '클릭할수록 자랍니다. 해가 높으면 더 많이.',
      wish: '내년에 심을 것을 위 칸에 적어 보세요.',
      planted: '내년의 씨앗을 심었습니다.',
    }[key]);
  }

  // ---------- 상태 ----------
  let gDisp = 0;      // 보여 준 반복 수 (FIELD)
  let gTarget = 0;    // 클릭으로 정한 목표
  const click = clickTracker(W.clickPx);
  let raysSpin = 0;
  const PV = W.preview;
  const PV_GROW = PV.its / PV.rate;
  const PV_RET = PV.its / PV.retract;
  const PV_CYCLE = PV_GROW + PV.hold + PV_RET + PV.rest;
  let pvClock = 0;
  let previewing = false;
  const previewG = (c) => {
    if (c < PV_GROW) return c * PV.rate;
    if (c < PV_GROW + PV.hold) return PV.its;
    if (c < PV_GROW + PV.hold + PV_RET) return PV.its - (c - PV_GROW - PV.hold) * PV.retract;
    return 0;
  };

  function grow() {
    const full = fullOf(sol);
    if (gTarget >= full) return;
    gTarget = Math.min(full, Math.max(gTarget, gDisp) + lerp(G.burstMin, G.burstMax, p));
  }

  function finishAll() {
    for (const w of wishes) if (!w.done) plant(w);
    gDisp = gTarget;
    U.uGrow.value = gDisp;
    showPulls();
  }

  // 장식 요소는 포인터 판정에서 뺌 (main이 이동마다 작품 그룹을 raycast)
  group.traverse((o) => { o.raycast = () => {}; });

  return {
    group,
    update(dt, t, state) {
      sun.visible = state === 'field';
      if (state === 'field') {
        U.uTime.value = t;
        MU.uClock.value = t;
        p = damp(p, pTarget, SU.follow, dt);
        if (Math.abs(p - pApplied) > 0.002) applySun();
        raysSpin += dt * 0.03;
        rays.material.rotation = raysSpin;
        if (gDisp < gTarget) gDisp = Math.min(gTarget, gDisp + lerp(G.rateMin, G.rateMax, p) * dt);
        U.uGrow.value = gDisp;
        showPulls();
        for (const w of wishes) {
          if (w.done) continue;
          w.t += dt;
          MU.uT.value[w.i] = w.t;
          if (w.t > T_PLANT - 0.5) setSeed(w.i, smooth((w.t - T_PLANT + 0.5) / 0.5));
          if (w.t >= T_PLANT) plant(w);
        }
        refreshHint();
        return;
      }
      if (state === 'focus') {
        U.uTime.value = t;
        if (gTarget === 0 && !wishes.length) {
          // SELECT 정면: 처음 몇 반복을 아주 느리게 — 가지가 유인점 몇 개 쪽으로 뻗었다 거둬짐을 반복
          previewing = true;
          pvClock = (pvClock + dt) % PV_CYCLE;
          U.uGrow.value = previewG(pvClock);
          showPulls();
        }
        return;
      }
      // idle: 미리보기가 남아 있으면 빨리 거둬들이고 멈춤
      if (previewing) {
        U.uGrow.value = Math.max(gDisp, U.uGrow.value - dt * PV.retract * 3);
        pvClock = 0;
        showPulls();
        if (U.uGrow.value <= gDisp) previewing = false;
      }
    },
    onEnter() {
      previewing = false;
      pvClock = 0;
      U.uGrow.value = gDisp;
      showPulls(true);
      p = 0; pTarget = 0;
      applySun();
      hintKey = '';
      refreshHint();
      if (wishes.length < WI.max) box.classList.add('w12-show');
    },
    onExit() {
      click.reset();
      box.classList.remove('w12-show');
      input.blur();
      finishAll();
      p = 0; pTarget = 0;
      applyLocal();
      sun.visible = false;
    },
    onPointer(ev) {
      if (ev.type === 'move') {
        if (ev.native.target?.closest?.('.w12-wish')) return;   // 입력칸 위에서는 해를 움직이지 않음
        pTarget = clamp01((ev.ndc.y - SU.ndcMin) / (SU.ndcMax - SU.ndcMin));
        return;
      }
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) grow();
    },
    dispose() {
      box.remove();
      disposeTree(group);
    },
  };
}

// =====================================================================================
// Space Colonization (Runions et al. 2007) — 결정적, 순수 함수
// =====================================================================================
/**
 * attrs[i] = { x, y, z, appear } — appear 반복부터 끌어당김(∞ = 없음). 반복마다:
 *  1) 살아 있는 유인점마다 가장 가까운 가지 마디를 찾고, 영향 반경 안이면 그 마디에 방향을 더함
 *  2) 끌린 마디마다 평균 방향으로 step만큼 새 마디 (이미 있는 마디와 너무 가까우면 안 만듦)
 *     아무것도 못 자라면: 가장 가까운 (유인점, 마디) 한 쌍이 한 마디 뻗음 (영향 반경 밖 씨앗도 결국 닿게)
 *  3) 닿음 반경 안에 마디가 생긴 유인점은 닿음(제거) — 그 반복 번호와 닿은 마디를 기록
 * 반환 { nodes[{x,y,z,parent,birth}], killIt[], killer[], pulls[it] = [a, n, a, n, …], end }
 */
function solveSC(attrs, o) {
  const nodes = o.roots.map(([x, y, z]) => ({ x, y, z, parent: -1, birth: 0 }));
  const A = attrs.length;
  const killIt = new Float64Array(A).fill(Infinity);
  const killer = new Int32Array(A).fill(-1);
  const pulls = [];
  const dI2 = o.influence * o.influence;
  const dK2 = o.kill * o.kill;
  const dup2 = (o.step * 0.3) ** 2;
  const nearest = (p) => {
    let best = -1;
    let bd = Infinity;
    for (let n = 0; n < nodes.length; n++) {
      const q = nodes[n];
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
      if (d < bd) { bd = d; best = n; }
    }
    return [best, bd];
  };
  const add = (n, vx, vy, vz, check, it) => {
    const l = Math.hypot(vx, vy, vz);
    if (l < 1e-6) return false;
    const pa = nodes[n];
    const x = pa.x + (vx / l) * o.step;
    const y = Math.min(o.yMax, Math.max(o.yMin, pa.y + (vy / l) * o.step));
    const z = pa.z + (vz / l) * o.step;
    if (check) {
      for (let m = 0; m < nodes.length; m++) {
        const c = nodes[m];
        if ((c.x - x) ** 2 + (c.y - y) ** 2 + (c.z - z) ** 2 < dup2) return false;
      }
    }
    nodes.push({ x, y, z, parent: n, birth: it });
    return true;
  };
  let end = 0;
  for (let it = 1; it <= o.maxIt; it++) {
    const act = [];
    let alive = 0;
    for (let a = 0; a < A; a++) {
      if (killIt[a] !== Infinity || !(attrs[a].appear < Infinity)) continue;
      alive++;
      if (attrs[a].appear <= it) act.push(a);
    }
    if (!alive) break;
    if (!act.length) continue;
    const acc = new Map();
    const pl = [];
    let fbA = -1;
    let fbN = -1;
    let fbD = Infinity;
    for (const a of act) {
      const p = attrs[a];
      const [n, d] = nearest(p);
      if (d < fbD) { fbD = d; fbA = a; fbN = n; }
      if (d > dI2) continue;
      const l = Math.sqrt(d) || 1;
      const v = acc.get(n) || [0, 0, 0];
      v[0] += (p.x - nodes[n].x) / l;
      v[1] += (p.y - nodes[n].y) / l;
      v[2] += (p.z - nodes[n].z) / l;
      acc.set(n, v);
      pl.push(a, n);
    }
    const before = nodes.length;
    for (const [n, v] of acc) add(n, v[0], v[1], v[2], true, it);
    if (nodes.length === before && fbA >= 0) {
      const p = attrs[fbA];
      const pa = nodes[fbN];
      add(fbN, p.x - pa.x, p.y - pa.y, p.z - pa.z, false, it);
      if (!acc.size) pl.push(fbA, fbN);
    }
    pulls[it] = pl;
    for (const a of act) {
      const [n, d] = nearest(attrs[a]);
      if (d < dK2) { killIt[a] = it; killer[a] = n; }
    }
    end = it;
  }
  return { nodes, killIt, killer, pulls, end };
}

/** Poisson 원판 표본에서 n개: 표본 간격을 이분 탐색해 n개 이상 나오는 가장 넓은 간격 → 섞어서 n개 */
function poissonPick(n, bounds, contains, seed) {
  let lo = 0.5;
  let hi = 15;
  let pts = null;
  for (let k = 0; k < 12; k++) {
    const md = (lo + hi) / 2;
    const s = new PoissonSampler({ minDist: md, bounds, contains, seed });
    const got = s.fill();
    if (got.length / 2 >= n) { lo = md; pts = got.slice(); } else hi = md;
  }
  if (!pts) pts = new PoissonSampler({ minDist: lo, bounds, contains, seed }).fill().slice();
  const rnd = mulberry32(seed + 1);
  const idx = [...Array(pts.length / 2).keys()];
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const out = [];
  for (const k of idx.slice(0, n)) out.push(pts[k * 2], pts[k * 2 + 1]);
  return out;
}

// =====================================================================================
// Shape Morphing 재료
// =====================================================================================
/** 글자 윤곽 점: 캔버스에 글자를 그려 가장자리 픽셀(안 ↔ 밖 경계)을 고르게 n개 — 화면 평면 오프셋(m) */
function textPoints(text, n, rnd, WI) {
  const fs = 120;
  const font = `700 ${fs}px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  const c = document.createElement('canvas');
  let g = c.getContext('2d', { willReadFrequently: true });
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width + fs * 0.6);
  c.height = Math.round(fs * 1.5);
  g = c.getContext('2d', { willReadFrequently: true });
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(text, c.width / 2, c.height / 2);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const on = (x, y) => data[(y * c.width + x) * 4 + 3] >= 128;
  const edge = [];
  for (let y = 1; y < c.height - 1; y++) {
    for (let x = 1; x < c.width - 1; x++) {
      if (on(x, y) && (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1))) edge.push(x, y);
    }
  }
  const out = new Float32Array(n * 3);
  const m = edge.length / 2;
  if (!m) return out;
  const s = Math.min(WI.textH / fs, WI.textMaxW / c.width);
  for (let i = 0; i < n; i++) {
    const k = Math.min(m - 1, Math.floor(((i + rnd()) * m) / n)) * 2;   // 층화 표본 → 윤곽 전체에 고르게
    out[i * 3] = (edge[k] + rnd() - 0.5 - c.width / 2) * s;
    out[i * 3 + 1] = (c.height / 2 - edge[k + 1] + rnd() - 0.5) * s;
  }
  return out;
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
// 셰이더 (내장 재질 + onBeforeCompile — 조명·안개·그림자 받기는 Three 그대로)
// =====================================================================================
/** 안개를 덜 받음 (uFogMix 0..1) — SELECT 부감의 새벽 안개 속에서도 가지·작물·유인점이 읽히게 */
const FOG_PARTIAL = /* glsl */`
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp(- fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * uFogMix);
  #endif`;

/** 가지: aBr = (태어난 반복, 끝 굵기, 다 자란 굵기, -). 태어난 반복 동안 길이 0 → 1, 나이 들수록 굵어지고 갈색 */
function branchMaterial(THREE, SC, U) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0 });
  const BU = {
    uThicken: { value: SC.thicken },
    uYoung: { value: new THREE.Color(SC.young) },
    uBark: { value: new THREE.Color(SC.bark) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, BU);
    shader.vertexShader = /* glsl */`
      attribute vec4 aBr;
      uniform float uGrow, uThicken, uFront;
      varying float vAge;
      varying float vFront;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        float m12_k = clamp(uGrow - aBr.x + 1.0, 0.0, 1.0);
        float m12_age = max(uGrow - aBr.x, 0.0);
        float m12_r = mix(aBr.y, aBr.z, smoothstep(0.0, uThicken, m12_age)) * step(0.0001, m12_k);
        m12_r *= mix(1.0, 0.82, position.y);
        vec3 transformed = vec3(position.x * m12_r, position.y * m12_k, position.z * m12_r);
        vAge = m12_age;
        vFront = m12_k > 0.0 ? exp(-(uGrow - aBr.x + 1.0) * uFront) : 0.0;`);
    shader.fragmentShader = /* glsl */`
      uniform vec3 uYoung, uBark, uNightCol, uFrontCol;
      uniform float uFogMix;
      varying float vAge;
      varying float vFront;
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        diffuseColor.rgb *= mix(uYoung, uBark, smoothstep(1.0, 12.0, vAge));`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        totalEmissiveRadiance += uNightCol + uFrontCol * vFront * 1.6;`)
      .replace('#include <fog_fragment>', FOG_PARTIAL);
  };
  mat.customProgramCacheKey = () => 'm12-branch';
  return mat;
}

/** 가지 끝 작물: aCr = (맺히는 반복, 난수). Shape Key 'grow' 차이(aGrowD)를 uGrow로 보간 + 맺힐 때 번쩍 */
function cropMaterial(src, CR, U) {
  const mat = src.clone();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, { uCropGrow: { value: CR.grow } });
    shader.vertexShader = /* glsl */`
      attribute vec3 aGrowD;
      attribute vec2 aCr;
      uniform float uGrow, uCropGrow, uFront, uTime;
      varying float vFront;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        float m12_kc = clamp((uGrow - aCr.x) / uCropGrow, 0.0, 1.0);
        float m12_g = 1.0 - pow(1.0 - m12_kc, 3.0);
        float m12_s = smoothstep(0.0, 0.3, m12_kc);
        vec3 transformed = (position + aGrowD * m12_g) * m12_s;
        transformed.x += sin(uTime * 0.9 + aCr.y * 30.0) * 0.02 * position.y * m12_s;   // 새벽 바람
        vFront = m12_kc > 0.0 ? exp(-(uGrow - aCr.x) * uFront) : 0.0;`);
    shader.fragmentShader = /* glsl */`
      uniform vec3 uNightCol, uFrontCol;
      uniform float uFogMix;
      varying float vFront;
    ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        totalEmissiveRadiance += uNightCol + uFrontCol * vFront * 1.2;`)
      .replace('#include <fog_fragment>', FOG_PARTIAL);
  };
  mat.customProgramCacheKey = () => 'm12-crop';
  return mat;
}

/** 유인점: aA = (보임 ≥ 0, 닿은 반복, 씨앗, 위상). 살아 있으면 맥동, 닿으면 부풀며 사라짐, 씨앗은 계속 빛남 */
function attractorMaterial(THREE, AT, U) {
  const mat = new THREE.PointsMaterial({
    color: AT.color, size: AT.size, map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, { uSeedSize: { value: AT.seedSize / AT.size } });
    shader.vertexShader = /* glsl */`
      attribute vec4 aA;
      uniform float uGrow, uTime, uSeedSize;
      varying float vI;
    ` + shader.vertexShader
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        float m12_since = uGrow - aA.y;
        float m12_alive = 0.6 + 0.4 * sin(uTime * 1.7 + aA.w);
        float m12_seed = step(0.5, aA.z);
        vI = aA.x < 0.0 ? 0.0 : (m12_since < 0.0 ? m12_alive
          : mix(1.6 * exp(-m12_since * 2.5), 0.75 + 0.25 * m12_alive, m12_seed));
        float m12_sz = mix(1.0 + max(m12_since, 0.0) * 1.5, uSeedSize, m12_seed);`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * m12_sz * step(0.002, vI);');
    shader.fragmentShader = 'uniform float uFogMix;\nvarying float vI;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.a *= vI;')
      .replace('#include <fog_fragment>', FOG_PARTIAL);
  };
  mat.customProgramCacheKey = () => 'm12-attractor';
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

/**
 * 소원 → 씨앗 (Shape Morphing): position = 글자 윤곽 오프셋(화면 평면), aScatter = 흩어지는 자리, aSeedP = 씨앗 표면 점,
 * aW = (소원 번호, 난수). 시각 times = [나타남, 글자 끝, 흩어짐 끝, 씨앗 모양 끝, 심김]. 모두 보기 공간에서 보간
 */
function morphMaterial(THREE, WI, MU, seedH) {
  const N = WI.max;
  const mat = new THREE.PointsMaterial({
    color: WI.color, size: WI.size, map: dotTexture(THREE), transparent: true, depthWrite: false,
    sizeAttenuation: true, fog: false,   // 보통 섞기: 밝은 새벽 눈밭 위에서도 글자가 읽히게
  });
  const [t0, t1, t2, t3, t4] = WI.times;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, MU, {
      uTimes: { value: new THREE.Vector4(t1, t2, t3, t4) },
      uAppear: { value: t0 },
      uStagger: { value: WI.stagger },
      uSeedBig: { value: WI.seedBig },
      uSeedPlant: { value: WI.seedPlant },
      uSeedH: { value: seedH },
    });
    shader.vertexShader = /* glsl */`
      attribute vec3 aScatter;
      attribute vec3 aSeedP;
      attribute vec2 aW;
      uniform float uT[${N}];
      uniform vec3 uHover[${N}];
      uniform vec3 uPlant[${N}];
      uniform vec4 uTimes;
      uniform float uAppear, uStagger, uSeedBig, uSeedPlant, uSeedH, uClock;
      varying float vI;
    ` + shader.vertexShader
      .replace('#include <project_vertex>', /* glsl */`
        int m12_w = int(aW.x + 0.5);
        float m12_t0 = uT[m12_w];
        float m12_t = m12_t0 - aW.y * uStagger;
        float kS = smoothstep(uTimes.x, uTimes.y, m12_t);
        float kG = smoothstep(uTimes.y, uTimes.z, m12_t);
        float kD = smoothstep(uTimes.z, uTimes.w, m12_t0);
        vec3 hov = uHover[m12_w];
        // 씨앗 모양: 천천히 돌며, 내려앉으면서 작아짐 (바닥 = 씨앗 밑)
        float ang = uClock * 0.7 + aW.x * 1.7;
        vec3 sp = aSeedP - vec3(0.0, uSeedH * 0.5, 0.0);
        sp = vec3(cos(ang) * sp.x + sin(ang) * sp.z, sp.y, -sin(ang) * sp.x + cos(ang) * sp.z);
        float sc = mix(uSeedBig, uSeedPlant, kD);
        vec3 seedPos = mix(hov, uPlant[m12_w], kD * kD) + sp * sc + vec3(0.0, uSeedH * 0.5 * sc, 0.0);
        vec3 wob = vec3(sin(uClock * 2.1 + aW.y * 40.0), cos(uClock * 1.7 + aW.y * 31.0), sin(uClock * 1.3 + aW.y * 17.0));
        vec4 textV = modelViewMatrix * vec4(hov + vec3(0.0, uSeedH * 0.5 * uSeedBig, 0.0), 1.0)
          + vec4(position.xy + wob.xy * 0.04, 0.0, 0.0);
        vec4 scatV = modelViewMatrix * vec4(hov + aScatter + wob * 0.6, 1.0);
        vec4 seedV = modelViewMatrix * vec4(seedPos, 1.0);
        vec4 mvPosition = mix(mix(textV, scatV, kS), seedV, kG);
        gl_Position = projectionMatrix * mvPosition;
        vI = m12_t0 < 0.0 ? 0.0
          : smoothstep(0.0, uAppear, m12_t) * (1.0 - smoothstep(uTimes.w - 0.4, uTimes.w, m12_t0));
        float m12_sz = mix(1.0, 0.45, kD) * (0.85 + 0.3 * fract(aW.y * 13.0));`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * m12_sz * step(0.002, vI);');
    shader.fragmentShader = 'varying float vI;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.a *= vI;');
  };
  mat.customProgramCacheKey = () => `m12-morph-${N}`;
  return mat;
}

// =====================================================================================
// 작은 도형 헬퍼
// =====================================================================================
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

/** 또렷한 점 (가운데 꽉 찬 원 + 짧은 번짐) — 소원 글자 점 */
function dotTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,1)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
