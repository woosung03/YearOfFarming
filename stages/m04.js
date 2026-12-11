// 4월 공허함 — 돌보지 못한 어린 나무 + 등불 둘 (배치 6 wt-a). SoT = design-works/m04.md §C안 무대 · §배치 6 구현
// 흐린 회색 묵은 밭(4월 땅 — 잡초) 한가운데 기운 어린 나무 = 1학기 한 그루 골격(_tree.js treeSkeleton)의 나이 2.45.
// 잎 = 마른 잎 뭉치(덩어리 — 종이 조각 금지), 발치에 꺼져 가는 등불 둘(팀원과 나).
// 주인공 = 어린 나무 + 등불 둘, 알고리즘 = Random Walk(#44) 하나:
//   벌레가 잎 마스크(뭉치 하나 = 아틀라스 칸 하나) 위를 무작위로 걸으며 파먹음 — 어둠에서 빠르고 등불 빛 안에서 느려짐(관람자가 비추는
//   등불 밝기가 걸음 속도를 바꿈) · 밑동 둘레 갈라진 땅도 Random Walk 균열(조각 타일 아님).
// 인터랙션: 등불에 마우스를 올린 동안만 그 빛 반경 안에서 벌레 길(구멍·갉힌 가장자리·벌레)과 갈라진 땅이 드러남(셰이더 uniform 공통),
//   떼면 천천히 어두워짐. 시간이 갈수록 등불은 피곤해져 약해짐. 두 등불을 다 켜 보면 도장.
// 빛 = 등불 점광원 2개(그림자 없음) + 유리 emissive + 가산 빛. 밖은 채도만 빼고 조금 어둡게(검은 실루엣 금지).
// 착지 (피드백 2라운드, 사용자 2026-12-10 ★): 3월 끝 모습(이랑에 새싹 · 봄 초록 땅)에서 시작 → onEnter 뒤 intro.dur 초에 4월 모습 →
//   그다음 지금 인터랙션 그대로. 변화 중 등불에 올리거나 누르면 바로 이 달 모습(skip).
//   (피드백 3라운드 ★ "공허함 = 희망차게 자라던 것이 조용히 비어 가는 것") 단계: 새싹이 가라앉고 곧은 초록 어린 나무가 자람 → 머무름 →
//   잎이 차례로 마르고 나무가 기울고 마른 뭉치가 떨어짐 · 땅·하늘이 회색 · 채도가 빠짐 → 등불이 땅에서 올라오며 켜짐.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m04.js (ctx.config.stages[4])
import { buildStage } from './_stage.js';
import {
  barkMaterial, createBranches, treeSkeleton, treeAt, tipSpots, leafClumpGeometry, clumpLeafPoint, patchClumpNormal,
  fieldSpots, fieldMatrices, mergeClumps, loadSeed, bakeSprout, fieldGrowBranches, fieldGrowUniforms, fieldGrowDepth,
  patchFieldGrow, clumpTrackChain, segParam, fieldLag,
} from './_tree.js';
import { ramp, tuftIntro, envIntro } from './_intro1.js';
import { mulberry32 } from '../src/algo/noise.js';
import { glowTexture } from './_fx.js';

