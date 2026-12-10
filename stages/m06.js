// 6월 열의 — 폭발 성장하는 나무 (배치 6 wt-a). SoT = design-works/m06.md §C안 무대 · §배치 6 구현
// 한여름 땡볕 큰 둔덕 밭(6월 땅 — 작물 줄) 가운데 5월보다 자란 같은 나무(1학기 한 그루 골격의 나이 4.0, ≈11 m, 싱싱한 잎 뭉치).
// 주인공 = 폭발 성장하는 나무, 알고리즘 = Space Colonization(#13) 하나:
//   하늘에 떠 있는 빛 점 1000개 = 유인점 = 해야 할 일(커밋). 각 유인점은 가장 가까운 가지 마디를 끌고(influence 안),
//   끌린 마디는 끄는 유인점들의 평균 방향으로 한 마디(step) 뻗음. 닿은(kill 거리) 유인점은 사라짐 = 커밋 하나.
//   굵기 = 파이프 모델(골격 + 새 가지 한 그래프 — 가지가 늘수록 줄기도 굵어짐).
// 인터랙션: 나무(또는 빛 점 덩어리)를 누르고 있는 동안 = 성장(초당 세대). 열이 차면(6 s) 짧은 밤(1.5시간 = 4 s) → 새벽에 다시.
//   안내 "커밋 n / 1000", ≈970에서 도장. 나무가 보이는 위쪽을 채우면 카메라가 물러남(ctx.view).
// 효과(알고리즘으로 세지 않음): 새 가지 끝 불티, 밤에 잎 처짐·빛 점 밝아짐, 열기 → 하늘 하얗게.
// 착지 (피드백 2라운드, 사용자 2026-12-10 ★): 5월 끝 모습(덩굴 감긴 마른 나무 · 누런 잎 · 갈라진 땅)에서 시작 → onEnter 뒤 intro.dur 초에
//   덩굴이 끝부터 시들며 걷히고 → 나무가 폭발 성장(5월 → 6월 나이·배율·굵기) · 잎·땅이 초록 · 작물이 돋음 · 빛 점이 나타남 → 그다음
//   지금 인터랙션 그대로. 변화 중 누르기 = 바로 이 달 모습(skip)만 (성장으로 세지 않음).
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m06.js (ctx.config.stages[6]) · 나무 골격 = stages[4].oneTree
import { buildStage, skyColors } from './_stage.js';
import {
  barkMaterial, createBranches, treeSkeleton, treeAt, tipSpots, leafClumpGeometry, clumpMaterial,
  fieldSpots, fieldMatrices, mergeBranches, mergeClumps, fieldGrowUniforms, fieldGrowMaterial, fieldGrowDepth,
  vineGeometry, vineMaterial, segParam,
} from './_tree.js';
import { ramp, tuftIntro, landCracks } from './_intro1.js';
import { mulberry32 } from '../src/algo/noise.js';
import { glowTexture, createGlowPoints } from './m03/fx.js';

export const month = 6;

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

// 밭 작은 나무 자람 셰이더 = _tree.js fieldGrow* (피드백 1라운드 6월 것을 피드백 2라운드에 4·5·6월 공용으로 옮김)

