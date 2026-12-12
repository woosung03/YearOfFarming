// 4월 공허함 — 돌보지 못한 어린 나무 (배치 6 wt-a · 배치 9 잎 떨어짐). SoT = design-works/m04.md §C안 무대 · §배치 9 잎 떨어짐
// 흐린 회색 묵은 밭(4월 땅 — 잡초) 한가운데 기운 어린 나무 = 1학기 한 그루 골격(_tree.js treeSkeleton)의 나이 2.45.
// 잎 = 마른 잎 뭉치(덩어리 — 종이 조각 금지). 알고리즘 = Random Walk(#44) 하나:
//   벌레가 잎 마스크(뭉치 하나 = 아틀라스 칸 하나) 위를 무작위로 걸으며 파먹음 · 밑동 둘레 갈라진 땅도 Random Walk 균열(조각 타일 아님).
//   (배치 9, 사용자 2026-12-12 ★) 벌레 길(구멍·갉힌 가장자리·벌레)과 갈라진 땅은 늘 보임(조금 흐리게 — reveal.show), 벌레 속도 일정.
// 인터랙션 (배치 9, 사용자 2026-12-12 ★ "등불 연출 → 나무를 건드리면 잎사귀가 우수수"): 마우스가 달린 잎 뭉치를 스치면(호버) 그 뭉치가
//   가지에서 떨어져 땅에 내려앉고, 낱잎이 우수수 흩날려 땅에 쌓임. 나무는 점점 앙상해짐(다시 들어오면 처음부터). 뭉치 drop.goal개 → 도장.
//   주인공 나무만 (밭 작은 나무는 안 떨어짐). 등불은 없앰 (모델·빛·도장 번짐·등장 ④ 단계).
//   (배치 12, 사용자 2026-12-12 피드백) 도장 2초 뒤 주인공에서 바깥으로 물결: 밭 작은 나무가 차례로 1.3배 커진 뒤 잎 뭉치가 바람에 날아가 앙상해짐.
// 빛 = 흐린 회색 (공용 빛). 채도는 빠진 채 (reveal.color만큼만 제 색 — 검은 실루엣 금지).
// 착지 (피드백 2라운드, 사용자 2026-12-10 ★): 3월 끝 모습(이랑에 새싹 · 봄 초록 땅)에서 시작 → onEnter 뒤 intro.dur 초에 4월 모습 →
//   그다음 인터랙션. 변화 중 잎 뭉치를 스치거나 누르면 남은 변화를 빨리감기(skip, 배치 10 — 서서히).
//   (피드백 3라운드 ★ "공허함 = 희망차게 자라던 것이 조용히 비어 가는 것") 단계: 새싹이 가라앉고 곧은 초록 어린 나무가 자람 → 머무름 →
//   잎이 차례로 마르고 나무가 기울고 마른 뭉치가 떨어짐 · 땅·하늘이 회색 · 채도가 빠짐 → 벌레 길·균열이 드러남(배치 9: 등불 대신).
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m04.js (ctx.config.stages[4])
import { buildStage } from './_stage.js';
import {
  barkMaterial, createBranches, treeSkeleton, treeAt, tipSpots, leafClumpGeometry, clumpLeafPoint, patchClumpNormal,
  fieldSpots, fieldMatrices, mergeClumps, loadSeed, bakeSprout, fieldGrowBranches, fieldGrowUniforms, fieldGrowDepth,
  patchFieldGrow, clumpTrackChain, segParam, fieldLag,
} from './_tree.js';
import { ramp, tuftIntro, envIntro } from './_intro1.js';
import { mulberry32 } from '../src/algo/noise.js';