export const month = 4;
export const assets = ['models/m04_lantern.glb', 'models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (k) => k * k * (3 - 2 * k);

// ---------- 드러남 (잎·가지·벌레·땅 공통 uniform) ----------
const REVEAL_PARS = /* glsl */`
  varying vec3 vRvPos;
  uniform vec3 uLan0, uLan1; uniform vec2 uLanR, uLanK;
  uniform float uDesat, uDim, uGain, uHoleK; uniform vec3 uWarm;
  float revealK(vec3 p) {
    float a = uLanK.x * (1.0 - smoothstep(uLanR.x * 0.35, uLanR.x, distance(p, uLan0)));
    float b = uLanK.y * (1.0 - smoothstep(uLanR.y * 0.35, uLanR.y, distance(p, uLan1)));
    return clamp(max(a, b), 0.0, 1.0);
  }`;
const REVEAL_VERT = /* glsl */`
  { vec4 rp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    rp = instanceMatrix * rp;
  #endif
    vRvPos = (modelMatrix * rp).xyz; }`;

/**
 * 재질에 드러남을 덧붙임. kind = 'bark' | 'leaf'(마스크 구멍·갉힌 가장자리) | 'bug' | 'crack'(균열 원판 — 빛 안에서만 보임)
 * 이미 있던 onBeforeCompile(잎 뭉치 법선 패치)은 먼저 부름. grow = 밭 작은 나무 자람 uniform (피드백 2라운드 — _tree.js patchFieldGrow)
 */
function revealify(mat, U, kind, grow = null) {
  mat.onBeforeCompile = (sh) => {
    if (kind === 'leaf') patchClumpNormal(sh);
    Object.assign(sh.uniforms, U);
    const leaf = kind === 'leaf', crack = kind === 'crack';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRvPos;
        ${leaf ? 'attribute vec2 aTile; varying vec2 vTile; varying vec2 vLeafUv;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${REVEAL_VERT}
        ${leaf ? 'vTile = aTile; vLeafUv = uv;' : ''}`);
    let body;
    if (crack) {
      body = /* glsl */`
        float rvK = revealK(vRvPos);
        vec2 cq = vRvPos.xz - uCrackC;
        float ck = texture2D(uCrack, cq / (2.0 * uCrackR) + 0.5).r;
        float edge = 1.0 - smoothstep(0.65, 1.0, length(cq) / uCrackR);
        diffuseColor.rgb = mix(uDry, uCrackCol, ck);
        diffuseColor.a = rvK * edge * mix(uDryA, 1.0, ck);`;
    } else {
      body = /* glsl */`
        float rvK = revealK(vRvPos);
        ${leaf ? `float mk = texture2D(uMask, vTile + vLeafUv * uTileSize).r;
        if (mk < 0.5 && rvK > uHoleK) discard;
        diffuseColor.rgb *= mix(1.0, mix(0.42, 1.0, smoothstep(0.5, 0.95, mk)), rvK);` : ''}
        { vec3 base = diffuseColor.rgb; float lum = dot(base, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(mix(base, vec3(lum), uDesat) * uDim, base, rvK); }`;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${REVEAL_PARS}
        ${leaf ? 'varying vec2 vTile; varying vec2 vLeafUv; uniform sampler2D uMask; uniform vec2 uTileSize;' : ''}
        ${crack ? 'uniform sampler2D uCrack; uniform vec2 uCrackC; uniform float uCrackR, uDryA; uniform vec3 uDry, uCrackCol;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${crack ? '' : 'totalEmissiveRadiance += uWarm * uGain * rvK * (diffuseColor.rgb + 0.05);'}`);
    if (grow) patchFieldGrow(sh, grow, leaf ? 'clump' : 'bark');   // 마지막에 → begin_vertex·color_fragment 바로 뒤 (드러남보다 먼저)
  };
  mat.customProgramCacheKey = () => `m04_${kind}${grow ? '_grow' : ''}`;
  return mat;
}

/** 잎 한 장 윤곽 반폭 (v 0..1) — _tree.js LEAF_UV 윤곽과 같은 꺾은선 */
function leafHalfW(v) {
  if (v < 0.28) return 0.38 * v / 0.28;
  if (v < 0.62) return 0.38 + 0.07 * (v - 0.28) / 0.34;
  return 0.45 * (1 - v) / 0.38;
}
const inLeaf = (u, v) => v > 0.03 && v < 0.97 && Math.abs(u - 0.5) < leafHalfW(v) * 0.94;

/** Random Walk 균열 (res² R8): 밑동 둘레에서 바깥으로 꺾이며 걷는 균열 + 갈래, 다른 균열에 닿으면 멈춤 */
function crackMap(K, rand) {
  const N = K.res;
  const data = new Uint8Array(N * N);
  const c = N / 2;
  const stamp = (x, y, w) => {
    const r = Math.ceil(w + 1);
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const px = Math.round(x) + i, py = Math.round(y) + j;
        if (px < 0 || py < 0 || px >= N || py >= N) continue;
        const d = Math.hypot(px - x, py - y);
        const v = Math.round(255 * clamp01(w + 0.5 - d));
        const k = py * N + px;
        if (v > data[k]) data[k] = v;
      }
    }
  };
  const walkers = [];
  for (let s = 0; s < K.seeds; s++) {
    const a = rand() * Math.PI * 2;
    const r0 = (0.02 + rand() * K.startR) * N / 2;
    walkers.push({ x: c + Math.cos(a) * r0, y: c + Math.sin(a) * r0, a: a + (rand() - 0.5) * 0.6, len: lerp(K.len[0], K.len[1], rand()), w: K.width[0] });
  }
  let guard = 0;
  while (walkers.length && guard++ < 4000) {
    const wk = walkers.pop();
    for (let s = 0; s < wk.len; s++) {
      wk.a += (rand() - 0.5) * K.turn;
      // 바깥으로 조금 끌림 (밑동에서 퍼지는 균열)
      const out = Math.atan2(wk.y - c, wk.x - c);
      let da = out - wk.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      wk.a += da * 0.04;
      wk.x += Math.cos(wk.a); wk.y += Math.sin(wk.a);
      if (Math.hypot(wk.x - c, wk.y - c) > N / 2 - 3) break;
      const w = lerp(wk.w, K.width[1], s / wk.len);
      // 앞이 이미 균열이면 (조금 걸은 뒤) 붙고 멈춤 → 그물
      const ax = Math.round(wk.x + Math.cos(wk.a) * (w + 2)), ay = Math.round(wk.y + Math.sin(wk.a) * (w + 2));
      const hit = s > 8 && ax >= 0 && ay >= 0 && ax < N && ay < N && data[ay * N + ax] > 200;
      stamp(wk.x, wk.y, w);
      if (hit && rand() < 1 - K.stopNear * 0.2) break;
      if (rand() < K.branch && walkers.length < 400) {
        walkers.push({ x: wk.x, y: wk.y, a: wk.a + (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.6), len: (wk.len - s) * (0.4 + rand() * 0.4), w: w * 0.8 });
      }
    }
  }
  return data;
}

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const TC = ctx.config.tree;
  const OT = S.oneTree, TR = S.tree, CL = S.clumps, B = S.bugs, K = S.cracks, L = S.lanterns, RV = S.reveal, FT = S.fieldTrees, IN = S.intro;
  const rand = mulberry32(404);
  const frand = mulberry32(FT.seed);                        // 밭 작은 나무 (주인공 rand 순서를 바꾸지 않게 따로)

  // ---------- 땅 (4월: 울퉁불퉁 묵은 밭 + 잡초) — 나무·등불 둘레 잡초만 비움 ----------
  const clear = [{ x: 0, z: 0, r: S.clear.r }];
  for (const [x, z] of L.pos) clear.push({ x, z, r: 0.9 });
  // (피드백 3라운드) 먼 나무 수관·빛도 3월 → 4월 (공용 opt-in) — 섞는 시점은 무대가 envIntro로 '비어 감' 단계에 맞춤
  const st = buildStage(ctx, { land: { ...S.land, clear }, light: { light: S.light }, intro: { dur: IN.dur, crowns: true, lights: true } });
  const { scene, land } = st;
  const glowTex = glowTexture(THREE);
  const C = S.camera;

  // 밭 작은 나무 자리 (피드백 1라운드): 이랑 꼭대기 · 주인공 둘레·카메라 앞 부채꼴 비움
  const fSpots = fieldSpots(land, {
    count: FT.count, seed: FT.seed, rMin: FT.rMin, rMax: FT.rMax, minDist: FT.minDist, maskMin: FT.maskMin,
    view: { ...FT.view, from: [C.position[0], C.position[2]], to: [C.target[0], C.target[2]] },
  });
  const fParts = [];                                        // (피드백 3라운드) 그루마다 방위·기울기 따로 — 곧게 자라다 '비어 감'에 기움
  const fMats = fieldMatrices(THREE, fSpots, { scale: FT.scale, tilt: FT.tilt, sink: FT.sink, seed: FT.seed + 1, parts: fParts });
  const fFallen = [];                                       // 작은 나무 발치에 떨어진 뭉치 [x, z, 그루 번호]
  fSpots.forEach((sp, ti) => {
    const nf = FT.fallen[0] + Math.floor(frand() * (FT.fallen[1] - FT.fallen[0] + 1));
    for (let k = 0; k < nf; k++) {
      const a = frand() * Math.PI * 2, r = lerp(FT.fallenR[0], FT.fallenR[1], frand());
      fFallen.push([sp.x + Math.cos(a) * r, sp.z + Math.sin(a) * r, ti]);
    }
  });

  // ---------- 드러남 uniform ----------
  const U = {
    uLan0: { value: new THREE.Vector3() }, uLan1: { value: new THREE.Vector3() },
    uLanR: { value: new THREE.Vector2(1, 1) }, uLanK: { value: new THREE.Vector2(0, 0) },
    uDesat: { value: RV.desat }, uDim: { value: RV.dim }, uGain: { value: RV.gain }, uHoleK: { value: RV.holeK },
    uWarm: { value: new THREE.Color(RV.warm) },
  };

  // ---------- 나무 (한 그루 골격의 나이 2.45 — 기운 어린 나무) ----------
  const baseY = land.heightAt(0, 0) - TR.sink;
  const skel = treeSkeleton(OT);
  const segs = treeAt(skel, { ...OT, age: TR.age, scale: TR.scale, lean: TR.lean, leanAz: TR.leanAz });
  for (const s of segs) { s.a[1] += baseY; s.b[1] += baseY; }
  const barkMat = revealify(barkMaterial(THREE, TC, 'dry'), U, 'bark');
  const branches = createBranches(THREE, TC, { capacity: segs.length, material: barkMat });
  branches.set(segs);
  branches.mesh.name = 'm04_tree';
  branches.mesh.raycast = () => {};
  scene.add(branches.mesh);

  // ---------- 마른 잎 뭉치 (덩어리 잎) ----------
  const spots = tipSpots(segs, { rand, minDepth: 1, along: CL.along });
  for (let k = 0; k < CL.extra && spots.length; k++) {            // 끝 둘레 덧뭉치 (수관이 너무 성기지 않게)
    const sp = spots[Math.floor(rand() * spots.length)];
    spots.push({ pos: [sp.pos[0] + (rand() - 0.5) * 0.7, sp.pos[1] + (rand() - 0.6) * 0.5, sp.pos[2] + (rand() - 0.5) * 0.7], dir: sp.dir, seg: sp.seg, base: sp.base ?? sp.pos });
  }
  const NH = spots.length, NA = NH + CL.fallen, NC = NA + fFallen.length;   // NA = 아틀라스 칸을 가진 뭉치 · 그 뒤 = 작은 나무 발치 (칸은 빌려 씀)
  const clumpGeo = leafClumpGeometry(THREE, { leaves: CL.leaves, cols: CL.cols, rows: CL.rows, fold: CL.fold, seed: 41 });
  const frames = clumpGeo.userData.leaves;
  const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry), dead = new THREE.Color(TC.leaf.dead);
  const tintColor = (t, out) => (t <= 0.5 ? out.copy(fresh).lerp(dry, t * 2) : out.copy(dry).lerp(dead, (t - 0.5) * 2));

  // 벌레 마스크 아틀라스: 뭉치 하나 = TILE² 칸, 그 안에 잎 cols × rows 칸
  // 칸 크기는 정수 px (잎 칸 cellW × cellH, 뭉치 칸 TW × TH) — 셰이더 uv는 뭉치 칸 0..1을 cols × rows로 나눈 비율이라 정확히 맞음
  const cellW = Math.round(B.tile / CL.cols), cellH = Math.round(B.tile / CL.rows);
  const TW = cellW * CL.cols, TH = cellH * CL.rows;
  const AC = B.atlasCols, AR = Math.ceil(NA / AC);
  const MW = TW * AC, MH = TH * AR;
  const mask = new Uint8Array(MW * MH);
  const maskTex = new THREE.DataTexture(mask, MW, MH, THREE.RedFormat, THREE.UnsignedByteType);
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.minFilter = THREE.LinearFilter;
  const cellOrigin = (c, j) => [(c % AC) * TW + (j % CL.cols) * cellW, Math.floor(c / AC) * TH + (Math.floor(j / CL.cols) % CL.rows) * cellH];
  function carve(c, j, x, y, r) {        // 칸 안 (x, y) px에 반지름 r 구멍
    const [ox, oy] = cellOrigin(c, j);
    let hit = false;
    for (let py = Math.max(0, Math.floor(y - r)); py <= Math.min(cellH - 1, Math.ceil(y + r)); py++) {
      for (let px = Math.max(0, Math.floor(x - r)); px <= Math.min(cellW - 1, Math.ceil(x + r)); px++) {
        if ((px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 > r * r) continue;
        const k = (oy + py) * MW + ox + px;
        if (mask[k]) { mask[k] = 0; hit = true; }
      }
    }
    return hit;
  }
  const tints = new Float32Array(NC);
  const step = { x: 0, y: 0, a: 0 };
  /** 한 걸음 (무작위 보행): 확률 turnP로 새 방향, 잎 밖이면 false */
  function walk(p, dist, turnP) {
    if (rand() < turnP) p.a = rand() * Math.PI * 2;
    const nx = p.x + Math.cos(p.a) * dist, ny = p.y + Math.sin(p.a) * dist;
    if (!inLeaf(nx / cellW, ny / cellH)) return false;
    p.x = nx; p.y = ny;
    return true;
  }
  for (let c = 0; c < NA; c++) {
    const fallen = c >= NH;
    tints[c] = !fallen && rand() < CL.green ? 0.08 + rand() * 0.2 : lerp(CL.tint[0], CL.tint[1], rand());
    if (fallen) tints[c] = Math.max(tints[c], 0.75);
    for (let j = 0; j < CL.leaves; j++) {
      const [ox, oy] = cellOrigin(c, j);
      for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) {
        mask[(oy + y) * MW + ox + x] = inLeaf((x + 0.5) / cellW, (y + 0.5) / cellH) ? 255 : 0;
      }
      // 처음부터 남아 있는 벌레 길 (죽은 잎일수록 많음) — 같은 Random Walk
      const trails = Math.round(lerp(B.preTrails[0], B.preTrails[1], tints[c] * rand()));
      for (let k = 0; k < trails; k++) {
        step.x = cellW * (0.3 + rand() * 0.4); step.y = cellH * (0.2 + rand() * 0.6); step.a = rand() * Math.PI * 2;
        const n = Math.round(lerp(B.preSteps[0], B.preSteps[1], rand()));
        for (let s = 0; s < n; s++) {
          if (!walk(step, 1, 0.35)) { step.a += Math.PI * (0.6 + rand() * 0.8); continue; }
          carve(c, j, step.x, step.y, B.bite * (0.7 + rand() * 0.5));
        }
      }
    }
  }
  maskTex.needsUpdate = true;
  U.uMask = { value: maskTex };
  U.uTileSize = { value: new THREE.Vector2(1 / AC, 1 / AR) };

  const leafMat = revealify(new THREE.MeshStandardMaterial({
    name: 'm04_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
  }), U, 'leaf');
  const clumps = new THREE.InstancedMesh(clumpGeo, leafMat, NC);
  clumps.name = 'm04_clumps';
  clumps.raycast = () => {};
  clumps.castShadow = true;
  clumps.receiveShadow = true;
  const tileAttr = new Float32Array(NC * 2);
  const clumpM = [];
  const clumpPQS = [];                                      // (피드백 2라운드) 뭉치마다 끝 자리·회전·크기 — 자라는 가지에 붙여 옮김
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const col = new THREE.Color();
    for (let c = 0; c < NA; c++) {
      const sz = lerp(CL.size[0], CL.size[1], rand());
      if (c < NH) {
        const sp = spots[c];
        p.set(sp.pos[0] + sp.dir[0] * sz * 0.35, sp.pos[1] + sp.dir[1] * sz * 0.35, sp.pos[2] + sp.dir[2] * sz * 0.35);
        e.set((rand() - 0.5) * 0.8, rand() * Math.PI * 2, (rand() - 0.5) * 0.8);
        s.set(sz * (0.85 + rand() * 0.35), sz * (0.65 + rand() * 0.25), sz * (0.85 + rand() * 0.35));   // 공처럼 둥글지 않게
      } else {
        const a = rand() * Math.PI * 2, r = lerp(CL.fallenR[0], CL.fallenR[1], Math.sqrt(rand()));
        const x = Math.cos(a) * r + 0.6, z = Math.sin(a) * r * 0.8;        // 기운 쪽(+X)으로 조금 치우침
        p.set(x, land.heightAt(x, z) + sz * CL.fallenFlat * 0.45, z);
        e.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
        s.set(sz * 1.15, sz * CL.fallenFlat, sz * 1.15);
      }
      m.compose(p, q.setFromEuler(e), s);
      clumps.setMatrixAt(c, m);
      clumpM.push(m.clone());
      clumpPQS.push({ p: p.clone(), q: q.clone(), s: s.clone() });
      clumps.setColorAt(c, tintColor(tints[c], col).offsetHSL(0, 0, (rand() - 0.5) * TC.leaf.jitter));
      tileAttr[c * 2] = (c % AC) / AC;
      tileAttr[c * 2 + 1] = Math.floor(c / AC) / AR;
    }
    for (let c = NA; c < NC; c++) {                         // 작은 나무 발치 (납작 · 죽은 잎 · 주인공 칸 빌림)
      const sz = lerp(CL.size[0], CL.size[1], frand()) * FT.fallenSize;
      const [x, z] = fFallen[c - NA];
      p.set(x, land.heightAt(x, z) + sz * CL.fallenFlat * 0.45, z);
      e.set((frand() - 0.5) * 0.3, frand() * Math.PI * 2, (frand() - 0.5) * 0.3);
      s.set(sz * 1.15, sz * CL.fallenFlat, sz * 1.15);
      m.compose(p, q.setFromEuler(e), s);
      clumps.setMatrixAt(c, m);
      clumpPQS.push({ p: p.clone(), q: q.clone(), s: s.clone() });
      tints[c] = lerp(0.7, 1, frand());
      clumps.setColorAt(c, tintColor(tints[c], col).offsetHSL(0, 0, (frand() - 0.5) * TC.leaf.jitter));
      const tc = (c * 7) % NA;
      tileAttr[c * 2] = (tc % AC) / AC;
      tileAttr[c * 2 + 1] = Math.floor(tc / AC) / AR;
    }
    clumps.instanceMatrix.needsUpdate = true;
    clumps.instanceColor.needsUpdate = true;
    clumps.computeBoundingSphere();
  }
  clumpGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tileAttr, 2));
  scene.add(clumps);

  // ---------- 밭 작은 기운 나무 (피드백 1라운드) — 같은 골격을 줄인 템플릿 하나, 드러남 uniform 공유 (등불 빛이 닿으면 함께) ----------
  //   (피드백 2라운드) 셰이더가 나이 IN.field.age0 → FT.age · 배율 scale0 → 1로 키움 (3월 새싹 → 작은 기운 나무), 그루마다 lag만큼 늦게
  const fieldExtra = [];                                    // 그림자 깊이 재질 (장면 추적기가 못 봄 → dispose에서)
  const freshLeaf = tintColor(IN.leaves.tint0, new THREE.Color());
  const FU = fieldGrowUniforms(THREE, { age0: IN.field.age0, age1: FT.age, scale0: IN.field.scale0, scale1: 1, tint: freshLeaf });
  const fLagV = fieldLag(THREE, fSpots.length, IN.field.lag, FT.seed + 7);
  let fBarkMat = null, fBark = null, fLeaf = null;
  const fCrownT = new THREE.Vector3();                      // 템플릿 수관 가운데 (잎 뭉치 평균) — 떨어지는 뭉치 출발점
  if (fSpots.length) {
    const { geo: fBarkGeo, segs: fsegs } = fieldGrowBranches(THREE, skel, { ...OT, scale: 1, lean: FT.lean, leanAz: 0 }, {
      age0: IN.field.age0, age1: FT.age, radial: FT.radial, minR: FT.minR, extend: FT.extend,
    });
    fBarkMat = revealify(barkMaterial(THREE, TC, 'dry'), U, 'bark', FU);
    fBark = new THREE.InstancedMesh(fBarkGeo, fBarkMat, fSpots.length);
    const FC = FT.clumps;
    const fsp = tipSpots(fsegs, { rand: frand, minDepth: 1, along: FC.along });
    for (let k = 0, n0 = fsp.length; k < FC.extra && n0; k++) {
      const sp = fsp[Math.floor(frand() * n0)];
      fsp.push({ pos: [sp.pos[0] + (frand() - 0.5) * 1.1, sp.pos[1] + (frand() - 0.6) * 0.8, sp.pos[2] + (frand() - 0.5) * 1.1], dir: sp.dir, seg: sp.seg, base: sp.pos });
    }
    const fClumpGeo = leafClumpGeometry(THREE, { leaves: FC.leaves, cols: CL.cols, rows: CL.rows, fold: CL.fold, seed: 43 });
    const bySkel = new Map(fsegs.map((sg) => [sg.i, sg]));
    let lumSum = 0;
    const items = fsp.map((sp) => {
      const sz = lerp(FC.size[0], FC.size[1], frand());
      const t = frand() < CL.green ? 0.08 + frand() * 0.2 : lerp(CL.tint[0], CL.tint[1], frand());
      const pos = [sp.pos[0] + sp.dir[0] * sz * 0.35, sp.pos[1] + sp.dir[1] * sz * 0.35, sp.pos[2] + sp.dir[2] * sz * 0.35];
      const color = tintColor(t, new THREE.Color());
      lumSum += color.r * 0.299 + color.g * 0.587 + color.b * 0.114;
      // 뭉치가 붙은 마디 자리 (덧뭉치는 원래 뭉치 자리) — 어린 나무 끝에서 돋아 자라는 가지 끝을 따라 그 자리로
      const base = sp.base ?? sp.pos, tq = segParam(sp.seg, base);
      const P = [0, 1, 2].map((j) => sp.seg.a[j] + (sp.seg.b[j] - sp.seg.a[j]) * tq);
      return {
        pos,
        rot: [(frand() - 0.5) * 0.8, frand() * Math.PI * 2, (frand() - 0.5) * 0.8],
        scale: [sz * (0.85 + frand() * 0.35), sz * (0.65 + frand() * 0.25), sz * (0.85 + frand() * 0.35)],
        color, size: sz,
        track: clumpTrackChain(skel, bySkel, sp.seg, tq, [pos[0] - P[0], pos[1] - P[1], pos[2] - P[2]], FT.age, IN.leaves.age0),
      };
    });
    FU.uFTintLum.value = (lumSum / Math.max(1, items.length)) * IN.leaves.ao;   // 뭉치 평균 밝기 (정점색 그늘 포함) → 싱싱한 색으로 바꿀 때 기준
    FU.uFTintSpread.value = IN.field.tintSpread;            // (피드백 3라운드) 그루마다 차례로 마름
    for (const it of items) fCrownT.x += it.pos[0] / items.length, fCrownT.y += it.pos[1] / items.length, fCrownT.z += it.pos[2] / items.length;
    const fLeafGeo = mergeClumps(THREE, fClumpGeo, items);
    fClumpGeo.dispose();
    const fTile = new Float32Array(fSpots.length * 2);
    const fLeafMat = revealify(new THREE.MeshStandardMaterial({
      name: 'm04_field_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
    }), U, 'leaf', FU);
    fLeaf = new THREE.InstancedMesh(fLeafGeo, fLeafMat, fSpots.length);
    const col = new THREE.Color();
    fMats.forEach((mm, i) => {
      fBark.setMatrixAt(i, mm);
      fLeaf.setMatrixAt(i, mm);
      fBark.setColorAt(i, col.setScalar(1 + (frand() - 0.5) * 2 * FT.barkJitter));
      fLeaf.setColorAt(i, col.setScalar(1).offsetHSL((frand() - 0.5) * 0.02, 0, (frand() - 0.5) * 2 * FT.leafJitter));
      const tc = (i * 5) % NH;                                // 벌레 마스크 = 주인공 달린 뭉치 칸 빌림 (구멍은 빛 안에서만)
      fTile[i * 2] = (tc % AC) / AC;
      fTile[i * 2 + 1] = Math.floor(tc / AC) / AR;
    });
    fLeafGeo.setAttribute('aTile', new THREE.InstancedBufferAttribute(fTile, 2));
    fBarkGeo.setAttribute('aLag', fLagV.attr());
    fLeafGeo.setAttribute('aLag', fLagV.attr());
    for (const [im, name, kind] of [[fBark, 'm04_field_trees', 'bark'], [fLeaf, 'm04_field_clumps', 'clump']]) {
      im.name = name;
      im.castShadow = true;
      im.receiveShadow = true;
      im.raycast = () => {};
      im.customDepthMaterial = fieldGrowDepth(THREE, FU, kind, 'm04_field');   // 자란 만큼만 그림자
      fieldExtra.push(im.customDepthMaterial);
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();                             // 다 자란 모습 기준 (자라는 동안은 그 안)
      scene.add(im);
    }
  }

  // ---------- 갈라진 땅 (Random Walk 균열 원판 — 빛 안에서만 보임) ----------
  const crackTex = new THREE.DataTexture(crackMap(K, mulberry32(4040)), K.res, K.res, THREE.RedFormat, THREE.UnsignedByteType);
  crackTex.magFilter = THREE.LinearFilter;
  crackTex.minFilter = THREE.LinearFilter;
  crackTex.needsUpdate = true;
  U.uCrack = { value: crackTex };
  U.uCrackC = { value: new THREE.Vector2(0, 0) };
  U.uCrackR = { value: K.radius };
  U.uDry = { value: new THREE.Color(K.dry) };
  U.uCrackCol = { value: new THREE.Color(K.color) };
  U.uDryA = { value: K.dryAlpha };
  {
    // 땅 메시의 삼각형 중 원판 안 것만 복사 (+ K.y) — 땅과 같은 면이라 울퉁불퉁한 곳에서도 묻히지 않음
    const lg = land.mesh.geometry, lp = lg.attributes.position.array, li = lg.index.array;
    const R2 = (K.radius + 0.6) ** 2, remap = new Map(), pos = [], idx = [];
    const vid = (k) => {
      let v = remap.get(k);
      if (v === undefined) { v = pos.length / 3; remap.set(k, v); pos.push(lp[k * 3], lp[k * 3 + 1] + K.y, lp[k * 3 + 2]); }
      return v;
    };
    const near = (k) => lp[k * 3] ** 2 + lp[k * 3 + 2] ** 2 < R2;
    for (let t = 0; t < li.length; t += 3) {
      if (near(li[t]) || near(li[t + 1]) || near(li[t + 2])) idx.push(vid(li[t]), vid(li[t + 1]), vid(li[t + 2]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mat = revealify(new THREE.MeshStandardMaterial({
      name: 'm04_cracks', color: '#FFFFFF', roughness: 1, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), U, 'crack');
    const disc = new THREE.Mesh(g, mat);
    disc.name = 'm04_cracks';
    disc.receiveShadow = true;
    disc.renderOrder = 1;
    disc.raycast = () => {};
    scene.add(disc);
  }

  // ---------- 벌레 (Random Walk) ----------
  const bugMat = revealify(new THREE.MeshStandardMaterial({ name: 'm04_bug', color: B.color, roughness: 0.55 }), U, 'bug');
  const bugMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), bugMat, B.count);
  bugMesh.name = 'm04_bugs';
  bugMesh.raycast = () => {};
  bugMesh.frustumCulled = false;
  bugMesh.castShadow = false;
  scene.add(bugMesh);
  const bugs = [];
  function hop(b) {                       // 아직 남은 달린 뭉치의 아무 잎으로 옮겨 감
    b.c = Math.floor(rand() * NH);
    b.j = Math.floor(rand() * CL.leaves);
    do { b.x = cellW * (0.25 + rand() * 0.5); b.y = cellH * (0.15 + rand() * 0.7); } while (!inLeaf(b.x / cellW, b.y / cellH));
    b.a = rand() * Math.PI * 2;
    b.life = 0;
    b.cx = b.x; b.cy = b.y;
  }
  for (let k = 0; k < B.count; k++) {
    const b = {}; hop(b); bugs.push(b);
    bugMesh.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0));   // 첫 프레임 전엔 숨김 (기본 행렬 = 원점 단위 구)
  }

  // ---------- 등불 두 개 (팀원과 나) ----------
  const lanternRoots = await Promise.all(L.pos.map(() => ctx.loadGLB('models/m04_lantern.glb')));
  const lanterns = lanternRoots.map((root, i) => {
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();          // 같은 glb 둘 + 로더 캐시 — 재질을 따로
      o.raycast = () => {};
      o.castShadow = true;
    });
    const [x, z] = L.pos[i];
    const gy = land.heightAt(x, z) - 0.03;
    root.position.set(x, gy, z);
    root.rotation.y = L.yaw[i];
    root.scale.setScalar(L.scale);
    root.name = `m04_lantern_${i}`;
    scene.add(root);
    const glass = root.getObjectByName('m04_lantern_glass');
    const gm = glass.material;
    gm.color.set(L.glassOff);
    gm.emissive = new THREE.Color(L.color);
    gm.emissiveIntensity = 0;
    const light = new THREE.PointLight(L.color, 0, L.lightDist, 2);
    light.position.set(x, gy + L.lightY, z);
    light.castShadow = false;
    scene.add(light);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: L.color, opacity: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    halo.scale.setScalar(L.halo.size);
    root.updateMatrixWorld(true);
    glass.getWorldPosition(halo.position);
    halo.raycast = () => {};
    scene.add(halo);
    const center = new THREE.Vector3(x, gy + L.hitY * L.scale, z);
    U[`uLan${i}`].value.copy(halo.position);
    return { root, gm, light, halo, center, level: L.idle[0], phase: i * 1.7 + 0.4, lit: false, gy, haloY: halo.position.y, lightY: light.position.y };
  });

  // ---------- 이전 달 → 이 달 (피드백 2라운드 착지 · 3라운드 단계, 사용자 2026-12-10 ★): 3월 끝 → 4월 ----------
  // 착지 = 3월 끝 모습: 주인공 자리 새싹 하나 + 밭 작은 나무 자리마다 새싹(3월 m03_sprout 끝 모양을 구운 대역) · 봄 초록 땅 · 등불 없음.
  // 단계 (intro.raw = 시간 비례, IN.dur 초 — 한 번에 하나씩, 3라운드 "희망차게 자라던 것이 조용히 비어 가는 것"):
  //   ① 자람 IN.grow: 새싹이 땅으로 가라앉고 같은 자리에서 곧은 초록 어린 나무가 자람 (주인공 CPU treeAt · 밭 셰이더) — 3월 땅·하늘·채도 그대로
  //   ② 머무름  ③ 비어 감 IN.wither: 뭉치마다 차례로 잎이 마름 · 껍질 마름 · 나무가 기움 · 마른 뭉치가 가지에서 떨어져 내려앉음 · 잡초가 돋음 ·
  //      땅·하늘·빛·먼 나무 3월 → 4월(envIntro) · 채도가 빠짐  ④ 등불 IN.lanterns: 땅에서 올라오며 약하게 켜짐 (그 빛 안에 벌레 구멍)
  //   끝(raw 1) = 정지 모습 그대로 되돌리고 대역 숨김
  const intro = st.intro;
  const env = envIntro(intro);
  const h0 = land.heightAt(0, 0);
  const seedRoot = await loadSeed(ctx);
  const sproutGeo = bakeSprout(THREE, seedRoot);
  const S3 = ctx.config.stages[3];
  const sproutH = sproutGeo ? sproutGeo.boundingBox.max.y : 0;
  let sproutMain = null, sproutField = null;
  const fsScale = new Float32Array(fSpots.length), fsYaw = new Float32Array(fSpots.length);
  if (sproutGeo) {
    let sm = null;
    seedRoot.traverse((o) => { if (!sm && o.isMesh && o.material?.name === 'm03_sprout') sm = o.material; });
    const mat = (sm || new THREE.MeshStandardMaterial({ color: TC.leaf.fresh })).clone();
    mat.emissive = mat.color.clone();
    mat.emissiveIntensity = S3.sprout.emissive;
    sproutMain = new THREE.Mesh(sproutGeo, mat);
    sproutMain.name = 'm04_intro_sprout';
    sproutMain.position.set(0, h0 - IN.sprout.sink, 0);
    sproutMain.rotation.y = IN.sprout.yaw;
    sproutMain.scale.setScalar(IN.sprout.scale);
    sproutMain.castShadow = true;
    sproutMain.raycast = () => {};
    scene.add(sproutMain);
    if (fSpots.length) {
      const fm = mat.clone();
      fm.emissiveIntensity = S3.fieldSprouts.emissive;
      sproutField = new THREE.InstancedMesh(sproutGeo, fm, fSpots.length);
      sproutField.name = 'm04_intro_field_sprouts';
      sproutField.raycast = () => {};
      sproutField.receiveShadow = true;
      const r = mulberry32(FT.seed + 9), c = new THREE.Color();
      fSpots.forEach((sp, i) => {
        fsScale[i] = lerp(IN.field.sprout[0], IN.field.sprout[1], r());
        fsYaw[i] = r() * Math.PI * 2;
        sproutField.setColorAt(i, c.setRGB(1, 1, 1).offsetHSL((r() - 0.5) * 0.03, 0, -r() * S3.fieldSprouts.tint));
      });
      scene.add(sproutField);
    }
  }
  const tuftWeeds = tuftIntro(THREE, scene, 0, { grow: true, from: IN.weeds.from });
  const tuftRing = tuftIntro(THREE, scene, 1, { from: IN.ring.from });

  // 주인공 뭉치 → 붙은 골격 마디 (마디 i의 비율 t 자리 + 끝 모습 기준 오프셋)
  const nSkel = skel.segs.length;
  const visAt = (i, age) => clamp01((age - skel.segs[i].born) / skel.segs[i].dur);
  const cAnchor = spots.map((sp, c) => {
    const base = sp.base ?? sp.pos, t = segParam(sp.seg, base), i = sp.seg.i;
    const P = [0, 1, 2].map((j) => sp.seg.a[j] + (sp.seg.b[j] - sp.seg.a[j]) * t);
    const fp = clumpPQS[c].p;
    return { i, u: t * visAt(i, TR.age), off: [fp.x - P[0], fp.y - P[1], fp.z - P[2]] };
  });
  const finalColors = clumps.instanceColor.array.slice();
  const barkDry = new THREE.Color(TC.bark.dry), barkFresh = new THREE.Color(TC.bark.fresh);
  // 마름·떨어짐 차례 (따로 시드 — 주인공 rand 순서 그대로): 뭉치마다 마르는 늦음 · 떨어지는 뭉치의 출발 뭉치·늦음
  const orand = mulberry32(4044);
  const cDry = Float32Array.from({ length: NA }, () => orand());
  const fallSrc = Int32Array.from({ length: NC }, () => Math.floor(orand() * NH));
  const fallLag = Float32Array.from({ length: NC }, () => orand());
  const fallSide = Float32Array.from({ length: NC }, () => orand() * Math.PI * 2);
  const fCrownW = fMats.map((mm) => fCrownT.clone().applyMatrix4(mm));
  const cPos = new Float32Array(NH * 3), cW = new Float32Array(NH);   // 지금 붙은 뭉치 자리·크기 (떨어지는 뭉치 출발점)
  const cur = [], byI = new Int32Array(nSkel);
  const _ip = new THREE.Vector3(), _is = new THREE.Vector3(), _im = new THREE.Matrix4(), _iq = new THREE.Quaternion(), _iy = new THREE.Vector3(0, 1, 0);
  const _ia = new THREE.Vector3(), _iq2 = new THREE.Quaternion(), _iI = new THREE.Quaternion();
  const _ic = new THREE.Color();
  const sproutDepth = (sc) => sproutH * sc + IN.sprout.depth;
  let lastTree = '', lastTilt = -1, introApplied = -1;
  const span = (w) => w[1] - w[0];
  /** 늦음 lag(0..1) · 겹침 stag로 창 w 안 제 구간 진행 */
  const staggered = (r, w, lag, stag) => ramp(r, [w[0] + lag * stag * span(w), w[0] + (lag * stag + 1 - stag) * span(w)]);
  function setFieldTilt(k) {
    if (!fBark || k === lastTilt) return;
    lastTilt = k;
    fParts.forEach((P, i) => {
      _iq.copy(_iI).slerp(P.tilt, k).multiply(P.yaw);
      _im.compose(P.p, _iq, _is.setScalar(P.s));
      fBark.setMatrixAt(i, _im);
      fLeaf.setMatrixAt(i, _im);
    });
    fBark.instanceMatrix.needsUpdate = true;
    fLeaf.instanceMatrix.needsUpdate = true;
  }
  function placeLanterns(kr) {
    lanterns.forEach((l, i) => {
      const off = -IN.lanterns.depth * (1 - kr);
      l.root.position.y = l.gy + off;
      l.root.visible = kr > 0;
      l.halo.position.y = l.haloY + off;
      l.light.position.y = l.lightY + off;
      U[`uLan${i}`].value.copy(l.halo.position);
    });
  }
  /** r = intro.raw 0 (3월 끝) → 1 (4월 정지 모습). 1이면 끝 모습 그대로 되돌리고 대역 숨김 */
  function applyIntro(r) {
    if (r >= 1) {
      branches.set(segs);
      for (let c = 0; c < NC; c++) clumps.setMatrixAt(c, c < NA ? clumpM[c] : _im.compose(clumpPQS[c].p, clumpPQS[c].q, clumpPQS[c].s));
      clumps.instanceColor.array.set(finalColors);
      clumps.instanceMatrix.needsUpdate = true;
      clumps.instanceColor.needsUpdate = true;
      clumps.computeBoundingSphere();
      barkMat.color.copy(barkDry);
      fBarkMat?.color.copy(barkDry);
      FU.uFGrow.value = 1;
      FU.uFTintK.value = 0;
      U.uDesat.value = RV.desat;
      U.uDim.value = RV.dim;
      setFieldTilt(1);
      placeLanterns(1);
      if (sproutMain) sproutMain.visible = false;
      if (sproutField) sproutField.visible = false;
      tuftWeeds?.set(1);
      tuftRing?.set(1);
      return;
    }
    // ① 자람 — 곧게 (기울기는 ③에서), 나이·배율은 끝으로 갈수록 천천히 (잎 뭉치가 돋는 나이에 시간을 더)
    const xg = ramp(r, IN.grow), e = 1 - (1 - xg) ** IN.tree.slow;
    const age = lerp(IN.tree.age0, TR.age, e), sc = lerp(IN.tree.scale0, TR.scale, e), rs = sc / TR.scale;
    const kLean = ease(ramp(r, IN.tree.lean));
    const key = `${age.toFixed(4)}|${kLean.toFixed(4)}`;
    if (key !== lastTree) {
      lastTree = key;
      const baseNow = h0 - TR.sink * rs;
      treeAt(skel, { ...OT, age, scale: sc, lean: TR.lean * kLean, leanAz: TR.leanAz, out: cur });
      byI.fill(-1);
      cur.forEach((sg, j) => { sg.a[1] += baseNow; sg.b[1] += baseNow; byI[sg.i] = j; });
      branches.set(cur);
      // 잎 뭉치: 나이 leaves.age0부터 어린 나무 끝에 돋아, 자라는 가지 끝(드러난 가장 깊은 조상 마디의 끝)을 따라 제 자리로
      const xl = clamp01((age - IN.leaves.age0) / (TR.age - IN.leaves.age0)), g = 1 - (1 - xl) ** 2, w = rs * g;
      for (let c = 0; c < NH; c++) {
        const A = cAnchor[c];
        cW[c] = 0;
        if (g <= 0) { clumps.setMatrixAt(c, _im.makeScale(0, 0, 0)); continue; }
        let i = A.i;
        while (i >= 0 && byI[i] < 0) i = skel.segs[i].parent;
        if (i < 0) { clumps.setMatrixAt(c, _im.makeScale(0, 0, 0)); continue; }
        const sg = cur[byI[i]];
        let f = 1;
        if (i === A.i) { const vn = visAt(i, age); f = Math.min(A.u, vn) / Math.max(vn, 1e-6); }
        _ip.set(sg.a[0] + (sg.b[0] - sg.a[0]) * f + A.off[0] * w, sg.a[1] + (sg.b[1] - sg.a[1]) * f + A.off[1] * w, sg.a[2] + (sg.b[2] - sg.a[2]) * f + A.off[2] * w);
        _ip.toArray(cPos, c * 3);
        cW[c] = w;
        clumps.setMatrixAt(c, _im.compose(_ip, clumpPQS[c].q, _is.copy(clumpPQS[c].s).multiplyScalar(w)));
      }
    }
    // ③ 잎이 뭉치마다 차례로 마름 (싱싱한 초록 → 제 마른 색)
    const ca = clumps.instanceColor.array, LD = IN.leaves;
    for (let c = 0; c < NH; c++) {
      const kd = ease(staggered(r, LD.dry, cDry[c], LD.stagger));
      ca[c * 3] = lerp(freshLeaf.r, finalColors[c * 3], kd); ca[c * 3 + 1] = lerp(freshLeaf.g, finalColors[c * 3 + 1], kd); ca[c * 3 + 2] = lerp(freshLeaf.b, finalColors[c * 3 + 2], kd);
    }
    // ③ 마른 뭉치가 가지에서 떨어져 내려앉음 (주인공 밑: 붙은 뭉치 자리에서 · 작은 나무 발치: 그 수관에서) — 중력처럼 빨라지며 납작하게
    for (let c = NH; c < NC; c++) {
      const P = clumpPQS[c];
      const u = staggered(r, IN.fallen.k, fallLag[c], IN.fallen.stagger);
      if (u <= 0) { clumps.setMatrixAt(c, _im.makeScale(0, 0, 0)); continue; }
      let sx, sy, sz;
      if (c < NA) {
        const s = fallSrc[c], wq = Math.max(cW[s], 0.3);
        _ia.fromArray(cPos, s * 3);
        _iq2.copy(clumpPQS[s].q);
        sx = clumpPQS[s].s.x * wq; sy = clumpPQS[s].s.y * wq; sz = clumpPQS[s].s.z * wq;
      } else {
        const ti = fFallen[c - NA][2];
        _ia.copy(fCrownW[ti]);
        _iq2.copy(P.q);
        sx = P.s.x; sy = P.s.x * 0.85; sz = P.s.z;
      }
      const fall = u * u, side = Math.sin(u * Math.PI) * IN.fallen.drift;
      _ip.copy(_ia).lerp(P.p, fall);
      _ip.x += Math.cos(fallSide[c]) * side; _ip.z += Math.sin(fallSide[c]) * side;
      _iq.copy(_iq2).slerp(P.q, ease(u));
      _is.set(lerp(sx, P.s.x, u), lerp(sy, P.s.y, u), lerp(sz, P.s.z, u));
      clumps.setMatrixAt(c, _im.compose(_ip, _iq, _is));
    }
    clumps.instanceMatrix.needsUpdate = true;
    clumps.instanceColor.needsUpdate = true;
    clumps.computeBoundingSphere();
    const kd = ease(ramp(r, LD.dry));
    barkMat.color.copy(barkFresh).lerp(barkDry, kd);
    fBarkMat?.color.copy(barkFresh).lerp(barkDry, kd);
    // 채도가 빠짐 (등불 빛 밖 = 흐린 회색 — 처음엔 제 색)
    const kds = ease(ramp(r, IN.desat));
    U.uDesat.value = RV.desat * kds;
    U.uDim.value = lerp(1, RV.dim, kds);
    // 밭: ① 셰이더 자람 · 새싹은 제 나무가 자라는 첫머리에 땅으로 가라앉음 · ③ 그루마다 차례로 마름 · 기움
    const kg = ramp(r, IN.field.k);
    FU.uFGrow.value = kg;
    FU.uFTintK.value = 1 - ramp(r, LD.dry);
    setFieldTilt(kLean);
    if (sproutMain) {
      const ks = ease(ramp(r, IN.sprout.sinkK));
      sproutMain.visible = ks < 1;
      sproutMain.position.y = h0 - IN.sprout.sink - sproutDepth(IN.sprout.scale) * ks;
    }
    if (sproutField) {
      for (let i = 0; i < fSpots.length; i++) {
        const lag = fLagV.arr[i], g = clamp01((kg - lag) / Math.max(1 - lag, 1e-3));
        const ks = ease(ramp(g, IN.field.sinkK));
        const sp = fSpots[i];
        _iq.setFromAxisAngle(_iy, fsYaw[i]);
        _is.setScalar(ks >= 1 ? 1e-4 : fsScale[i]);
        sproutField.setMatrixAt(i, _im.compose(_ip.set(sp.x, sp.y - IN.sprout.sink - sproutDepth(fsScale[i]) * ks, sp.z), _iq, _is));
      }
      sproutField.instanceMatrix.needsUpdate = true;
      sproutField.visible = true;
    }
    tuftWeeds?.set(ease(ramp(r, IN.weeds.k)));
    tuftRing?.set(ease(ramp(r, IN.ring.k)));
    env.set(ease(ramp(r, IN.env)));
    // ④ 등불이 땅에서 올라옴 (켜짐은 update — 밝기 IN.lanterns.light)
    placeLanterns(1 - (1 - ramp(r, IN.lanterns.rise)) ** 2);
  }
  applyIntro(0);
  if (sproutField) sproutField.computeBoundingSphere();

  // ---------- 상태 ----------
  let fatigue = 0, hovered = -1, alive = true, stamped = false;
  let stampT = -1;               // (배치 7 a3) 도장 순간 뒤 시간 — 두 등불 빛이 한 번 크게 번졌다 돌아옴 (−1 = 없음)
  const SF = S.stampFx;
  /** 도장 번짐 0 → 1 → 0 (빨리 차오르고 천천히 가라앉음) */
  function stampW() {
    if (stampT < 0) return 0;
    const k = stampT / SF.dur;
    if (k >= 1) { stampT = -1; return 0; }
    return k < SF.rise ? ease(k / SF.rise) : 1 - ease((k - SF.rise) / (1 - SF.rise));
  }
  let maskDirty = false, maskClock = 0;
  const lanR = [0, 0], lanK = [0, 0];
  const _p = new THREE.Vector3();
  /** 셰이더와 같은 드러남 (CPU — 벌레 걸음·보임) */
  function revealAt(p) {
    let k = 0;
    lanterns.forEach((l, i) => {
      const d = p.distanceTo(l.halo.position);
      const r = lanR[i];
      const s = r > 1e-4 ? 1 - THREE.MathUtils.smoothstep(d, r * 0.35, r) : 0;
      k = Math.max(k, lanK[i] * s);
    });
    return clamp01(k);
  }
  function litCount() { return lanterns.filter((l) => l.lit).length; }
  function hint() {
    const n = litCount();
    if (n >= 2) ctx.ui.setHint('두 등불을 모두 켜 보았습니다. (2 / 2)');
    else if (n === 1) ctx.ui.setHint('등불 하나가 나무를 비췄습니다. 다른 등불도 켜 보세요. (1 / 2)');
  }
  function pickLantern(ray) {
    let best = -1, bestT = Infinity;
    lanterns.forEach((l, i) => {
      if (ray.distanceSqToPoint(l.center) > L.hitR * L.hitR) return;
      const t = ray.origin.distanceTo(l.center);
      if (t < bestT) { bestT = t; best = i; }
    });
    return best;
  }

  // 벌레 자리: 뭉치 행렬 × 잎 위 (u, v), 방향 = 걸음 방향, 위 = 잎 법선
  const _m = new THREE.Matrix4(), _bm = new THREE.Matrix4(), _s = new THREE.Vector3();
  const _f = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _q = new THREE.Quaternion();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  function placeBug(k, b, show) {
    if (!show) { bugMesh.setMatrixAt(k, ZERO); return; }
    const fr = frames[b.j];
    const lp = clumpLeafPoint(fr, b.x / cellW, b.y / cellH, 0.015);
    const M = clumpM[b.c];
    _p.fromArray(lp).applyMatrix4(M);
    const dx = Math.cos(b.a) * fr.wid / cellW, dy = Math.sin(b.a) * fr.len / cellH;
    _f.set(fr.across[0] * dx + fr.along[0] * dy, fr.across[1] * dx + fr.along[1] * dy, fr.across[2] * dx + fr.along[2] * dy).transformDirection(M);
    _n.fromArray(fr.normal).transformDirection(M);
    _x.crossVectors(_n, _f).normalize();
    _f.crossVectors(_x, _n).normalize();
    _bm.makeBasis(_x, _n, _f);
    _q.setFromRotationMatrix(_bm);
    _m.compose(_p, _q, _s.set(B.size[1], B.size[2], B.size[0]));
    bugMesh.setMatrixAt(k, _m);
  }

  function stepBugs(dt) {
    const sdt = dt * S.timeScale;
    const turnP = Math.min(1, sdt * B.turn);
    bugs.forEach((b, k) => {
      _p.fromArray(clumpLeafPoint(frames[b.j], b.x / cellW, b.y / cellH)).applyMatrix4(clumpM[b.c]);
      const light = revealAt(_p);
      const dist = B.speed * cellH * sdt * lerp(B.darkK, B.lightK, light);   // 어둠에서 빠르고 빛 안에서 느림
      b.life += sdt;
      if (!walk(b, dist, turnP) || b.life > 40) { hop(b); placeBug(k, b, false); return; }
      if (Math.hypot(b.x - b.cx, b.y - b.cy) > 0.7) {
        b.cx = b.x; b.cy = b.y;
        if (carve(b.c, b.j, b.x, b.y, B.bite)) maskDirty = true;
      }
      placeBug(k, b, light > 0.18);
    });
    bugMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { hovered, lit: litCount(), fatigue, stamped }; },
    camera: {
      pose: { position: [...C.position], target: [...C.target] },
      orbit: { ...C.orbit },
    },
    intro,
    update(dt, t) {
      const end = ctx.perf.time('m04');
      intro.update(dt);
      if (intro.raw !== introApplied) { applyIntro(intro.raw); introApplied = intro.raw; }
      const live = intro.done;                              // 변화 중: 등불은 올라오며 약하게 켜지기만, 벌레·피로는 멈춤
      if (live) fatigue = Math.min(1, fatigue + dt / L.tireDur);
      const wake = L.idle[0] * ease(ramp(intro.raw, IN.lanterns.light));
      if (stampT >= 0) stampT += dt;
      const sw = stampW();
      lanterns.forEach((l, i) => {
        const on = i === hovered;
        const target = on ? lerp(L.hover[0], L.hover[1], fatigue) : lerp(L.idle[0], L.idle[1], fatigue);
        if (live) l.level = damp(l.level, target, target > l.level ? L.rise : L.fall, dt);
        else l.level = wake;
        if (on && !l.lit && l.level >= target * L.litShare) {
          l.lit = true;
          hint();
          if (!stamped && litCount() === lanterns.length && alive) { stamped = true; stampT = 0; ctx.ui.stamp(); }   // + 공용 stampBeat ('yof:stamp')
        }
        const fl = 1 + L.flicker * Math.sin(t * L.flickerHz * 6.283 + l.phase) * Math.sin(t * 1.3 + l.phase * 2);
        const v = clamp01(l.level * fl + SF.glow * sw);
        l.gm.emissiveIntensity = L.glow * v * v;
        l.light.intensity = L.light * v * v;
        l.halo.material.opacity = L.halo.opacity * v;
        l.halo.scale.setScalar(L.halo.size * (1 + SF.halo * sw));
        lanR[i] = RV.radius * Math.pow(v, 0.6) * (1 + SF.spread * sw);
        lanK[i] = clamp01(v * 1.15);
      });
      U.uLanR.value.set(lanR[0], lanR[1]);
      U.uLanK.value.set(lanK[0], lanK[1]);
      if (live) stepBugs(dt);
      maskClock -= dt;
      if (maskDirty && maskClock <= 0) { maskTex.needsUpdate = true; maskDirty = false; maskClock = 1 / B.uploadHz; }
      end();
    },
    onEnter() { intro.start(); },
    onExit() {
      alive = false;            // 이탈: 도장·안내 약속 무시 — 장면은 hide()에서 dispose
      hovered = -1;
    },
    onPointer(ev) {
      const down = ev.type === 'down' && ev.button === 0;
      if (ev.type !== 'move' && !down) return;
      const h = pickLantern(ev.ray);
      // 변화 중 (★): 등불에 올리거나 누르면 바로 이 달 모습 → 그 호버는 그대로 이어짐 (등불이 켜짐). 다른 곳 움직임은 무시
      if (!intro.done) {
        if (h < 0 && !down) return;
        intro.skip();
      }
      hovered = h;
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      maskTex.dispose();        // onBeforeCompile uniform 텍스처는 추적기가 못 봄
      crackTex.dispose();
      fieldExtra.forEach((m) => m.dispose());
      st.dispose();
    },
  };
}