/** 유인점 = 빛 점 (일반 섞기 — 하얀 한낮 하늘에서도 금빛 원으로 보임, 밤엔 밝기 > 1 → 빛 번짐) */
function attractorPoints(THREE, n, A) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), alive = new Float32Array(n), seed = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aAlive', new THREE.BufferAttribute(alive, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uColor: { value: new THREE.Color(A.color) }, uK: { value: A.day }, uSize: { value: A.size }, uScale: { value: 600 },
    uTime: { value: 0 }, uTw: { value: A.twinkle }, uFade: { value: 1 },   // uFade = 나타남 (피드백 2라운드 착지 변화)
  };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    name: 'm06_attractors', uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aAlive, aSeed; uniform float uSize, uScale, uTime, uTw; varying float vA, vTw;
      void main() {
        vA = aAlive;
        vTw = 1.0 - uTw + uTw * (0.5 + 0.5 * sin(uTime * (1.3 + aSeed) + aSeed * 40.0));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlive > 0.01 ? max(2.0, uSize * uScale / -mv.z) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uK, uFade; varying float vA, vTw;
      void main() {
        if (vA <= 0.01) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = 1.0 - smoothstep(0.25, 0.55, d);
        float halo = 1.0 - smoothstep(0.3, 1.0, d);
        float a = vA * uFade * max(core, halo * 0.35);
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor * uK * vTw * mix(0.8, 1.25, core), a);
        #include <colorspace_fragment>
      }`,
  }));
  pts.name = 'm06_attractors';
  pts.frustumCulled = false;
  pts.raycast = () => {};
  return { pts, pos, alive, seed, uniforms, geo };
}

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const OT = ctx.config.stages[4].oneTree;
  const TC = ctx.config.tree;
  const TR = S.tree, PP = S.pipe, CL = S.clumps, SC = S.sc, A = S.attractors, NT = S.night, R = S.retreat, SP = S.sparks, IN = S.intro;
  const PREV = ctx.config.stages[5];                 // 앞 달(5월) 끝 모습 — 나무·잎·덩굴 (피드백 2라운드)
  const rand = mulberry32(606);
  const rnd = (a, b) => a + rand() * (b - a);
  const C = S.camera;

  const st = buildStage(ctx, { land: { clear: [{ x: 0, z: 0, r: S.clear.r }] }, light: S.light, intro: { dur: IN.dur } });
  const { scene, land, lights } = st;
  const dome = scene.getObjectByName('stage_sky');
  const DU = dome.material.uniforms;
  // 한낮 하늘 = 이 달 하늘색 (피드백 2라운드: 착지 때 돔은 공용 intro가 5월 색으로 칠해 둠 → 돔에서 읽지 않고 같은 식으로 계산)
  const dayC = skyColors(ctx);
  const day = {
    top: dayC.top, mid: dayC.mid, hor: dayC.horizon, below: dayC.horizon.clone(),
    fog: dayC.horizon.clone(), key: lights.key.intensity, hemi: lights.hemi.intensity, rim: lights.rim.intensity,
  };
  const rocks = scene.getObjectByName('stage_mood_rocks');   // 먼 떠 있는 바위 (빛 안 받는 재질) — 밤엔 하늘색 쪽으로 어둡게
  const rockDay = rocks ? rocks.material.color.clone() : null;
  const white = new THREE.Color(S.heatSky.color);
  const nTop = new THREE.Color(NT.top), nMid = new THREE.Color(NT.mid), nHor = new THREE.Color(NT.hor);
  const dTop = new THREE.Color(NT.dawnTop), dMid = new THREE.Color(NT.dawnMid), dHor = new THREE.Color(NT.dawnHor);

  // ---------- 나무 그래프 (골격 + 새 가지): 마디 i = 점 하나 + 부모 쪽 가지 하나 ----------
  const baseY = land.heightAt(0, 0) - TR.sink;
  const skel = treeSkeleton(OT);
  const segs = treeAt(skel, { ...OT, age: TR.age, scale: TR.scale, lean: TR.lean, leanAz: TR.leanAz });
  for (const s of segs) { s.a[1] += baseY; s.b[1] += baseY; }
  const MAXN = SC.maxNodes + segs.length + 1;
  const px = new Float32Array(MAXN), py = new Float32Array(MAXN), pz = new Float32Array(MAXN);
  const parent = new Int32Array(MAXN), kids = new Uint16Array(MAXN), tips = new Float32Array(MAXN), rad = new Float32Array(MAXN);
  const born = new Float32Array(MAXN), canGrow = new Uint8Array(MAXN), trunk = new Uint8Array(MAXN);
  const ax = new Float32Array(MAXN), ay = new Float32Array(MAXN), az = new Float32Array(MAXN), cnt = new Uint16Array(MAXN);
  let n = 0;
  function addNode(x, y, z, p, grow, isTrunk, b) {
    px[n] = x; py[n] = y; pz[n] = z; parent[n] = p; kids[n] = 0; born[n] = b; canGrow[n] = grow; trunk[n] = isTrunk;
    if (p >= 0) kids[p]++;
    return n++;
  }
  addNode(segs[0].a[0], segs[0].a[1], segs[0].a[2], -1, 0, 1, -1);
  const segNode = new Map();
  for (const s of segs) {
    const sp = skel.segs[s.i].parent;
    const p = sp >= 0 && segNode.has(sp) ? segNode.get(sp) : 0;
    segNode.set(s.i, addNode(s.b[0], s.b[1], s.b[2], p, s.depth >= TR.growDepth ? 1 : 0, s.depth === 0 ? 1 : 0, -1));
  }
  const nBase = n;
  const flareH = PP.flareH * TR.scale;
  function pipe() {
    tips.fill(0, 0, n);
    for (let i = n - 1; i >= 0; i--) {
      if (kids[i] === 0) tips[i] = 1;
      if (parent[i] >= 0) tips[parent[i]] += tips[i];
    }
    for (let i = 0; i < n; i++) {
      let r = Math.min(PP.maxR, PP.tipR * tips[i] ** (1 / PP.exp));
      if (trunk[i]) {
        const h = (parent[i] >= 0 ? py[parent[i]] : py[i]) - baseY;
        r *= 1 + PP.flare * Math.max(0, 1 - h / flareH) ** 2;
      }
      rad[i] = r * TR.scale;
    }
  }
  pipe();

  // ---------- 유인점 (= 커밋 1000) ----------
  const NA = SC.lobes.reduce((k, l) => k + l.n, 0);
  const atx = new Float32Array(NA), aty = new Float32Array(NA), atz = new Float32Array(NA);
  const aAlive = new Uint8Array(NA).fill(1), aNear = new Int32Array(NA).fill(-1), aD = new Float32Array(NA).fill(Infinity);
  {
    let k = 0;
    for (const L of SC.lobes) {
      for (let j = 0; j < L.n;) {
        const x = rnd(-1, 1), y = rnd(-1, 1), z = rnd(-1, 1);
        if (x * x + y * y + z * z > 1) continue;
        atx[k] = L.c[0] + x * L.r[0]; aty[k] = baseY + L.c[1] + y * L.r[1]; atz[k] = L.c[2] + z * L.r[2];
        k++; j++;
      }
    }
  }
  let commits = 0, aDirty = true;
  const kill2 = SC.kill * SC.kill;
  let infl = SC.influence;
  function relink(from) {
    for (let a = 0; a < NA; a++) {
      if (!aAlive[a]) continue;
      let best = aD[a], bi = aNear[a];
      const x = atx[a], y = aty[a], z = atz[a];
      for (let i = from; i < n; i++) {
        if (!canGrow[i]) continue;
        const d2 = (x - px[i]) ** 2 + (y - py[i]) ** 2 + (z - pz[i]) ** 2;
        if (d2 < best) { best = d2; bi = i; }
      }
      aD[a] = best; aNear[a] = bi;
      if (best < kill2) { aAlive[a] = 0; commits++; aDirty = true; }
    }
  }
  relink(0);

  let clock = 0, growFrom = n, done = false, stalled = 0;
  const newNodes = [];
  /** 한 세대: 끌린 마디마다 평균 방향으로 새 마디. 아무 마디도 안 나면 끄는 거리를 늘림 (먼 유인점까지) */
  function iterate() {
    ax.fill(0, 0, n); ay.fill(0, 0, n); az.fill(0, 0, n); cnt.fill(0, 0, n);
    const inf2 = infl * infl;
    for (let a = 0; a < NA; a++) {
      if (!aAlive[a] || aNear[a] < 0 || aD[a] > inf2) continue;
      const i = aNear[a], l = Math.sqrt(aD[a]) || 1;
      ax[i] += (atx[a] - px[i]) / l; ay[i] += (aty[a] - py[i]) / l; az[i] += (atz[a] - pz[i]) / l; cnt[i]++;
    }
    const from = n;
    newNodes.length = 0;
    for (let i = 0; i < from && n < MAXN; i++) {
      if (!cnt[i]) continue;
      const j = SC.jitter * cnt[i];
      let dx = ax[i] + rnd(-1, 1) * j, dy = ay[i] + rnd(-1, 1) * j, dz = az[i] + rnd(-1, 1) * j;
      const l = Math.hypot(dx, dy, dz);
      if (l < 1e-4) continue;
      dx *= SC.step / l; dy *= SC.step / l; dz *= SC.step / l;
      newNodes.push(addNode(px[i] + dx, py[i] + dy, pz[i] + dz, i, 1, 0, clock));
    }
    if (n === from) {
      stalled++;
      infl = Math.min(SC.influenceMax, infl * SC.stuckGrow);
      if (infl >= SC.influenceMax && stalled > 8) done = true;
      return false;
    }
    stalled = 0;
    growFrom = Math.min(growFrom, from);
    relink(from);
    pipe();
    if (commits >= NA || n >= MAXN) done = true;
    return true;
  }

  // ---------- 가지 ----------
  const barkMat = barkMaterial(THREE, TC, TR.bark);
  const branches = createBranches(THREE, TC, { capacity: MAXN, material: barkMat, radial: 6, open: true });
  branches.mesh.name = 'm06_tree';
  branches.mesh.frustumCulled = false;
  branches.mesh.raycast = () => {};
  scene.add(branches.mesh);
  const seg = { a: [0, 0, 0], b: [0, 0, 0], r: 0 };
  const grownK = (i) => (born[i] < 0 ? 1 : clamp01((clock - born[i]) * SC.rate));
  function writeBranch(i) {
    const p = parent[i];
    if (p < 0) { seg.a[0] = px[i]; seg.a[1] = py[i]; seg.a[2] = pz[i]; seg.b[0] = px[i]; seg.b[1] = py[i] + 1e-4; seg.b[2] = pz[i]; seg.r = 0; branches.writeAt(i, seg); return; }
    const f = grownK(i);
    seg.a[0] = px[p]; seg.a[1] = py[p]; seg.a[2] = pz[p];
    // 끝을 반지름만큼 늘려 꺾인 곳 틈을 덮음
    let dx = px[i] - px[p], dy = py[i] - py[p], dz = pz[i] - pz[p];
    const L = Math.hypot(dx, dy, dz) || 1;
    const ext = (L * f + rad[i] * 0.5 * f) / L;
    seg.b[0] = px[p] + dx * ext; seg.b[1] = py[p] + dy * ext; seg.b[2] = pz[p] + dz * ext;
    seg.r = rad[i] * (f < 1 ? 0.4 + 0.6 * f : 1);
    branches.writeAt(i, seg);
  }
  function drawBranches(from) {
    for (let i = from; i < n; i++) writeBranch(i);
    branches.commit(n);
  }

  // ---------- 잎 뭉치: 처음 나무(고정) + 새 가지 끝(끝 수 ≤ maxTips) ----------
  const clumpGeo = leafClumpGeometry(THREE, { leaves: CL.leaves, cols: 4, rows: 2, fold: CL.fold, seed: 63 });
  const baseSpots = tipSpots(segs, { rand, minDepth: 1, along: CL.base.along });
  const NBC = baseSpots.length;
  const clumps = new THREE.InstancedMesh(clumpGeo, clumpMaterial(THREE, TC), NBC + CL.sc.max);
  clumps.name = 'm06_clumps';
  clumps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clumps.frustumCulled = false;
  clumps.castShadow = true;
  clumps.receiveShadow = true;
  clumps.raycast = () => {};
  scene.add(clumps);
  const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry);
  const _col = new THREE.Color();
  // 뭉치마다 고정 무작위 (자리·회전·크기·색): 처음 나무 = 자리 표, 새 가지 = 마디 번호 해시
  const bc = baseSpots.map((sp) => {
    const sz = rnd(CL.base.size[0], CL.base.size[1]);
    return {
      x: sp.pos[0] + sp.dir[0] * sz * 0.3, y: sp.pos[1] + sp.dir[1] * sz * 0.3, z: sp.pos[2] + sp.dir[2] * sz * 0.3,
      ry: rand() * 6.283, rx: rnd(-0.4, 0.4), sz, t: rnd(CL.tint[0], CL.tint[1]), j: rand() - 0.5,
    };
  });
  const hash = (i, k) => { const h = mulberry32(i * 7919 + k * 104729 + 17); return h(); };
  const clumpNodes = [];
  let clumpGrowFrom = 0, droop = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function writeClump(k, x, y, z, ry, rx, sz) {
    const d = droop;
    _p.set(x, y - d * CL.droop.y * sz, z);
    _e.set(rx + d * 0.5, ry, 0);
    _s.set(sz, sz * 0.8 * (1 - CL.droop.squash * d), sz);
    clumps.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e), _s));
  }
  function rebuildClumpList() {
    clumpNodes.length = 0;
    for (let i = nBase; i < n && clumpNodes.length < CL.sc.max; i++) if (tips[i] <= CL.sc.maxTips) clumpNodes.push(i);
    clumpGrowFrom = clumpNodes.findIndex((i) => i >= growFrom);
    if (clumpGrowFrom < 0) clumpGrowFrom = clumpNodes.length;
    clumpNodes.forEach((i, k) => {
      _col.copy(fresh).lerp(dry, (CL.tint[0] + hash(i, 3) * (CL.tint[1] - CL.tint[0])) * 2).offsetHSL(0, 0, (hash(i, 4) - 0.5) * TC.leaf.jitter);
      clumps.setColorAt(NBC + k, _col);
    });
    if (clumps.instanceColor) clumps.instanceColor.needsUpdate = true;
  }
  function drawClumps(fromK) {
    if (fromK === 0) bc.forEach((c, k) => writeClump(k, c.x, c.y, c.z, c.ry, c.rx, c.sz));
    for (let k = fromK; k < clumpNodes.length; k++) {
      const i = clumpNodes[k];
      const f = grownK(i);
      const sz = lerp(CL.sc.size[0], CL.sc.size[1], hash(i, 1)) * (0.2 + 0.8 * f);
      const p = parent[i];
      writeClump(NBC + k, lerp(px[p], px[i], f), lerp(py[p], py[i], f), lerp(pz[p], pz[i], f), hash(i, 2) * 6.283, (hash(i, 5) - 0.5) * 0.8, sz);
    }
    clumps.count = NBC + clumpNodes.length;
    clumps.instanceMatrix.needsUpdate = true;
  }
  bc.forEach((c, k) => clumps.setColorAt(k, _col.copy(fresh).lerp(dry, c.t * 2).offsetHSL(0, 0, c.j * TC.leaf.jitter)));
  rebuildClumpList();

  // ---------- 밭 작은 나무 (피드백 1라운드) — 커밋 진행에 따라 주인공과 함께 자람 ----------
  const FT = S.fieldTrees;
  // (피드백 2라운드) 5월 끝 잎 색 (누런 잎) — 주인공·밭 잎이 이 색에서 한여름 색으로
  const dead = new THREE.Color(TC.leaf.dead);
  const fromLeaf = IN.leaves.from <= 0.5 ? fresh.clone().lerp(dry, IN.leaves.from * 2) : dry.clone().lerp(dead, (IN.leaves.from - 0.5) * 2);
  const FU = fieldGrowUniforms(THREE, { age0: FT.age[0], age1: FT.age[1], scale0: 1, scale1: FT.grow, tint: fromLeaf });
  const fieldExtra = [];                                    // 그림자 깊이 재질 (장면 추적기가 못 봄 → dispose에서)
  let fieldGrow = 0;
  let fBarkMat = null, fVineMeshes = [];
  const vineMat = vineMaterial(THREE, { key: 'm06_intro', dead: PREV.vine.dead });   // 5월 끝 덩굴 대역 (주인공·밭 같이) — 끝부터 걷힘
  vineMat.userData.U.uVineRev.value = 1;
  {
    const FC = FT.clumps;
    const frand = mulberry32(FT.seed);                      // 주인공 rand 순서를 바꾸지 않게 따로
    const fSpots = fieldSpots(land, {
      count: FT.count, seed: FT.seed, rMin: FT.rMin, rMax: FT.rMax, minDist: FT.minDist, maskMin: FT.maskMin,
      view: { ...FT.view, from: [C.position[0], C.position[2]], to: [C.target[0], C.target[2]] },
    });
    if (fSpots.length) {
      const NF = fSpots.length;
      const fMats = fieldMatrices(THREE, fSpots, { scale: FT.scale, tilt: FT.tilt, sink: FT.sink, seed: FT.seed + 1 });
      const tOpt = { ...OT, scale: 1, lean: FT.lean, leanAz: 0 };
      const fsegs = treeAt(skel, { ...tOpt, age: FT.age[1] });
      const r0 = new Map(treeAt(skel, { ...tOpt, age: FT.age[0] }).map((sg) => [sg.i, sg.r]));
      const rr = (r) => Math.max(FT.minR, r);
      const barkGeo = mergeBranches(THREE, fsegs, {
        radial: (sg) => (sg.depth >= 3 ? FT.twigRadial : FT.radial), minR: FT.minR, extend: FT.extend,
        grow: (sg) => [skel.segs[sg.i].born, skel.segs[sg.i].dur, Math.min(1, rr(r0.get(sg.i) ?? 0) / rr(sg.r))],
      });
      // 잎 뭉치: 처음부터 = 깊이 2 가지 끝 + 깊이 2 마디 일부 (고정) · 자람 = 깊이 3 가지마다 끝을 따라 (마디 사슬 3개)
      const isLast = (sg) => !fsegs.some((o) => o.depth === sg.depth && skel.segs[o.i].parent === sg.i);
      const bySkel = new Map(fsegs.map((sg) => [sg.i, sg]));
      const items = [];
      let lumSum = 0;
      const tint = () => {                                  // 주인공 뭉치와 같은 한여름 색
        const c = new THREE.Color().copy(fresh).lerp(dry, lerp(CL.tint[0], CL.tint[1], frand()) * 2);
        lumSum += c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
        return c;
      };
      const clumpItem = (sg, track) => {
        const sz = lerp(FC.size[0], FC.size[1], frand());
        const d = [sg.b[0] - sg.a[0], sg.b[1] - sg.a[1] + 0.6, sg.b[2] - sg.a[2]];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1;
        const off = [d[0] / dl * sz * 0.3, d[1] / dl * sz * 0.3, d[2] / dl * sz * 0.3];
        const at = (q) => [q[0] + off[0], q[1] + off[1], q[2] + off[2]];
        const k = track ? 1 : 0.4 + frand() * 0.5;
        const pos = at([sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k, sg.a[2] + (sg.b[2] - sg.a[2]) * k]);
        items.push({
          pos, size: sz,
          rot: [(frand() - 0.5) * 0.8, frand() * Math.PI * 2, 0],
          scale: [sz, sz * 0.8, sz],
          color: tint(),
          track: track ? { pts: track.map(at), born: skel.segs[track.first].born, dur: track.dur } : null,
        });
      };
      for (const sg of fsegs) {
        if (sg.depth === 2 && isLast(sg)) clumpItem(sg, null);
        else if (sg.depth === 2 && frand() < FC.along) clumpItem(sg, null);
        else if (sg.depth === 3 && isLast(sg)) {
          const chain = [];
          for (let i = sg.i; i >= 0 && skel.segs[i].depth === 3; i = skel.segs[i].parent) chain.unshift(bySkel.get(i));
          const pts = [chain[0].a, ...chain.map((c) => c.b)];
          while (pts.length < 4) pts.unshift(pts[0]);
          const tr = pts.slice(-4);
          tr.first = chain[0].i;
          tr.dur = chain.reduce((k, c) => k + skel.segs[c.i].dur, 0);
          clumpItem(sg, tr);
        }
      }
      const fClumpGeo = leafClumpGeometry(THREE, { leaves: FC.leaves, cols: 4, rows: 2, fold: CL.fold, seed: 63 });
      const leafGeo = mergeClumps(THREE, fClumpGeo, items);
      fClumpGeo.dispose();
      FU.uFTintLum.value = (lumSum / Math.max(1, items.length)) * IN.leaves.ao;
      const lagA = new Float32Array(NF);
      {
        const r = mulberry32(FT.seed + 3);
        for (let i = 0; i < NF; i++) lagA[i] = FT.lag[0] + r() * (FT.lag[1] - FT.lag[0]);
      }
      const lag = () => new THREE.InstancedBufferAttribute(lagA.slice(), 1);
      barkGeo.setAttribute('aLag', lag());
      leafGeo.setAttribute('aLag', lag());
      const barkM = fieldGrowMaterial(barkMaterial(THREE, TC, 'fresh'), FU, 'bark', 'm06_field');
      fBarkMat = barkM;
      const leafM = fieldGrowMaterial(new THREE.MeshStandardMaterial({
        name: 'm06_field_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
      }), FU, 'clump', 'm06_field');
      // (피드백 2라운드) 5월 끝 밭 덩굴 대역: 처음 나무(나이 age[0]) 모양에 5월 밭 덩굴과 같은 식으로 감김 — 변화 앞쪽에 끝부터 걷힘
      {
        const FV5 = PREV.fieldTrees.vines;
        const segs0 = treeAt(skel, { ...tOpt, age: FT.age[0] });
        const meanS = (FT.scale[0] + FT.scale[1]) / 2;
        const gy = FT.sink / meanS + FV5.radius * 0.75;
        for (let k = 0; k < FV5.variants; k++) {
          const nk = Math.ceil((NF - k) / FV5.variants);
          if (nk <= 0) continue;
          const vg = vineGeometry(THREE, segs0, skel, FV5, PREV.vine, TC, gy, mulberry32(FT.seed + 10 + k), { lag: IN.vines.lag });
          const la = new Float32Array(nk);
          for (let j = 0; j < nk; j++) la[j] = lagA[j * FV5.variants + k];
          vg.setAttribute('aLag', new THREE.InstancedBufferAttribute(la, 1));
          const im = new THREE.InstancedMesh(vg, vineMat, nk);
          im.name = `m06_intro_field_vines_${k}`;
          for (let j = 0; j < nk; j++) im.setMatrixAt(j, fMats[j * FV5.variants + k]);
          im.receiveShadow = true;
          im.raycast = () => {};
          im.computeBoundingSphere();
          fVineMeshes.push(im);
          scene.add(im);
        }
      }
      const fBark = new THREE.InstancedMesh(barkGeo, barkM, NF);
      const fLeaf = new THREE.InstancedMesh(leafGeo, leafM, NF);
      const col = new THREE.Color();
      fMats.forEach((mm, i) => {
        fBark.setMatrixAt(i, mm);
        fLeaf.setMatrixAt(i, mm);
        fBark.setColorAt(i, col.setScalar(1 + (frand() - 0.5) * 2 * FT.barkJitter));
        fLeaf.setColorAt(i, col.setScalar(1).offsetHSL((frand() - 0.5) * 0.02, 0, (frand() - 0.5) * 2 * FT.leafJitter));
      });
      for (const [im, name, kind] of [[fBark, 'm06_field_trees', 'bark'], [fLeaf, 'm06_field_clumps', 'clump']]) {
        im.name = name;
        im.castShadow = true;
        im.receiveShadow = true;
        im.frustumCulled = false;            // 셰이더가 키우므로 경계 구가 틀림 — 밭 하나라 그냥 그림
        im.raycast = () => {};
        im.customDepthMaterial = fieldGrowDepth(THREE, FU, kind, 'm06_field');
        fieldExtra.push(im.customDepthMaterial);
        im.instanceMatrix.needsUpdate = true;
        im.instanceColor.needsUpdate = true;
        scene.add(im);
      }
    }
  }

  // ---------- 빛 점 · 불티 ----------
  const AP = attractorPoints(THREE, NA, A);
  AP.uniforms.uScale.value = ctx.renderer.getSize(new THREE.Vector2()).y / (2 * Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2)));
  for (let a = 0; a < NA; a++) { AP.pos[a * 3] = atx[a]; AP.pos[a * 3 + 1] = aty[a]; AP.pos[a * 3 + 2] = atz[a]; AP.seed[a] = rand(); }
  AP.geo.attributes.position.needsUpdate = true;
  AP.geo.attributes.aSeed.needsUpdate = true;
  scene.add(AP.pts);
  function writeAttractors() {
    for (let a = 0; a < NA; a++) AP.alive[a] = aAlive[a];
    AP.geo.attributes.aAlive.needsUpdate = true;
    aDirty = false;
  }
  const glowTex = glowTexture(THREE);
  const sparks = createGlowPoints(THREE, { capacity: SP.count, color: SP.color, size: SP.size, opacity: 0.5, map: glowTex });
  sparks.points.name = 'm06_sparks';
  scene.add(sparks.points);
  const spV = new Float32Array(SP.count * 3), spLife = new Float32Array(SP.count);
  let spHead = 0;
  function emitSpark(i) {
    const k = spHead; spHead = (spHead + 1) % SP.count;
    sparks.pos[k * 3] = px[i]; sparks.pos[k * 3 + 1] = py[i]; sparks.pos[k * 3 + 2] = pz[i];
    const a = rand() * 6.283, u = rnd(-0.2, 1);
    const s = SP.speed * rnd(0.4, 1);
    spV[k * 3] = Math.cos(a) * Math.sqrt(1 - u * u) * s; spV[k * 3 + 1] = u * s; spV[k * 3 + 2] = Math.sin(a) * Math.sqrt(1 - u * u) * s;
    spLife[k] = SP.life * rnd(0.6, 1);
  }
  let sparksLive = 0;
  function stepSparks(dt) {
    if (!sparksLive) return;
    let live = 0;
    const dk = Math.exp(-SP.drag * dt);
    for (let k = 0; k < SP.count; k++) {
      if (spLife[k] <= 0) { sparks.alpha[k] = 0; continue; }
      spLife[k] -= dt;
      spV[k * 3] *= dk; spV[k * 3 + 1] = spV[k * 3 + 1] * dk + SP.lift * dt; spV[k * 3 + 2] *= dk;
      sparks.pos[k * 3] += spV[k * 3] * dt; sparks.pos[k * 3 + 1] += spV[k * 3 + 1] * dt; sparks.pos[k * 3 + 2] += spV[k * 3 + 2] * dt;
      sparks.alpha[k] = clamp01(spLife[k] / SP.life) ** 0.7;
      live++;
    }
    sparks.setCount(SP.count);
    sparks.commit();
    sparksLive = live;
  }

  // ---------- 하늘: 열기(하얗게) · 짧은 밤 ----------
  function applySky(heatK, nightK) {
    let w = 0, dawn = 0;
    if (nightK >= 0) {
      const fall = ease(clamp01(nightK / 0.22));
      dawn = ease(clamp01((nightK - 0.45) / 0.3));
      const back = ease(clamp01((nightK - 0.78) / 0.22));
      w = fall * (1 - back);
    }
    const hw = S.heatSky.weight * heatK;
    const set = (u, dc, nc, dwc) => { u.value.copy(dc).lerp(white, hw).lerp(_col.copy(nc).lerp(dwc, dawn), w); };
    set(DU.uTop, day.top, nTop, dTop);
    set(DU.uMid, day.mid, nMid, dMid);
    set(DU.uHor, day.hor, nHor, dHor);
    DU.uBelow.value.copy(DU.uHor.value);
    scene.fog.color.copy(DU.uHor.value);
    scene.background.copy(DU.uHor.value);
    const nk = (v) => lerp(1, v, w * (1 - dawn * 0.5));
    lights.key.intensity = day.key * (1 + S.heatSky.key * heatK) * nk(NT.key);
    lights.hemi.intensity = day.hemi * nk(NT.hemi);
    lights.rim.intensity = day.rim * nk(NT.rim);
    if (rocks) rocks.material.color.copy(rockDay).lerp(_col.copy(DU.uHor.value).multiplyScalar(0.8), w);
    AP.uniforms.uK.value = lerp(A.day, A.day * A.nightK, w);
    AP.uniforms.uColor.value.set(A.color).lerp(_col.set(A.night), w);
  }

  // ---------- 물러나는 카메라 ----------
  const tanH = Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
  let viewTop = C.target[1] + Math.hypot(C.position[1] - C.target[1], C.position[2] - C.target[2]) * tanH;
  let viewing = false, viewTok = 0, alive = true, holding = false;
  let topY = 0;
  for (let i = 0; i < n; i++) topY = Math.max(topY, py[i]);
  function retreat(H, dur, ahead = R.ahead) {
    const Ht = H * ahead;
    const vis = Ht / R.fill;
    const d = vis / (2 * tanH);
    const ty = baseY + Ht * R.look;
    viewTop = ty + vis / 2;
    const tok = ++viewTok;
    viewing = true;
    ctx.view({ target: [d * R.sideK, ty, 0], distance: d, height: d * R.height, dur }).then(() => {
      if (!alive || tok !== viewTok) return;
      viewing = false;
      ctx.orbit(!holding);            // 이동 끝: 누르는 중이면 궤도 끔 유지
    });
  }

  // ---------- 상태·안내 ----------
  let heat = 0, night = 0, itAcc = 0, hintT = 0, stamped = false, started = false;
  const hintN = () => `커밋 ${commits} / ${NA}`;
  function hint() {
    if (!started) return;
    if (stamped) ctx.ui.setHint(`나무가 하늘까지 자랐습니다. (${hintN()})`);
    else if (night > 0) ctx.ui.setHint(`1.5시간 자고 일어나는 중… (${hintN()})`);
    else ctx.ui.setHint(`${holding ? '자라는 중' : '나무를 누르고 있어 보세요'} · 열기 ${Math.round(heat * 100)}% (${hintN()})`);
  }
  function release() {
    if (!holding) return;
    holding = false;
    if (!viewing) ctx.orbit(true);
    hint();
  }
  function startNight() {
    release();
    night = S.nightDur;
    hint();
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function hitsTree(ray) {
    const H = topY - baseY;
    if (ray.distanceSqToSegment(_a.set(0, baseY, 0), _b.set(0, baseY + H * 0.45, 0)) < S.pick.trunk ** 2) return true;
    if (ray.distanceSqToPoint(_a.set(0, baseY + H * 0.62, 0)) < (H * S.pick.crownK) ** 2) return true;
    return SC.lobes.some((L) => ray.distanceSqToPoint(_a.set(L.c[0], baseY + L.c[1], L.c[2])) < (Math.max(...L.r) * 0.9) ** 2);
  }

  // ---------- 이전 달 → 이 달 (피드백 2라운드, 사용자 2026-12-10 ★): 5월 끝 → 6월 ----------
  // 착지 = 5월 끝 모습: 같은 나무의 5월 나이·배율·기울기·굵기(stages[5].tree · 4월 oneTree 파이프) · 마른 껍질 · 누런 잎 ·
  //   덩굴 대역(주인공 + 밭 그루마다, 꽃 없음 — 5월에 급한 덩굴을 끊어 낸 뒤) · 5월 균열 · 작물 없음 · 5월 땅색(공용 intro) · 빛 점 없음.
  // k 0 → 1: 덩굴이 끝부터 시들며 걷힘 → 나무 폭발 성장(CPU treeAt, 굵기 식도 6월 파이프로) · 잎·껍질 초록 · 균열 걷힘 · 작물이 돋음 ·
  //   빛 점이 나타남. 끝 = 6월 그래프로 그린 정지 모습 그대로 (대역 숨김). 하늘은 공용 intro (applySky는 열기·밤에만)
  const intro = st.intro;
  const h0 = land.heightAt(0, 0);
  const cracks = landCracks(THREE, land, ctx.config.land.months[5].cracks, { amount: 1 });
  const tuftCrops = tuftIntro(THREE, scene, 0, { grow: true });
  const tuftRing = tuftIntro(THREE, scene, 1, { from: IN.ring.from });
  const P5 = PREV.tree, V5 = PREV.vine;
  const mainVines = (() => {
    const segs5 = treeAt(skel, { ...OT, age: P5.age, scale: P5.scale, lean: P5.lean, leanAz: P5.leanAz });
    const base5 = h0 - P5.sink;
    for (const sg of segs5) { sg.a[1] += base5; sg.b[1] += base5; }
    const lift = V5.radius * V5.lift;
    const g = vineGeometry(THREE, segs5, skel, { ...IN.vines.main, radius: V5.radius }, V5, TC, h0 + lift, mulberry32(6066), {
      s0: P5.sink + lift, heightAt: (x, z) => land.heightAt(x, z) + lift, lag: IN.vines.lag,
    });
    g.setAttribute('aLag', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
    const im = new THREE.InstancedMesh(g, vineMat, 1);
    im.name = 'm06_intro_vines';
    im.setMatrixAt(0, new THREE.Matrix4());
    im.receiveShadow = true;                             // 그림자는 안 드리움 (깊이 재질은 걷힘을 모름)
    im.raycast = () => {};
    im.computeBoundingSphere();
    scene.add(im);
    return im;
  })();
  const visAt = (i, age) => clamp01((age - skel.segs[i].born) / skel.segs[i].dur);
  const cAnchor = baseSpots.map((sp, k) => {
    const t = segParam(sp.seg, sp.pos), i = sp.seg.i, c = bc[k];
    const P = [0, 1, 2].map((j) => sp.seg.a[j] + (sp.seg.b[j] - sp.seg.a[j]) * t);
    return { i, u: t * visAt(i, TR.age), off: [c.x - P[0], c.y - P[1], c.z - P[2]] };
  });
  const cur = [], byI = new Int32Array(skel.segs.length);
  const barkDry = new THREE.Color(TC.bark.dry), barkFresh = new THREE.Color(TC.bark.fresh);
  let introApplied = -1;
  const finalColors = clumps.instanceColor.array.slice(0, NBC * 3);
  function applyIntro(k) {
    if (k >= 1) {
      drawBranches(0);
      drawClumps(0);
      clumps.instanceColor.array.set(finalColors);
      clumps.instanceColor.needsUpdate = true;
      barkMat.color.copy(barkFresh);
      fBarkMat?.color.copy(barkFresh);
      FU.uFTintK.value = 0;
      vineMat.userData.U.uVineK.value = 1;
      mainVines.visible = false;
      fVineMeshes.forEach((m) => { m.visible = false; });
      cracks.set(0);
      tuftCrops?.set(1);
      tuftRing?.set(1);
      AP.uniforms.uFade.value = 1;
      return;
    }
    // 주인공: 5월 나이·배율·기울기·굵기(4월 oneTree 파이프) → 6월 (굵기 식 = 6월 pipe, 끝 = 6월 그래프 그리기와 같게)
    const e = ease(ramp(k, IN.tree.k));
    const age = lerp(P5.age, TR.age, e), sc = lerp(P5.scale, TR.scale, e), rs = sc / TR.scale;
    treeAt(skel, {
      age, scale: sc, lean: lerp(P5.lean, TR.lean, e), leanAz: lerp(P5.leanAz, TR.leanAz, e),
      tipR: lerp(OT.tipR, PP.tipR, e), exp: lerp(OT.exp, PP.exp, e), maxR: lerp(OT.maxR, PP.maxR, e),
      flare: lerp(OT.flare, PP.flare, e), flareH: lerp(OT.flareH, PP.flareH, e), out: cur,
    });
    const baseNow = h0 - lerp(P5.sink, TR.sink, e);
    byI.fill(-1);
    cur.forEach((sg, j) => {
      sg.a[1] += baseNow; sg.b[1] += baseNow; byI[sg.i] = j;
      const f = visAt(sg.i, age);
      if (f < 1) sg.r /= lerp(1, 0.4 + 0.6 * f, e);        // 나이 4.0에서 걸친 마디: 그래프처럼 끝까지 굵게
      const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], dz = sg.b[2] - sg.a[2], L = Math.hypot(dx, dy, dz) || 1;
      const ext = sg.r * 0.5 * e / L;                       // 그래프처럼 끝을 반지름 절반 늘림 (꺾인 곳 틈)
      sg.b[0] += dx * ext; sg.b[1] += dy * ext; sg.b[2] += dz * ext;
      branches.writeAt(j, sg);
    });
    branches.commit(cur.length);
    for (let c = 0; c < NBC; c++) {                         // 잎 뭉치: 드러난 가장 깊은 조상 마디의 끝을 따라
      const A = cAnchor[c], b = bc[c];
      let i = A.i;
      while (i >= 0 && byI[i] < 0) i = skel.segs[i].parent;
      if (i < 0) { clumps.setMatrixAt(c, _m.makeScale(0, 0, 0)); continue; }
      const sg = cur[byI[i]];
      let f = 1;
      if (i === A.i) { const vn = visAt(i, age); f = Math.min(A.u, vn) / Math.max(vn, 1e-6); }
      writeClump(c, sg.a[0] + (sg.b[0] - sg.a[0]) * f + A.off[0] * rs, sg.a[1] + (sg.b[1] - sg.a[1]) * f + A.off[1] * rs,
        sg.a[2] + (sg.b[2] - sg.a[2]) * f + A.off[2] * rs, b.ry, b.rx, b.sz * rs);
    }
    clumps.count = NBC;
    clumps.instanceMatrix.needsUpdate = true;
    const kl = ease(ramp(k, IN.leaves.k)), ca = clumps.instanceColor.array;
    for (let c = 0; c < NBC * 3; c += 3) {
      ca[c] = lerp(fromLeaf.r, finalColors[c], kl); ca[c + 1] = lerp(fromLeaf.g, finalColors[c + 1], kl); ca[c + 2] = lerp(fromLeaf.b, finalColors[c + 2], kl);
    }
    clumps.instanceColor.needsUpdate = true;
    barkMat.color.copy(barkDry).lerp(barkFresh, kl);
    fBarkMat?.color.copy(barkDry).lerp(barkFresh, kl);
    FU.uFTintK.value = 1 - kl;
    // 덩굴 대역: 끝부터 시들며 걷힘
    const VU = vineMat.userData.U;
    VU.uVineK.value = ramp(k, IN.vines.k);
    VU.uVineWither.value = ease(ramp(k, IN.vines.wither)) * IN.vines.witherMax;
    const vis = VU.uVineK.value < 1;
    mainVines.visible = vis;
    fVineMeshes.forEach((m) => { m.visible = vis; });
    cracks.set(1 - ease(ramp(k, IN.cracks)));
    tuftCrops?.set(ease(ramp(k, IN.crops)));
    tuftRing?.set(ease(ramp(k, IN.ring.k)));
    AP.uniforms.uFade.value = ease(ramp(k, IN.attractors));
  }

  writeAttractors();
  applyIntro(0);

  return {
    scene,
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    intro,
    update(dt, t) {
      const end = ctx.perf.time('m06');
      intro.update(dt);
      if (intro.k !== introApplied) { applyIntro(intro.k); introApplied = intro.k; }
      let rate = 0, nightK = -1, skyDirty = false;
      if (night > 0) {
        night -= dt;
        nightK = clamp01(1 - night / S.nightDur);
        droop = Math.sin(Math.PI * Math.min(1, nightK * 1.15));
        heat = Math.max(0, heat - dt / (S.nightDur * 0.5));
        skyDirty = true;
        if (night <= 0) { night = 0; droop = 0; nightK = -1; hint(); }
      } else if (holding && !done) {
        rate = SC.rate;
        heat = Math.min(1, heat + dt / S.heatTime);
        skyDirty = true;
        if (heat >= 1) startNight();
      } else if (heat > 0) {
        heat = Math.max(0, heat - dt / S.coolTime);
        skyDirty = true;
      }
      if (skyDirty) applySky(heat, nightK);

      let grew = false;
      if (rate > 0) {
        clock += dt;
        itAcc += rate * dt;
        while (itAcc >= 1 && !done) {
          itAcc -= 1;
          if (iterate()) {
            grew = true;
            for (const i of newNodes) if (rand() < SP.perNode) emitSpark(i);
            sparksLive = 1;
          }
        }
      } else if (growFrom < n && grownK(n - 1) < 1) clock += dt;     // 놓은 뒤에도 막 돋던 마디는 끝까지
      if (grew) {
        rebuildClumpList();
        for (let i = growFrom; i < n; i++) topY = Math.max(topY, py[i]);
        drawBranches(0);
        drawClumps(0);
      } else if (growFrom < n) {
        drawBranches(growFrom);
        drawClumps(droop > 0 ? 0 : clumpGrowFrom);
        if (grownK(n - 1) >= 1) { growFrom = n; clumpGrowFrom = clumpNodes.length; }
      } else if (night > 0) drawClumps(0);
      if (aDirty) writeAttractors();
      AP.uniforms.uTime.value = t;
      stepSparks(dt);

      // 커밋 ≈ goal → 도장 + 마지막 넓은 구도 / 나무가 보이는 위쪽을 채우면 물러남
      if (!stamped && commits >= S.goal && alive) {
        stamped = true;
        hint();
        ctx.ui.stamp();
        retreat(topY - baseY, R.finalDur, R.finalAhead);     // 마지막: 다 자란 나무 전체 (밭을 넘어 하늘로)
      } else if (!viewing && topY > viewTop - (viewTop - baseY) * (1 - R.fill)) {
        retreat(topY - baseY, R.dur);
      }
      hintT += dt;
      if (hintT >= S.hintEvery && (holding || heat > 0) && night <= 0) { hintT = 0; hint(); }
      // 밭 작은 나무: 커밋 진행을 부드럽게 따라 자람 + 밤 처짐 (uniform만)
      fieldGrow += (clamp01(commits / S.goal) - fieldGrow) * (1 - Math.exp(-FT.follow * dt));
      FU.uFGrow.value = fieldGrow;
      FU.uFDroop.value = droop;
      end();
    },
    onEnter() { intro.start(); },
    onExit() {
      alive = false;            // 이탈: 도장·시점 약속 무시 (궤도·시점은 main이 되돌림)
      ++viewTok;
      holding = false;
    },
    onPointer(ev) {
      if (!alive) return;
      if (!intro.done) {        // 변화 중 누르기 (★): 바로 이 달 모습만 — 성장으로 세지 않음
        if (ev.type === 'down' && ev.button === 0) intro.skip();
        return;
      }
      if (ev.type === 'down' && ev.button === 0 && night <= 0 && hitsTree(ev.ray)) {
        holding = true;
        started = true;
        ctx.orbit(false);         // 누르는 동안 드래그가 카메라를 돌리지 않게
        hint();
      } else if (ev.type === 'up' || (ev.type === 'move' && holding && ev.native && ev.native.buttons === 0)) {
        release();
      }
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => {
      st.post.resize(w, h);
      AP.uniforms.uScale.value = h / (2 * tanH);
    },
    dispose() {
      alive = false;
      glowTex.dispose();
      fieldExtra.forEach((m) => m.dispose());
      st.dispose();
    },
  };
}
