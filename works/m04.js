// 4월 공허함 — 돌보지 못한 어린 나무. 설계 = .claude/skills/design-works/m04.md §배치 3 재기획 (1학기 한 그루 이야기 둘째 장)
// 3월 씨앗이 자란 왜소한 나무 한 그루가 밭 가운데. 주 L-System(#09) = 3월 뿌리와 같은 문법의 덜 자란 2세대(듬성, 한쪽으로 기움),
//   나무껍질·잎 = 공용 _tree.js. 잎 300장(인스턴싱): 대부분 마르거나 죽은 색, 1/4은 나무 밑에 떨어져 있음.
// 보조 Random Walk(#44): 벌레가 잎 위를 무작위로 걸으며 지나간 자리를 파먹음 — 잎마다 알파 마스크 칸(아틀라스)에 길이 새겨져 구멍이 됨.
// 나무 둘레 = 물을 안 줘서 갈라진 흙(Voronoi 장식), 밭 나머지 = 빈 고랑·흩어진 마른 잎. 모든 움직임 0.3배.
// 랜턴 두 개(팀원과 나)가 나무 양옆: 호버하면 그 빛 둘레만 죽은 잎·벌레 구멍·갈라진 땅이 선명(셰이더 마스크), 떼면 어두워짐.
// 시간이 갈수록 랜턴이 피곤해져 약해짐. 두 랜턴을 차례로 다 켜 보면 도장. focus = 랜턴이 약하게 숨 쉬고 마른 잎 몇 장이 떨어짐.
import {
  glowSprite, part, ownMaterials, materialsByName, tagged, disposeTree, damp, clamp01,
} from './_lib_d.js';
import {
  barkMaterial, leafMaterial, createBranches, createLeaves, lsystem, turtle, pipeRadii, leafSpots,
} from '../stages/_tree.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';

export const month = 4;