export const month = 4;
export const assets = ['models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

// ---------- 드러남 (잎·가지·벌레·땅 공통 uniform) ----------
// (배치 9) 등불 빛 반경 대신 무대 전체 한 값: uShow = 벌레 길·균열·벌레가 보이는 정도 (늘 보이되 조금 흐리게) ·
//   uColK = 채도 빠진 회색 → 제 색 몫 (공허함 — 거의 회색)
const REVEAL_PARS = /* glsl */`
  uniform float uShow, uColK, uDesat, uDim, uHoleK;`;
// (배치 8) 마른 잎 뭉치 바람: 뭉치마다 위상 다르게 (인스턴스 자리 해시 + 밭 나무는 템플릿 안 뭉치 자리 aT3) 흔들림 + 잎 떨림.
//   변위는 월드 단위(uWindDir) → 인스턴스 회전·배율을 되돌려 로컬로. project_vertex 바로 앞 (자람·드러남 패치 뒤). WK = 세기 배 식
const WIND_PARS = /* glsl */`
  uniform vec4 uWind; uniform vec3 uWindDir; uniform float uWindT;`;
const windVert = (WK, PH) => /* glsl */`
  #ifdef USE_INSTANCING
  { vec3 ip = instanceMatrix[3].xyz;
    float ph = dot(ip, vec3(1.7, 0.6, 2.3)) + ${PH};
    float wt = uWindT * uWind.z;
    float sw = sin(wt + ph) + 0.45 * sin(wt * 2.3 + ph * 1.9) + 0.25 * sin(wt * 0.37 + ph * 0.5);
    float fl = sin(wt * 4.1 + dot(transformed, vec3(4.1, 3.3, 5.7)) + ph);
    vec3 dW = (uWindDir * (sw * uWind.x + fl * uWind.y * 0.5) + vec3(0.0, fl * uWind.y, 0.0)) * (${WK});
    mat3 im = mat3(instanceMatrix);
    transformed += (transpose(im) * dW) / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
  }
  #endif`;
/** 재질(또는 깊이 재질) 셰이더에 바람 덧붙임 — kind 'leaf'(주인공 뭉치: 인스턴스 aWind 0 = 떨어진 뭉치) | 'field'(밭 나무 뭉치: 템플릿 안 aT3로 위상) */
function patchWind(sh, U, kind) {
  Object.assign(sh.uniforms, U);
  const field = kind === 'field';
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${WIND_PARS}\n${field ? '' : 'attribute float aWind;'}`)
    .replace('#include <project_vertex>', `${windVert(field ? 'uWind.w' : 'aWind', field ? 'dot(aT3, vec3(2.9, 1.3, 3.7))' : '0.0')}\n#include <project_vertex>`);
}

// ---------- (배치 12, 사용자 2026-12-12 피드백) 도장 뒤 밭 나무 물결 — 다 커진 그루의 잎 뭉치가 바람에 날아감 ----------
//   밭 잎 뭉치 템플릿(mergeClumps)의 정점마다 aT3 = 그 뭉치 끝 자리(가운데) → 뭉치마다 해시로 늦음·돎·방향을 다르게.
//   aFly = 그루가 날리기 시작하는 시각 (물결 시계 uFlyT 기준, 인스턴스) · 변위는 월드(uFlyDir 바람 · 위 · uFlySide 소용돌이) → 인스턴스 회전·배율을
//   되돌려 로컬로 (windVert와 같은 식). 뭉치는 제 가운데 둘레로 돌며 작아짐 + 색 단계에서 흩어지듯 디더 discard (불투명 그대로)
//   project_vertex 바로 앞 = 자람(_tree.js patchFieldGrow) · 바람 패치 뒤. fieldG()·uFScale0/1 = patchFieldGrow 것을 씀
const FLY_PARS = /* glsl */`
  uniform float uFlyBase, uFlySpeed;   // (배치 13) aFly 속성 대신 계산 — 속성이 16칸을 넘으면 잎 재질이 안 그려짐 (4월 밭 잎이 안 보이던 원인)
  uniform float uFlyT, uFlyDur, uFlyStag;
  uniform vec3 uFlyDir, uFlySide; uniform vec4 uFlyMove;`;
const flyVert = (vary) => /* glsl */`
  ${vary ? 'vFlyA = 1.0;' : ''}
  #ifdef USE_INSTANCING
  { float aFly = uFlyBase + length(instanceMatrix[3].xz) / uFlySpeed;   // 그루 날림 시작 = 늦음 + 주인공(원점)에서 거리 / 속도 + 자람 (CPU fWaveT0 + FF.grow와 같은 식)
    float fh = fract(sin(dot(aT3, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float fh2 = fract(fh * 7.13 + 0.37);
    float fk = clamp((uFlyT - aFly - fh * uFlyStag) / uFlyDur, 0.0, 1.0);
    ${vary ? 'vFlyA = 1.0 - smoothstep(0.45, 1.0, fk);' : ''}
    if (fk > 0.0) {
      vec3 fc = aT3 * mix(uFScale0, uFScale1, fieldG());
      vec3 fax = normalize(vec3(fh - 0.5, 0.7, fh2 - 0.5));
      float fan = uFlyMove.w * fk * (0.6 + 0.8 * fh) * (fh2 < 0.5 ? -1.0 : 1.0);
      vec3 fd = transformed - fc;
      fd = fd * cos(fan) + cross(fax, fd) * sin(fan) + fax * dot(fax, fd) * (1.0 - cos(fan));
      fd *= 1.0 - smoothstep(0.25, 1.0, fk);
      float fsw = sin(fk * 8.0 + fh * 6.2832) * sin(fk * 3.1416) * uFlyMove.z;
      vec3 fW = uFlyDir * (uFlyMove.x * fk * fk * (0.7 + 0.6 * fh2)) + vec3(0.0, uFlyMove.y * fk * (0.6 + 0.8 * fh), 0.0) + uFlySide * fsw;
      mat3 fim = mat3(instanceMatrix);
      transformed = fc + fd + (transpose(fim) * fW) / vec3(dot(fim[0], fim[0]), dot(fim[1], fim[1]), dot(fim[2], fim[2]));
    }
  }
  #endif`;
const FLY_FRAG = /* glsl */`
  if (vFlyA < 0.999) {
    float fz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (fz >= vFlyA) discard;
  }`;
/** 밭 잎 뭉치 재질(또는 깊이 재질)의 onBeforeCompile 뒤에 날림을 이어 붙임 (이미 있던 패치 먼저) · 캐시 키 = 원래 + '_fly' */
function chainFly(mat, FLY, depth) {
  const ob = mat.onBeforeCompile, ok = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    ob(sh, r);
    Object.assign(sh.uniforms, FLY);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${FLY_PARS}${depth ? '' : '\nvarying float vFlyA;'}`)
      .replace('#include <project_vertex>', `${flyVert(!depth)}\n#include <project_vertex>`);
    if (!depth) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFlyA;')
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FLY_FRAG}`);
    }
  };
  mat.customProgramCacheKey = () => `${ok()}_fly`;
  return mat;
}
/** 날림 uniform (가지·잎·그림자가 같이 씀) — FF = config fieldFly */
function flyUniforms(THREE, FF) {
  const dir = new THREE.Vector3(FF.dir[0], 0, FF.dir[2]).normalize();
  return {
    uFlyT: { value: -1 }, uFlyDur: { value: FF.fly }, uFlyStag: { value: FF.stagger }, uFlyBase: { value: FF.delay + FF.grow }, uFlySpeed: { value: FF.speed },
    uFlyDir: { value: dir }, uFlySide: { value: new THREE.Vector3(-dir.z, 0, dir.x) },
    uFlyMove: { value: new THREE.Vector4(FF.dist, FF.rise, FF.swirl, FF.spin) },
  };
}

/**
 * 재질에 드러남을 덧붙임. kind = 'bark'(낱잎도) | 'leaf'(마스크 구멍·갉힌 가장자리) | 'bug' | 'crack'(균열 원판 — uShow만큼 보임)
 * 이미 있던 onBeforeCompile(잎 뭉치 법선 패치)은 먼저 부름. grow = 밭 작은 나무 자람 uniform (피드백 2라운드 — _tree.js patchFieldGrow)
 */
function revealify(mat, U, kind, grow = null) {
  mat.onBeforeCompile = (sh) => {
    if (kind === 'leaf') patchClumpNormal(sh);
    Object.assign(sh.uniforms, U);
    const leaf = kind === 'leaf', crack = kind === 'crack';
    if (crack) {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vCrackXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrackXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    }
    if (leaf) {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aTile; varying vec2 vTile; varying vec2 vLeafUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTile = aTile; vLeafUv = uv;');
    }
    let body;
    if (crack) {
      body = /* glsl */`
        float rvK = uShow;
        vec2 cq = vCrackXZ - uCrackC;
        float ck = texture2D(uCrack, cq / (2.0 * uCrackR) + 0.5).r;
        float edge = 1.0 - smoothstep(0.65, 1.0, length(cq) / uCrackR);
        diffuseColor.rgb = mix(uDry, uCrackCol, ck);
        diffuseColor.a = rvK * edge * mix(uDryA, 1.0, ck);`;
    } else {
      // (배치 8) 구멍은 드러남이 holeK → holeK + holeSoft 사이에서 가운데부터 커짐 (빛 가장자리에서 뚝 나타나지 않게) ·
      //   벌레 길 깊이감: 흐린 마스크(8탭)로 구멍 둘레를 넓게 어둡게 + 위쪽 가장자리 안쪽 그림자
      body = /* glsl */`
        float rvK = uShow;
        ${leaf ? `vec2 mUv = vTile + vLeafUv * uTileSize;
        float mk = texture2D(uMask, mUv).r;
        if (mk < 0.5 * smoothstep(uHoleK, uHoleK + uHoleSoft, rvK)) discard;
        { vec2 tx = uMaskTexel * uRim.x;                    // 마스크 r = 남은 잎 · g = 처음 잎 모양 → g − r = 파먹힌 곳 (잎 윤곽은 안 어두워짐)
          #define EATEN(o) dot(texture2D(uMask, mUv + (o)).rg, vec2(-1.0, 1.0))
          float e = EATEN(vec2(tx.x, 0.0)) + EATEN(vec2(-tx.x, 0.0)) + EATEN(vec2(0.0, tx.y)) + EATEN(vec2(0.0, -tx.y))
                  + EATEN(tx * 0.7) + EATEN(-tx * 0.7) + EATEN(vec2(tx.x, -tx.y) * 0.7) + EATEN(vec2(-tx.x, tx.y) * 0.7);
          float rim = smoothstep(0.0, 0.5, e * 0.125) * mk;
          float shd = clamp(EATEN(vec2(0.0, uMaskTexel.y * uRim.z)), 0.0, 1.0) * mk;
          #undef EATEN
          diffuseColor.rgb *= 1.0 - clamp(rim * uRim.y + shd * uRim.w, 0.0, 0.85) * rvK; }` : ''}
        { vec3 base = diffuseColor.rgb; float lum = dot(base, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(mix(base, vec3(lum), uDesat) * uDim, base, uColK); }`;
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${REVEAL_PARS}
        ${leaf ? 'varying vec2 vTile; varying vec2 vLeafUv; uniform sampler2D uMask; uniform vec2 uTileSize, uMaskTexel; uniform vec4 uRim; uniform float uHoleSoft;' : ''}
        ${crack ? 'varying vec2 vCrackXZ; uniform sampler2D uCrack; uniform vec2 uCrackC; uniform float uCrackR, uDryA; uniform vec3 uDry, uCrackCol;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
    if (grow) patchFieldGrow(sh, grow, leaf ? 'clump' : 'bark');   // 마지막에 → begin_vertex·color_fragment 바로 뒤 (드러남보다 먼저)
    if (leaf) patchWind(sh, U, grow ? 'field' : 'leaf');             // (배치 8) project_vertex 바로 앞 = 자람 뒤
  };
  mat.customProgramCacheKey = () => `m04_${kind}${grow ? '_grow' : ''}_b9`;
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
  const OT = S.oneTree, TR = S.tree, CL = S.clumps, B = S.bugs, K = S.cracks, RV = S.reveal, DR = S.drop, FT = S.fieldTrees, IN = S.intro, FF = S.fieldFly;
  const WD = S.wind;                                        // (배치 8) 마른 잎 뭉치 바람
  const rand = mulberry32(404);
  const frand = mulberry32(FT.seed);                        // 밭 작은 나무 (주인공 rand 순서를 바꾸지 않게 따로)

  // ---------- 땅 (4월: 울퉁불퉁 묵은 밭 + 잡초) — 나무 둘레 잡초만 비움 ----------
  const clear = [{ x: 0, z: 0, r: S.clear.r }];
  // (피드백 3라운드) 먼 나무 수관·빛도 3월 → 4월 (공용 opt-in) — 섞는 시점은 무대가 envIntro로 '비어 감' 단계에 맞춤
  const st = buildStage(ctx, { land: { ...S.land, clear }, light: { light: S.light }, intro: { dur: IN.dur, crowns: true, lights: true } });
  const { scene, land } = st;
  const C = S.camera;

  // 밭 작은 나무 자리 (피드백 1라운드): 이랑 꼭대기 · 주인공 둘레·카메라 앞 부채꼴 비움
  const fSpots = fieldSpots(land, {
    count: FT.count, seed: FT.seed, rMin: FT.rMin, rMax: FT.rMax, minDist: FT.minDist, maskMin: FT.maskMin,
    view: { ...FT.view, from: [C.position[0], C.position[2]], to: [C.target[0], C.target[2]] },
  });
  const fParts = [];                                        // (피드백 3라운드) 그루마다 방위·기울기 따로 — 곧게 자라다 '비어 감'에 기움
  const fMats = fieldMatrices(THREE, fSpots, { scale: FT.scale, tilt: FT.tilt, sink: FT.sink, seed: FT.seed + 1, parts: fParts });
  // (배치 12) 도장 뒤 물결: 그루마다 커지기 시작하는 시각 (도장 뒤 s) = delay + 주인공(원점)에서 거리 / speed · 날림 시작 = 그 뒤 grow초
  const fWaveT0 = Float32Array.from(fSpots, (sp) => FF.delay + Math.hypot(sp.x, sp.z) / FF.speed);
  const fFlyAt = Float32Array.from(fWaveT0, (t0) => t0 + FF.grow);
  const fBig = new Float32Array(fSpots.length).fill(1);    // 그루마다 지금 배율 배 (1 → FF.scale) — setFieldTilt가 곱함
  const waveEnd = Math.max(0, ...fFlyAt) + FF.stagger + FF.fly + 0.5;
  const FLY = flyUniforms(THREE, FF);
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
    uShow: { value: 0 }, uColK: { value: RV.color },        // (배치 9) 등불 대신 무대 전체 한 값 — 착지 땐 0, 비어 감 끝에 RV.show
    uDesat: { value: RV.desat }, uDim: { value: RV.dim }, uHoleK: { value: RV.holeK },
    // (배치 8) 구멍 서서히 · 벌레 길 깊이 · 바람
    uHoleSoft: { value: RV.holeSoft },
    uRim: { value: new THREE.Vector4(RV.rim.r, RV.rim.k, RV.rim.shadow, RV.rim.shadowK) },
    uWind: { value: new THREE.Vector4(WD.amp, WD.flutter, WD.speed, WD.field) },
    uWindDir: { value: new THREE.Vector3(...WD.dir).normalize() },
    uWindT: { value: 0 },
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
  const cState = new Uint8Array(NH);                        // (배치 9) 달린 뭉치: 0 달림 · 1 떨어지는 중 · 2 땅에 내려앉음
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
  const mask = new Uint8Array(MW * MH * 2);                // (배치 8) r = 남은 잎 · g = 처음 잎 모양 (벌레 길 가장자리 깊이감)
  const maskTex = new THREE.DataTexture(mask, MW, MH, THREE.RGFormat, THREE.UnsignedByteType);
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.minFilter = THREE.LinearFilter;
  const cellOrigin = (c, j) => [(c % AC) * TW + (j % CL.cols) * cellW, Math.floor(c / AC) * TH + (Math.floor(j / CL.cols) % CL.rows) * cellH];
  function carve(c, j, x, y, r) {        // 칸 안 (x, y) px에 반지름 r 구멍
    const [ox, oy] = cellOrigin(c, j);
    let hit = false;
    for (let py = Math.max(0, Math.floor(y - r)); py <= Math.min(cellH - 1, Math.ceil(y + r)); py++) {
      for (let px = Math.max(0, Math.floor(x - r)); px <= Math.min(cellW - 1, Math.ceil(x + r)); px++) {
        if ((px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 > r * r) continue;
        const k = ((oy + py) * MW + ox + px) * 2;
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
        const k = ((oy + y) * MW + ox + x) * 2;
        mask[k] = mask[k + 1] = inLeaf((x + 0.5) / cellW, (y + 0.5) / cellH) ? 255 : 0;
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
  U.uMaskTexel = { value: new THREE.Vector2(1 / MW, 1 / MH) };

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
  // (배치 8) 바람 세기: 가지에 달린 뭉치 1 · 땅에 떨어진 뭉치 0 (떨어지는 동안은 행렬이 움직임)
  const windAttr = new Float32Array(NC);
  for (let c = 0; c < NH; c++) windAttr[c] = 1;
  clumpGeo.setAttribute('aWind', new THREE.InstancedBufferAttribute(windAttr, 1));
  {                                                         // 그림자도 같이 흔들림 (기본 깊이 재질 대신)
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = (sh) => patchWind(sh, U, 'leaf');
    d.customProgramCacheKey = () => 'm04_clump_wind_depth';
    clumps.customDepthMaterial = d;
  }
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
    chainFly(fLeafMat, FLY, false);                          // (배치 12) 도장 뒤 잎 뭉치 날림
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
      if (kind === 'clump') {                               // (배치 8) 그림자도 바람
        const d = im.customDepthMaterial, ob = d.onBeforeCompile;
        d.onBeforeCompile = (sh, r) => { ob(sh, r); patchWind(sh, U, 'field'); };
        d.customProgramCacheKey = () => 'm04_field_clump_wind_depth';
        chainFly(d, FLY, true);                             // (배치 12) 그림자도 같이 날아감
      }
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
  function hop(b) {                       // 아직 남은 달린 뭉치의 아무 잎으로 옮겨 감 (배치 9: 떨어진 뭉치 빼고 — 다 떨어지면 숨음)
    const left = [];
    for (let c = 0; c < NH; c++) if (!cState[c]) left.push(c);
    b.gone = left.length === 0;
    b.c = left.length ? left[Math.floor(rand() * left.length)] : 0;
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

  // ---------- 낱잎 (배치 9 — 스친 뭉치에서 우수수 흩날려 땅에 쌓임) ----------
  //   잎 한 장 = 뭉치 잎과 같은 접힌 잎 모양(종이 조각 아님), 색 = 떨어진 뭉치 색. 풀(pool) DR.leaf.pool장 — 다 쓰면 가장 오래 쌓인 잎부터 다시 씀
  const LF = DR.leaf;
  const leafOneGeo = leafClumpGeometry(THREE, { leaves: 1, cols: 1, rows: 1, fold: CL.fold, shell: 0, seed: 47 });
  leafOneGeo.deleteAttribute('uv');
  leafOneGeo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...leafOneGeo.userData.leaves[0].normal), new THREE.Vector3(0, 1, 0)));   // 잎 면 = +Y
  leafOneGeo.computeVertexNormals();
  leafOneGeo.getAttribute('color').array.fill(1);
  const looseMat = revealify(new THREE.MeshStandardMaterial({
    name: 'm04_loose_leaf', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
  }), U, 'bark');
  const loose = new THREE.InstancedMesh(leafOneGeo, looseMat, LF.pool);
  loose.name = 'm04_loose_leaves';
  loose.raycast = () => {};
  loose.frustumCulled = false;
  loose.castShadow = false;
  loose.receiveShadow = true;
  {
    const z0 = new THREE.Matrix4().makeScale(0, 0, 0), c0 = new THREE.Color(1, 1, 1);
    for (let k = 0; k < LF.pool; k++) { loose.setMatrixAt(k, z0); loose.setColorAt(k, c0); }
  }
  scene.add(loose);
  // 낱잎 상태 (typed): 자리 · 옆 속도 · 낙하 속도 · 흔들림(폭·빠르기·위상) · 돌기 축·빠르기 · 크기 · 땅 높이 · 0 빈 / 1 떨어짐 / 2 쌓임 · 쌓인 차례
  const lP = new Float32Array(LF.pool * 3), lV = new Float32Array(LF.pool * 2), lFall = new Float32Array(LF.pool);
  const lSway = new Float32Array(LF.pool * 3), lAxis = new Float32Array(LF.pool * 3), lSpin = new Float32Array(LF.pool);
  const lSize = new Float32Array(LF.pool), lGround = new Float32Array(LF.pool), lT = new Float32Array(LF.pool);
  const lState = new Uint8Array(LF.pool), lAge = new Float64Array(LF.pool);
  let lNext = 0, lOrder = 0;
  const drand = mulberry32(4949);                           // 떨어짐 무작위 (주인공 rand 순서 그대로)

  // ---------- 이전 달 → 이 달 (피드백 2라운드 착지 · 3라운드 단계, 사용자 2026-12-10 ★): 3월 끝 → 4월 ----------
  // 착지 = 3월 끝 모습: 주인공 자리 새싹 하나 + 밭 작은 나무 자리마다 새싹(3월 m03_sprout 끝 모양을 구운 대역) · 봄 초록 땅.
  // 단계 (intro.raw = 시간 비례, IN.dur 초 — 한 번에 하나씩, 3라운드 "희망차게 자라던 것이 조용히 비어 가는 것"):
  //   ① 자람 IN.grow: 새싹이 땅으로 가라앉고 같은 자리에서 곧은 초록 어린 나무가 자람 (주인공 CPU treeAt · 밭 셰이더) — 3월 땅·하늘·채도 그대로
  //   ② 머무름  ③ 비어 감 IN.wither: 뭉치마다 차례로 잎이 마름 · 껍질 마름 · 나무가 기움 · 마른 뭉치가 가지에서 떨어져 내려앉음 · 잡초가 돋음 ·
  //      땅·하늘·빛·먼 나무 3월 → 4월(envIntro) · 채도가 빠짐  ④ (배치 9) 벌레 길·균열·벌레가 드러남 IN.show (등불 대신)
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
  function setFieldTilt(k, force = false) {
    if (!fBark || (k === lastTilt && !force)) return;
    lastTilt = k;
    fParts.forEach((P, i) => {
      _iq.copy(_iI).slerp(P.tilt, k).multiply(P.yaw);
      _im.compose(P.p, _iq, _is.setScalar(P.s * fBig[i]));   // (배치 12) 도장 뒤 물결 배율 (밑동 기준)
      fBark.setMatrixAt(i, _im);
      fLeaf.setMatrixAt(i, _im);
    });
    fBark.instanceMatrix.needsUpdate = true;
    fLeaf.instanceMatrix.needsUpdate = true;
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
      U.uShow.value = RV.show;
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
    // 채도가 빠짐 (흐린 회색 — 처음엔 제 색)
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
    // ④ (배치 9) 벌레 길·균열·벌레가 드러남 (등불 대신)
    U.uShow.value = RV.show * ease(ramp(r, IN.show));
  }
  applyIntro(0);
  if (sproutField) sproutField.computeBoundingSphere();

  // ---------- 상태 ----------
  let alive = true, stamped = false, dropped = 0;
  let maskDirty = false, maskClock = 0, windT = 0;
  const _p = new THREE.Vector3();
  // (배치 9) 떨어지는 뭉치 = { c, t, dur, from(p·q·s), to(p·q·s), side, swayA, spinAx, spin }
  const falls = [];
  function hint() {
    if (dropped >= DR.goal) ctx.ui.setHint(`마른 잎 뭉치를 ${DR.goal}개 떨어뜨렸습니다. (${DR.goal} / ${DR.goal})`);
    else ctx.ui.setHint(`마른 잎이 우수수 떨어집니다. (${dropped} / ${DR.goal})`);
  }
  /** 광선이 스친 달린 뭉치들 (가까운 순, 최대 DR.perMove) — 뭉치 반지름 + DR.brush 안 */
  const _cc = new THREE.Vector3(), _cs = new THREE.Vector3(), _cq = new THREE.Quaternion(), _pm = new THREE.Matrix4();
  function pickClumps(ray) {
    const hits = [];
    for (let c = 0; c < NH; c++) {
      if (cState[c]) continue;
      clumps.getMatrixAt(c, _pm).decompose(_cc, _cq, _cs);   // 지금 보이는 자리 (변화 중엔 자라는 가지 위 — clumpM은 끝 자리)
      if (_cs.x < 0.05) continue;                             // 아직 안 돋은 뭉치
      const r = Math.max(_cs.x, _cs.z) * DR.reach + DR.brush;
      if (ray.distanceSqToPoint(_cc) > r * r) continue;
      hits.push([ray.origin.distanceToSquared(_cc), c]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    return hits.slice(0, DR.perMove).map((h) => h[1]);
  }
  /** 낱잎 n장을 뭉치 c 둘레에서 흩날림 (색 = 뭉치 색, 조금씩 다르게) */
  const _lc = new THREE.Color();
  function burst(c, n) {
    clumpM[c].decompose(_cc, _cq, _cs);
    const R = Math.max(_cs.x, _cs.z) * 0.8;
    const ca = clumps.instanceColor.array;
    for (let k = 0; k < n; k++) {
      let i = lNext;
      // 빈 칸 → 아니면 가장 오래 쌓인 잎 (떨어지는 잎은 건드리지 않음)
      for (let tries = 0; tries < LF.pool && lState[i] === 1; tries++) i = (i + 1) % LF.pool;
      if (lState[i] === 1) return;
      if (lState[i] === 2) {
        let old = i, oa = Infinity;
        for (let j = 0; j < LF.pool; j++) { if (lState[j] === 0) { old = j; break; } if (lState[j] === 2 && lAge[j] < oa) { oa = lAge[j]; old = j; } }
        i = old;
      }
      lNext = (i + 1) % LF.pool;
      const a = drand() * Math.PI * 2, rr = R * Math.sqrt(drand()), up = (drand() - 0.3) * R;
      lP[i * 3] = _cc.x + Math.cos(a) * rr; lP[i * 3 + 1] = _cc.y + up; lP[i * 3 + 2] = _cc.z + Math.sin(a) * rr;
      const sp = lerp(LF.spread[0], LF.spread[1], drand());
      lV[i * 2] = Math.cos(a) * sp; lV[i * 2 + 1] = Math.sin(a) * sp;
      lFall[i] = lerp(LF.fallSpeed[0], LF.fallSpeed[1], drand());
      lSway[i * 3] = lerp(LF.sway[0], LF.sway[1], drand()); lSway[i * 3 + 1] = lerp(LF.swayHz[0], LF.swayHz[1], drand()) * Math.PI * 2; lSway[i * 3 + 2] = drand() * Math.PI * 2;
      _ip.set(drand() - 0.5, drand() - 0.5, drand() - 0.5).normalize();
      _ip.toArray(lAxis, i * 3);
      lSpin[i] = lerp(LF.spin[0], LF.spin[1], drand());
      lSize[i] = lerp(LF.size[0], LF.size[1], drand());
      lT[i] = drand() * 10;
      lGround[i] = 0;
      lState[i] = 1;
      _lc.setRGB(ca[c * 3], ca[c * 3 + 1], ca[c * 3 + 2]).offsetHSL((drand() - 0.5) * 0.02, 0, (drand() - 0.5) * LF.jitter)
        .multiplyScalar(lerp(LF.tone[0], LF.tone[1], drand()));   // 뭉치 잎은 정점 AO(0.5~1)·기울어 빛을 덜 받음 → 낱잎도 그만큼 어둡게
      loose.setColorAt(i, _lc);
    }
    loose.instanceColor.needsUpdate = true;
  }
  /** 낱잎 움직임: 옆으로 흔들리며 천천히 떨어지고 돎 → 땅에 닿으면 납작하게 쌓임 */
  const _lq = new THREE.Quaternion(), _la = new THREE.Vector3(), _le = new THREE.Euler();
  function stepLeaves(dt) {
    let moved = false;
    for (let i = 0; i < LF.pool; i++) {
      if (lState[i] !== 1) continue;
      moved = true;
      lT[i] += dt;
      const t = lT[i], damp1 = Math.exp(-LF.drag * dt);
      lV[i * 2] *= damp1; lV[i * 2 + 1] *= damp1;
      const sw = Math.cos(t * lSway[i * 3 + 1] + lSway[i * 3 + 2]) * lSway[i * 3] * lSway[i * 3 + 1];   // 흔들림 속도 (자리 = 폭 × sin)
      const x = lP[i * 3] + (lV[i * 2] + sw * 0.8) * dt, z = lP[i * 3 + 2] + (lV[i * 2 + 1] + sw * 0.35) * dt;
      // 흔들림 끝(옆으로 크게 갈 때) 조금 덜 떨어짐 — 잎이 미끄러지듯
      const y = lP[i * 3 + 1] - lFall[i] * (1 - 0.45 * Math.abs(Math.sin(t * lSway[i * 3 + 1] + lSway[i * 3 + 2]))) * dt;
      lP[i * 3] = x; lP[i * 3 + 2] = z;
      const gy = land.heightAt(x, z) + 0.015;
      _la.fromArray(lAxis, i * 3);
      if (y <= gy) {
        lP[i * 3 + 1] = gy;
        lState[i] = 2;
        lAge[i] = ++lOrder;
        _le.set((drand() - 0.5) * 0.35, drand() * Math.PI * 2, (drand() - 0.5) * 0.35, 'YXZ');   // 잎 면(+Y, 접힘 위)이 하늘로 — 납작
        _lq.setFromEuler(_le);
        loose.setMatrixAt(i, _im.compose(_ip.set(x, gy, z), _lq, _is.setScalar(lSize[i])));
        continue;
      }
      lP[i * 3 + 1] = y;
      _lq.setFromAxisAngle(_la, t * lSpin[i]);
      loose.setMatrixAt(i, _im.compose(_ip.set(x, y, z), _lq, _is.setScalar(lSize[i])));
    }
    if (moved) loose.instanceMatrix.needsUpdate = true;
  }
  /** 달린 뭉치 c를 떨어뜨림: 가지에서 떨어져 옆으로 흔들리며 땅에 납작하게 내려앉음 + 낱잎 우수수 */
  function dropClump(c) {
    cState[c] = 1;
    windAttr[c] = 0;                                         // 바람 흔들림 끔 (행렬이 움직임)
    clumpGeo.getAttribute('aWind').needsUpdate = true;
    const from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
    clumpM[c].decompose(from.p, from.q, from.s);
    const side = drand() * Math.PI * 2, dist = lerp(DR.fall.drift[0], DR.fall.drift[1], drand());
    const tx = from.p.x + Math.cos(side) * dist, tz = from.p.z + Math.sin(side) * dist;
    const to = {
      p: new THREE.Vector3(tx, land.heightAt(tx, tz) + from.s.y * CL.fallenFlat * 0.45, tz),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler((drand() - 0.5) * 0.3, drand() * Math.PI * 2, (drand() - 0.5) * 0.3)),
      s: new THREE.Vector3(from.s.x * 1.15, from.s.y * CL.fallenFlat, from.s.z * 1.15),
    };
    const h = Math.max(0.2, from.p.y - to.p.y);
    const dur = THREE.MathUtils.clamp(h / DR.fall.speed, DR.fall.min, DR.fall.max);
    const spinAx = new THREE.Vector3(drand() - 0.5, 0.3, drand() - 0.5).normalize();
    falls.push({ c, t: 0, dur, from, to, side, swayA: DR.fall.sway * (0.6 + drand() * 0.8), spinAx, spin: DR.fall.spin * (drand() < 0.5 ? -1 : 1) });
    burst(c, Math.round(lerp(DR.burst[0], DR.burst[1], drand())));
    for (const b of bugs) if (b.c === c) hop(b);            // 그 뭉치 위 벌레는 남은 달린 뭉치로 옮겨 감
    dropped++;
    hint();
    if (!stamped && dropped >= DR.goal && alive) { stamped = true; ctx.ui.stamp(); startWave(); }   // 같은 프레임 (+ 공용 stampBeat)
  }
  // (배치 12, 사용자 2026-12-12 피드백) 도장 뒤 밭 나무 물결: FF.delay초 뒤 주인공에서 거리 차례로 그루마다 FF.grow초에 배율 × FF.scale
  //   (CPU 인스턴스 행렬 — 가지·잎 같이) → 다 커진 그루부터 잎 뭉치가 바람에 날아감 (셰이더 uFlyT). 한 번 시작하면 이 무대 동안 그대로 (되돌리지 않음)
  let waveT = -1, waveGrown = false;
  function startWave() {
    if (waveT >= 0 || !fLeaf) return;
    waveT = 0;
    fLeaf.frustumCulled = false;                            // 날아간 뭉치가 경계 구 밖으로 — 잘리지 않게
  }
  function stepWave(dt) {
    if (waveT < 0) return;
    waveT = Math.min(waveT + dt, waveEnd);
    FLY.uFlyT.value = waveT;
    if (waveGrown) return;
    let all = true;
    for (let i = 0; i < fBig.length; i++) {
      const k = ease(clamp01((waveT - fWaveT0[i]) / FF.grow));
      fBig[i] = lerp(1, FF.scale, k);
      if (k < 1) all = false;
    }
    setFieldTilt(lastTilt < 0 ? 1 : lastTilt, true);
    fBark.computeBoundingSphere();
    fLeaf.computeBoundingSphere();
    waveGrown = all;
  }
  const _fq = new THREE.Quaternion();
  function stepFalls(dt) {
    if (!falls.length) return;
    for (let k = falls.length - 1; k >= 0; k--) {
      const f = falls[k];
      f.t += dt;
      const u = clamp01(f.t / f.dur);
      const yk = u * u * (1.6 - 0.6 * u);                     // 처음엔 천천히 → 빨라짐 (끝은 조금 늦춤 — 내려앉음)
      _ip.lerpVectors(f.from.p, f.to.p, u);
      _ip.y = lerp(f.from.p.y, f.to.p.y, yk);
      const sw = Math.sin(u * Math.PI * 2.2) * f.swayA * Math.sin(u * Math.PI);
      _ip.x += Math.cos(f.side + 1.57) * sw; _ip.z += Math.sin(f.side + 1.57) * sw;
      _iq.copy(f.from.q).slerp(f.to.q, ease(u));
      _fq.setFromAxisAngle(f.spinAx, f.spin * Math.sin(u * Math.PI) * 0.6);
      _iq.premultiply(_fq);
      _is.lerpVectors(f.from.s, f.to.s, ease(u));
      clumps.setMatrixAt(f.c, _im.compose(_ip, _iq, _is));
      if (u >= 1) {
        cState[f.c] = 2;
        clumpM[f.c].copy(_im);
        falls.splice(k, 1);
        clumps.computeBoundingSphere();
      }
    }
    clumps.instanceMatrix.needsUpdate = true;
  }

  // 벌레 자리: 뭉치 행렬 × 잎 위 (u, v), 방향 = 걸음 방향, 위 = 잎 법선
  const _m = new THREE.Matrix4(), _bm = new THREE.Matrix4(), _s = new THREE.Vector3();
  const _f = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _q = new THREE.Quaternion();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  /** (배치 8) 셰이더 windVert의 큰 흔들림과 같은 값 (잎 떨림은 뺌) — 달린 뭉치 위 벌레가 잎과 같이 흔들림 */
  function windAt(c, out) {
    out.set(0, 0, 0);
    if (c >= NH) return out;
    const e = clumpM[c].elements;
    const ph = e[12] * 1.7 + e[13] * 0.6 + e[14] * 2.3, wt = windT * WD.speed;
    const sw = Math.sin(wt + ph) + 0.45 * Math.sin(wt * 2.3 + ph * 1.9) + 0.25 * Math.sin(wt * 0.37 + ph * 0.5);
    return out.copy(U.uWindDir.value).multiplyScalar(sw * WD.amp);
  }
  const _w = new THREE.Vector3();
  function placeBug(k, b, show) {
    if (show <= 0.02) { bugMesh.setMatrixAt(k, ZERO); return; }
    const fr = frames[b.j];
    const lp = clumpLeafPoint(fr, b.x / cellW, b.y / cellH, 0.015);
    const M = clumpM[b.c];
    _p.fromArray(lp).applyMatrix4(M).add(windAt(b.c, _w));
    const dx = Math.cos(b.a) * fr.wid / cellW, dy = Math.sin(b.a) * fr.len / cellH;
    _f.set(fr.across[0] * dx + fr.along[0] * dy, fr.across[1] * dx + fr.along[1] * dy, fr.across[2] * dx + fr.along[2] * dy).transformDirection(M);
    _n.fromArray(fr.normal).transformDirection(M);
    _x.crossVectors(_n, _f).normalize();
    _f.crossVectors(_x, _n).normalize();
    _bm.makeBasis(_x, _n, _f);
    _q.setFromRotationMatrix(_bm);
    _m.compose(_p, _q, _s.set(B.size[1], B.size[2], B.size[0]).multiplyScalar(show));   // 등장 끝에 서서히 (뚝 나타나지 않게)
    bugMesh.setMatrixAt(k, _m);
  }

  function stepBugs(dt) {
    const sdt = dt * S.timeScale;
    const turnP = Math.min(1, sdt * B.turn);
    const show = THREE.MathUtils.smoothstep(U.uShow.value, RV.bugShow[0], RV.bugShow[1]);   // (배치 9) 늘 보임 — 등장 끝에 서서히
    bugs.forEach((b, k) => {
      if (b.gone) { placeBug(k, b, 0); return; }
      const dist = B.speed * cellH * sdt * B.k;             // (배치 9) 속도 일정 (등불 빛 없음)
      b.life += sdt;
      if (!walk(b, dist, turnP) || b.life > 40) { hop(b); placeBug(k, b, 0); return; }
      if (Math.hypot(b.x - b.cx, b.y - b.cy) > 0.7) {
        b.cx = b.x; b.cy = b.y;
        if (carve(b.c, b.j, b.x, b.y, B.bite)) maskDirty = true;
      }
      placeBug(k, b, show);
    });
    bugMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) — next = 아직 달린 뭉치 하나의 월드 자리 (스칠 곳) */
    get poster() {
      let next = null;
      for (let c = 0; c < NH && !next; c++) if (!cState[c]) { clumpM[c].decompose(_cc, _cq, _cs); next = _cc.toArray(); }
      return { dropped, goal: DR.goal, falling: falls.length, stamped, next };
    },
    camera: {
      pose: { position: [...C.position], target: [...C.target] },
      orbit: { ...C.orbit },
    },
    intro,
    update(dt, t) {
      const end = ctx.perf.time('m04');
      intro.update(dt);
      if (intro.raw !== introApplied) { applyIntro(intro.raw); introApplied = intro.raw; }
      const live = intro.done;                              // 변화 중: 벌레 멈춤
      windT += dt;
      U.uWindT.value = windT;
      if (live) stepBugs(dt);
      stepFalls(dt);
      stepLeaves(dt);
      stepWave(dt);
      maskClock -= dt;
      if (maskDirty && maskClock <= 0) { maskTex.needsUpdate = true; maskDirty = false; maskClock = 1 / B.uploadHz; }
      end();
    },
    onEnter() { intro.start(); },
    onExit() {
      alive = false;            // 이탈: 도장·안내 약속 무시 — 장면은 hide()에서 dispose
    },
    onPointer(ev) {
      const down = ev.type === 'down' && ev.button === 0;
      if (ev.type !== 'move' && !down) return;
      const hits = pickClumps(ev.ray);
      // 변화 중: 잎 뭉치를 스치거나 누르면 남은 변화를 빨리감기 (배치 10 — 한 번에 바뀌지 않게, 1.2 s). 다 자란 뒤부터 잎이 떨어짐
      if (!intro.done) {
        if (hits.length || down) intro.skip();
        return;
      }
      if (!alive) return;
      for (const c of hits) dropClump(c);
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      maskTex.dispose();        // onBeforeCompile uniform 텍스처는 추적기가 못 봄
      crackTex.dispose();
      leafOneGeo.dispose();
      fieldExtra.forEach((m) => m.dispose());
      clumps.customDepthMaterial.dispose();
      st.dispose();
    },
  };
}