/** 랜턴 빛 둘레 드러남 (잎·가지·땅 공통 uniform). 메시는 group 바로 아래·변환 없음 → instanceMatrix × 위치 = 작품 로컬 */
function revealify(mat, U, { leafMask = false, key, dim }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRevealPos;
        ${leafMask ? 'attribute vec2 aTile; varying vec2 vTile; varying vec2 vLeafUv;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 rp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          rp = instanceMatrix * rp;
        #endif
          vRevealPos = rp.xyz; }
        ${leafMask ? 'vTile = aTile; vLeafUv = uv;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRevealPos;
        uniform vec3 uLan0, uLan1; uniform vec2 uLanR, uLanK; uniform vec3 uWarm; uniform float uDim, uDesat, uGain;
        ${leafMask ? 'varying vec2 vTile; varying vec2 vLeafUv; uniform sampler2D uMask; uniform vec2 uTileSize;' : ''}
        float revealK(vec3 p) {
          float a = uLanK.x * (1.0 - smoothstep(uLanR.x * 0.35, uLanR.x, distance(p, uLan0)));
          float b = uLanK.y * (1.0 - smoothstep(uLanR.y * 0.35, uLanR.y, distance(p, uLan1)));
          return clamp(max(a, b), 0.0, 1.0);
        }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${leafMask ? 'if (texture2D(uMask, vTile + vLeafUv * uTileSize).r < 0.5) discard;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rvK = revealK(vRevealPos);
        { vec3 base = diffuseColor.rgb;
          float lum = dot(base, vec3(0.3, 0.59, 0.11));
          vec3 dim = mix(base, vec3(lum), uDesat) * ${dim !== undefined ? dim.toFixed(3) : 'uDim'};
          diffuseColor.rgb = mix(dim, base, rvK); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uWarm * uGain * rvK * (diffuseColor.rgb + 0.08);`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w04;
  const TC = ctx.config.tree;
  const TS = C.timeScale;
  const group = new THREE.Group();
  group.name = 'work_m04';
  const contains = (x, z) => ctx.sector.contains(x, z);
  const MID = Math.hypot(ctx.sector.center.x, ctx.sector.center.z);   // 작품 로컬 (0,0,MID) = 마당 중심
  const rnd = mulberry32(404);
  const noise = createNoise(41);
  const [tx, , tz] = C.tree.pos;

  const [ridgeRoot, ...lanternRoots] = await Promise.all([
    ctx.loadGLB('models/m04_ridge.glb'),
    ...C.lanternPos.map(() => ctx.loadGLB('models/m04_lantern.glb')),
  ]);

  // ---------- 드러남 uniform (랜턴 둘) ----------
  const RV = C.reveal;
  const U = {
    uLan0: { value: new THREE.Vector3() }, uLan1: { value: new THREE.Vector3() },
    uLanR: { value: new THREE.Vector2(1, 1) }, uLanK: { value: new THREE.Vector2(0, 0) },
    uWarm: { value: new THREE.Color(RV.warm) }, uDim: { value: RV.dim }, uDesat: { value: RV.desat }, uGain: { value: RV.gain },
  };
  C.lanternPos.forEach((p, i) => U[`uLan${i}`].value.set(p[0], C.lanternHitY, p[2]));

  // ---------- 밭 전체 빈 고랑 (인스턴싱 — 토막이 빠지고 어긋남, 나무 둘레는 비움) ----------
  const F = C.furrow;
  const G = C.ground;
  const nearTree = (x, z, r) => Math.hypot(x - tx, z - tz) < r;
  const half = ctx.sector.span / 2 - F.margin * Math.PI / 180;
  const placed = [];
  for (let j = 0; j < F.rows; j++) {
    const phi = -half + (j + 0.5) * (2 * half / F.rows);
    const r0 = Math.max(ctx.sector.innerR + 0.6,
      j % 8 === 0 ? F.startR[0] : j % 4 === 0 ? F.startR[1] : j % 2 === 0 ? F.startR[2] : F.startR[3]);
    const r1 = ctx.sector.outerR - 0.6;
    const n = Math.max(1, Math.round((r1 - r0) / F.seg));
    const len = (r1 - r0) / n;
    const hs = 0.8 + rnd() * 0.35;
    for (let i = 0; i < n; i++) {
      if (rnd() < F.gap) continue;
      const r = r0 + (i + 0.5) * len;
      const dx = Math.sin(phi), dz = -Math.cos(phi);
      if (nearTree(dx * r, MID + dz * r, G.clear)) continue;
      placed.push({ phi, r, len, hs, yaw: (rnd() - 0.5) * 2 * F.yawJitter });
    }
  }
  ridgeRoot.updateMatrixWorld(true);
  const ridgeMesh = ridgeRoot.getObjectByName('m04_ridge');
  const clodMesh = part(ridgeRoot, 'm04_ridge_clod');
  const ridges = new THREE.InstancedMesh(ridgeMesh.geometry, ridgeMesh.material, placed.length);
  ridges.frustumCulled = false;   // 밭 전체
  ridges.raycast = () => {};
  ridges.castShadow = false;
  ridges.receiveShadow = false;   // 160 m 밭에서 그림자 지도 줄무늬
  group.add(ridges);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    placed.forEach((g, k) => {
      const dx = Math.sin(g.phi), dz = -Math.cos(g.phi);
      q.setFromAxisAngle(up, Math.atan2(dx, dz) + g.yaw);
      p.set(dx * g.r, 0, MID + dz * g.r);
      s.set(1, g.hs, g.len / F.seg);
      ridges.setMatrixAt(k, m.compose(p, q, s));
      ridges.setColorAt(k, col.setScalar(1 - F.tint + rnd() * F.tint * 2));
    });
    ridges.instanceMatrix.needsUpdate = true;
    ridges.instanceColor.needsUpdate = true;
  }

  // 흙 바닥: 부채꼴 판
  {
    const N = 48, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const phi = -ctx.sector.span / 2 + (i / N) * ctx.sector.span;
      for (const r of [ctx.sector.innerR, ctx.sector.outerR]) pos.push(Math.sin(phi) * r, F.bedY, MID - Math.cos(phi) * r);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nrm = new Float32Array(pos.length);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(idx);
    const bed = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      color: F.bedColor, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    bed.raycast = () => {};
    group.add(bed);
  }

  // 흐트러진 흙덩이 (Poisson 배치, 노이즈로 제자리에서 어긋남)
  const CL = C.clods;
  const sampler = new PoissonSampler({
    minDist: CL.minDist, bounds: { minX: -64, maxX: 64, minZ: -75, maxZ: 75 },
    contains: (x, z) => contains(x, z) && !nearTree(x, z, G.clear), seed: 44,
  });
  sampler.fill();
  const clodBase = [];
  for (let i = 0; i < sampler.points.length; i += 2) {
    clodBase.push({
      x: sampler.points[i], z: sampler.points[i + 1], yaw: rnd() * Math.PI * 2,
      s: CL.scale[0] + rnd() * (CL.scale[1] - CL.scale[0]),
    });
  }
  const clods = new THREE.InstancedMesh(clodMesh.geometry, clodMesh.material, clodBase.length);
  clods.frustumCulled = false;
  clods.raycast = () => {};
  clods.castShadow = false;
  clods.receiveShadow = false;
  group.add(clods);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  function writeClods(w) {
    clodBase.forEach((c, i) => {
      const nx = noise.noise3(c.x * 0.05, c.z * 0.05, w);
      const nz = noise.noise3(c.x * 0.05 + 31.7, c.z * 0.05 - 12.3, w);
      _p.set(c.x + nx * CL.amp, 0, c.z + nz * CL.amp);
      _q.setFromAxisAngle(_up, c.yaw + nx * CL.rot);
      _s.setScalar(c.s);
      clods.setMatrixAt(i, _m.compose(_p, _q, _s));
    });
    clods.instanceMatrix.needsUpdate = true;
  }
  writeClods(0);

  // ---------- 메마른 갈라진 흙 (Voronoi 장식) ----------
  {
    const geo = new THREE.CircleGeometry(G.radius, 64).rotateX(-Math.PI / 2).translate(tx, G.y, tz);
    const mat = new THREE.MeshStandardMaterial({
      color: G.color, roughness: 1, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    revealify(mat, U, { key: 'm04ground', dim: G.dim });
    const inner = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      inner(sh);
      sh.uniforms.uCrackColor = { value: new THREE.Color(G.crackColor) };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uCrackColor;
          vec2 c22(vec2 p) { vec2 q = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(q) * 43758.5453); }
          float cracks(vec2 p) {          // 보로노이 F2 − F1 = 칸 경계까지 거리
            vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec2 o = vec2(float(x), float(y)); vec2 r = o + c22(i + o) - f; float d = dot(r, r);
              if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
            }
            return sqrt(d2) - sqrt(d1);
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec2 q = (vRevealPos.xz - vec2(${tx.toFixed(2)}, ${tz.toFixed(2)})) / ${G.cell.toFixed(2)};
            float e = cracks(q), e2 = cracks(q * 2.3 + 7.1);
            float cr = max(1.0 - smoothstep(${G.crack.toFixed(3)}, ${(G.crack * 2).toFixed(3)}, e),
                           0.6 * (1.0 - smoothstep(${(G.crack * 0.6).toFixed(3)}, ${(G.crack * 1.4).toFixed(3)}, e2)));
            float rr = length(vRevealPos.xz - vec2(${tx.toFixed(2)}, ${tz.toFixed(2)})) / ${G.radius.toFixed(1)};
            diffuseColor.rgb *= 0.88 + 0.24 * c22(floor(q * 9.0)).x;
            diffuseColor.rgb = mix(diffuseColor.rgb, uCrackColor, cr * (1.0 - smoothstep(0.75, 1.0, rr)));
            diffuseColor.a *= 1.0 - smoothstep(0.7, 1.0, rr); }`);
    };
    const disc = new THREE.Mesh(geo, mat);
    disc.raycast = () => {};
    disc.receiveShadow = true;
    disc.renderOrder = 1;
    group.add(disc);
  }

  // ---------- 나무 (L-System #09, 3월 뿌리 문법의 2세대) ----------
  const T = C.tree;
  const tr = turtle(lsystem('F', T.rule, T.gens), {
    origin: [tx, 0, tz], heading: T.heading, normal: [0, 0, 1], angle: T.angle, seg: T.seg,
    jitter: T.jitter, wobble: T.wobble, tropism: { dir: T.lean, k: T.leanK },
  });
  pipeRadii(tr.segs, { tipR: T.tipR, exp: T.exp, maxR: T.maxR });
  // 밑동은 땅에 조금 묻히게
  tr.segs[0].a = [tr.segs[0].a[0], -0.15, tr.segs[0].a[2]];
  const barkMat = revealify(barkMaterial(THREE, TC, 'dry'), U, { key: 'm04bark' });
  const branches = createBranches(THREE, TC, { capacity: tr.segs.length, material: barkMat });
  branches.set(tr.segs);
  branches.mesh.raycast = () => {};
  group.add(branches.mesh);

  // ---------- 잎 (공용 createLeaves + 벌레 구멍 마스크) ----------
  const LV = C.leaves;
  const B = C.bugs;
  const TREE_N = LV.hanging + LV.fallen + LV.fallers;
  const TILE = B.tile, COLS = B.cols, ROWS = Math.ceil(TREE_N / COLS);
  const MW = TILE * COLS, MH = TILE * ROWS;
  const maskData = new Uint8Array(MW * MH);
  const maskTex = new THREE.DataTexture(maskData, MW, MH, THREE.RedFormat, THREE.UnsignedByteType);
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.minFilter = THREE.LinearFilter;
  maskTex.needsUpdate = true;
  U.uMask = { value: maskTex };
  U.uTileSize = { value: new THREE.Vector2(1 / COLS, 1 / ROWS) };
  /** 잎 윤곽 안인가 (u, v = 0..1, 마름모 기하의 UV) */
  const inLeaf = (u, v) => v > 0.03 && v < 0.985 && Math.abs(u - 0.5) * 2 < 0.95 * Math.sin(Math.PI * v ** 0.85) ** 0.9;
  function carve(tile, u, v, r) {
    const ox = (tile % COLS) * TILE, oy = Math.floor(tile / COLS) * TILE;
    const cx = u * TILE, cy = v * TILE;
    let hit = false;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(TILE - 1, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(TILE - 1, Math.ceil(cx + r)); x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue;
        const k = (oy + y) * MW + ox + x;
        if (maskData[k]) { maskData[k] = 0; hit = true; }
      }
    }
    return hit;
  }
  const leafTint = new Float32Array(TREE_N);
  for (let i = 0; i < TREE_N; i++) {
    leafTint[i] = rnd() < LV.greenShare ? 0.1 + rnd() * 0.2 : LV.tint[0] + rnd() * (LV.tint[1] - LV.tint[0]);
    if (i >= LV.hanging) leafTint[i] = Math.max(leafTint[i], 0.7);   // 떨어진 잎은 더 죽음
    const ox = (i % COLS) * TILE, oy = Math.floor(i / COLS) * TILE;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) maskData[(oy + y) * MW + ox + x] = inLeaf((x + 0.5) / TILE, (y + 0.5) / TILE) ? 255 : 0;
    }
    // 처음부터 있는 구멍·가장자리 갉힘 (죽은 잎일수록 많음)
    const holes = Math.round(B.preHoles[0] + (B.preHoles[1] - B.preHoles[0]) * leafTint[i] * rnd());
    for (let h = 0; h < holes; h++) {
      const edge = rnd() < 0.4;
      const v = 0.15 + rnd() * 0.7;
      const u = edge ? 0.5 + (rnd() < 0.5 ? -1 : 1) * 0.47 * Math.sin(Math.PI * v ** 0.85) : 0.3 + rnd() * 0.4;
      carve(i, u, v, 1.2 + rnd() * 2.2);
    }
  }
  const leafMat = revealify(leafMaterial(THREE, TC, 'dry'), U, { leafMask: true, key: 'm04leaf' });
  leafMat.alphaTest = 0;   // discard는 마스크가 함
  const leaves = createLeaves(THREE, TC, { capacity: TREE_N, material: leafMat });
  leaves.mesh.castShadow = false;   // 구멍이 그림자엔 안 뚫림 → 그림자 끔
  leaves.mesh.raycast = () => {};
  const tileAttr = new Float32Array(TREE_N * 2);
  for (let i = 0; i < TREE_N; i++) { tileAttr[i * 2] = (i % COLS) / COLS; tileAttr[i * 2 + 1] = Math.floor(i / COLS) / ROWS; }
  leaves.mesh.geometry.setAttribute('aTile', new THREE.InstancedBufferAttribute(tileAttr, 2));
  group.add(leaves.mesh);

  const leafM = [];   // 잎 행렬 (벌레 자리 계산)
  const hangSpots = leafSpots(THREE, tr.segs, { count: LV.hanging + LV.fallers, rand: rnd, minDepth: 1, maxLeaves: 3, spread: 0.25, up: -0.15 });
  const flatM = new THREE.Matrix4();
  /** 바닥에 누운 잎: 잎 면 법선이 위, 길이 방향 = yaw */
  function flatLeafMatrix(x, z, yaw, scale, y = 0.06) {
    return flatM.compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler(-Math.PI / 2 + (rnd() - 0.5) * 0.3, yaw, 0, 'YXZ')), _s.setScalar(scale));
  }
  for (let i = 0; i < TREE_N; i++) {
    if (i < LV.hanging) {
      const sp = hangSpots[i];
      leaves.setAt(i, sp.pos, sp.dir, LV.scale * (0.8 + rnd() * 0.4), leafTint[i]);
      const m = new THREE.Matrix4();
      leaves.mesh.getMatrixAt(i, m);
      leafM.push(m);
    } else {
      leaves.setAt(i, new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 1, leafTint[i]);
      let x, z;
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * LV.fallenR;
      x = tx + 0.8 + Math.cos(a) * r; z = tz + Math.sin(a) * r;   // 기운 쪽(+X)으로 조금 치우침
      const m = flatLeafMatrix(x, z, rnd() * Math.PI * 2, LV.scale * (0.8 + rnd() * 0.4), 0.06 + rnd() * 0.02).clone();
      leaves.mesh.setMatrixAt(i, m);
      leafM.push(m);
    }
  }
  leaves.commit();

  // 떨어지는 잎 (fallers): 달린 잎 자리에서 0.3배로 흔들리며 떨어져 바닥에 눕고, 잠시 뒤 다시
  const fallers = [];
  for (let k = 0; k < LV.fallers; k++) {
    const i = LV.hanging + LV.fallen + k;
    const sp = hangSpots[LV.hanging + k];
    fallers.push({ i, from: sp.pos.clone(), t: -rnd() * LV.fallDur, yaw: rnd() * 6.28, sway: 0.4 + rnd() * 0.5, landX: 0, landZ: 0 });
  }
  function stepFallers(sdt) {
    for (const f of fallers) {
      f.t += sdt;
      if (f.t < 0) { leaves.hide(f.i); continue; }
      const k = f.t / LV.fallDur;
      if (k >= 1.6) { f.t = -rnd() * LV.fallDur * 0.5; f.yaw = rnd() * 6.28; continue; }
      const kk = Math.min(1, k);
      const y = f.from.y * (1 - kk) + 0.07 * kk;
      const sw = Math.sin(f.t * 1.7 + f.yaw) * f.sway * (1 - kk * 0.8);
      const x = f.from.x + sw + kk * 0.6, z = f.from.z + Math.cos(f.t * 1.3 + f.yaw) * f.sway * 0.6;
      if (kk < 1) {
        _q.setFromEuler(new THREE.Euler(-Math.PI / 2 + Math.sin(f.t * 2.3) * 0.9, f.yaw + f.t * 0.6, Math.sin(f.t * 1.9) * 0.7, 'YXZ'));
        leaves.mesh.setMatrixAt(f.i, _m.compose(_p.set(x, y, z), _q, _s.setScalar(LV.scale)));
      } else {
        _q.setFromEuler(new THREE.Euler(-Math.PI / 2, f.yaw + LV.fallDur * 0.6, 0, 'YXZ'));
        leaves.mesh.setMatrixAt(f.i, _m.compose(_p.set(x, 0.07, z), _q, _s.setScalar(LV.scale)));
      }
    }
    leaves.mesh.instanceMatrix.needsUpdate = true;
  }

  // 밭 나머지에 흩어진 마른 잎 (평평하게, 마스크 칸은 나무 잎 것을 돌려 씀)
  const fieldLeaves = createLeaves(THREE, TC, { capacity: LV.field, material: leafMat });
  fieldLeaves.mesh.castShadow = false;
  fieldLeaves.mesh.raycast = () => {};
  fieldLeaves.mesh.frustumCulled = false;
  {
    const tiles = new Float32Array(LV.field * 2);
    for (let i = 0; i < LV.field; i++) {
      let x, z;
      do { x = (rnd() - 0.5) * 126; z = (rnd() - 0.5) * 148; } while (!contains(x, z) || nearTree(x, z, G.radius * 0.6));
      fieldLeaves.setAt(i, new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 1, 0.6 + rnd() * 0.4);
      fieldLeaves.mesh.setMatrixAt(i, flatLeafMatrix(x, z, rnd() * 6.28, LV.fieldScale * (0.8 + rnd() * 0.5), 0.08));
      const t = Math.floor(rnd() * TREE_N);
      tiles[i * 2] = tileAttr[t * 2]; tiles[i * 2 + 1] = tileAttr[t * 2 + 1];
    }
    fieldLeaves.mesh.geometry.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 2));
    fieldLeaves.commit();
  }
  group.add(fieldLeaves.mesh);

  // ---------- 벌레 (Random Walk #44) ----------
  const bugGeo = new THREE.SphereGeometry(1, 8, 6);
  const bugMat = revealify(new THREE.MeshStandardMaterial({ color: B.color, roughness: 0.6 }), U, { key: 'm04bug' });
  const bugMesh = new THREE.InstancedMesh(bugGeo, bugMat, B.count);
  bugMesh.raycast = () => {};
  bugMesh.frustumCulled = false;
  group.add(bugMesh);
  const L = TC.leaf.size;
  const bugs = [];
  function hop(b) {
    // 아직 덜 파먹힌 달린 잎으로 옮겨 감
    b.leaf = Math.floor(rnd() * LV.hanging);
    do { b.u = 0.25 + rnd() * 0.5; b.v = 0.2 + rnd() * 0.6; } while (!inLeaf(b.u, b.v));
    b.dir = rnd() * Math.PI * 2;
    b.steps = 0;
  }
  for (let k = 0; k < B.count; k++) { const b = {}; hop(b); bugs.push(b); }
  let maskDirty = false, maskClock = 0;
  const bugLocal = new THREE.Matrix4();
  function stepBugs(sdt) {
    const turnP = Math.min(1, sdt * B.turn);
    const stepUV = B.speed * sdt;
    bugs.forEach((b, k) => {
      if (rnd() < turnP) b.dir = rnd() * Math.PI * 2;   // 무작위 보행: 새 방향
      const nu = b.u + Math.cos(b.dir) * stepUV, nv = b.v + Math.sin(b.dir) * stepUV;
      if (!inLeaf(nu, nv) || b.steps > 3 / B.speed) { hop(b); return; }
      b.u = nu; b.v = nv; b.steps += sdt;
      if (carve(b.leaf, b.u, b.v, B.bite)) maskDirty = true;
      // 잎 평면 위 자리 (잎 로컬: x = (u − 0.5)·0.44L, y = v·L, z = 살짝 위)
      _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), b.dir - Math.PI / 2);
      const ls = 1 / LV.scale;
      bugLocal.compose(_p.set((b.u - 0.5) * 0.44 * L, b.v * L, 0.012), _q, _s.set(B.size[0] * ls, B.size[1] * ls, B.size[2] * ls));
      bugMesh.setMatrixAt(k, _m.multiplyMatrices(leafM[b.leaf], bugLocal));
    });
    bugMesh.instanceMatrix.needsUpdate = true;
  }
  stepBugs(0);

  // ---------- 랜턴 2개 (팀원과 나) ----------
  const lanterns = lanternRoots.map((root, i) => {
    ownMaterials(root);   // 같은 glb 2개 → 재질을 따로
    root.position.fromArray(C.lanternPos[i]);
    root.rotation.y = C.lanternYaw[i];
    root.scale.setScalar(C.lanternScale);
    root.userData.m04Lantern = i;
    root.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
    group.add(root);
    const glass = part(root, 'm04_lantern_glass');
    const mat = materialsByName(glass).m04_glass;
    mat.color.set(C.lanternGlassOff);
    mat.emissive = new THREE.Color(C.lanternColor);
    const halo = glowSprite(THREE, C.haloColor, C.haloSize / C.lanternScale, C.haloOpacity);
    halo.position.copy(glass.position);
    halo.raycast = () => {};
    root.add(halo);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(C.lanternHitR, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(C.lanternPos[i][0], C.lanternHitY, C.lanternPos[i][2]);
    hit.userData.m04Lantern = i;
    group.add(hit);
    return { root, mat, halo, level: C.idleLevel[0], phase: i * 1.7, lit: false };
  });

  // ---------- 상태 ----------
  let fatigue = 0;       // 0..1 피곤해짐 (FIELD/SELECT 정면에서 쌓임, 줄지 않음)
  let hovered = -1;
  let stamped = false;
  const lerp = (a, b, k) => a + (b - a) * k;

  function litCount() { return lanterns.filter((l) => l.lit).length; }
  function hint() {
    if (stamped) { ctx.ui.setHint('두 랜턴을 모두 켜 보았습니다. (2 / 2)'); return; }
    const n = litCount();
    ctx.ui.setHint(n ? `${ctx.info.hint} (${n} / 2)` : ctx.info.hint);
  }

  let focus = false;
  function applyLanterns(t, breathe) {
    lanterns.forEach((l, i) => {
      const fl = 1 + C.flicker * Math.sin(t * TS * C.flickerFreq * 6.283 + l.phase) * Math.sin(t * TS * 1.3 + l.phase * 2);
      const br = 1 + breathe * Math.sin(t * RV.breatheFreq * 6.283 + l.phase);
      const lvl = Math.min(1, l.level * br);
      l.mat.emissiveIntensity = C.lanternBright * lvl * lvl * fl;
      l.halo.material.opacity = C.haloOpacity * (focus ? 0.45 + 0.55 * lvl : lvl);   // 부감에서도 두 빛이 읽히게
      l.halo.scale.setScalar(C.haloSize / C.lanternScale * (focus ? C.haloFocus : 1));
      l.halo.visible = focus || lvl > 0.02;
      U.uLanR.value.setComponent(i, RV.radius * Math.max(0.05, lvl));
      U.uLanK.value.setComponent(i, clamp01(lvl * 1.15));
    });
  }
  applyLanterns(0, 0);

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;   // 멀리서는 지금 모습 그대로 멈춤
      const sdt = dt * TS;
      fatigue = Math.min(1, fatigue + sdt / C.tireDur);
      lanterns.forEach((l, i) => {
        const target = i === hovered && state === 'field'
          ? lerp(C.hoverLevel[0], C.hoverLevel[1], fatigue)
          : lerp(C.idleLevel[0], C.idleLevel[1], fatigue);
        l.level = damp(l.level, target, target > l.level ? C.hoverRise : C.hoverFall, dt);
        if (state === 'field' && i === hovered && !l.lit && l.level >= target * C.litShare) {
          l.lit = true;
          if (!stamped && litCount() === lanterns.length) { stamped = true; ctx.ui.stamp(); }
          hint();
        }
      });
      focus = state === 'focus';
      applyLanterns(t, focus ? RV.breathe : 0);
      stepFallers(sdt);
      if (state !== 'field') return;   // focus = 랜턴 숨 + 떨어지는 잎만

      writeClods(t * TS * CL.freq);
      stepBugs(sdt);
      maskClock -= dt;
      if (maskDirty && maskClock <= 0) { maskTex.needsUpdate = true; maskDirty = false; maskClock = 1 / B.uploadHz; }
    },
    onEnter() {
      hint();
      const V = C.view;
      ctx.view({ target: V.target, distance: V.distance, height: V.height, dur: V.dur });   // 나무 앞으로 (0.3배 느낌으로 천천히)
    },
    onExit() {
      hovered = -1;
    },
    onPointer(ev) {
      if (ev.type !== 'move') return;
      const l = ev.hit && tagged(ev.hit.object, 'm04Lantern');
      hovered = l ? l.userData.m04Lantern : -1;
    },
    dispose() {
      maskTex.dispose();
      disposeTree(group);
    },
  };
}
