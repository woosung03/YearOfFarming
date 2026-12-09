// 5월 인내의 시간 — 가뭄·덩굴 (배치 3 재기획). 설계 = .claude/skills/design-works/m05.md §배치 3 재기획
// 1학기 "한 그루 이야기": 4월보다 조금 자란 같은 나무(_tree.js 재질)가 밭 가운데 서 있고, 잎이 성기다.
//  주   Differential Growth(#12): 덩굴 = 점이 이어진 곡선. 이웃 점은 당기고(스프링·정렬), 가까운 남의 점은 밀어내고(반발),
//       길어진 마디와 무작위 마디에 점이 끼어들어(차등 성장) 구불구불 자란다. 밭 가장자리에서 나무 쪽으로 밀고 들어와
//       줄기에 닿으면 줄기 둘레 나선을 따라 감아 오른다.
//  보조 Cellular Automata(#10): 가뭄 — 밭 격자 칸의 마름 단계가 이웃 마른 칸에 비례한 확률로 오른다. 덩굴이 지나간 칸은 더 빨리 마름.
//  좌클릭 = 붉은 꽃(급한 일) 덩굴만 끊김(잘린 쪽이 시들어 사라짐), 다른 덩굴은 흔들리기만 → 넘긴 덩굴은 계속 자라 나무를 감는다.
//  급한 덩굴 goal줄기 끊기 → 도장. 손글씨: "…급한 일들만 우선 처리하고 넘기는 기억"
// 상태별 비용: idle = 갱신 0 · focus = 덩굴이 아주 느리게 자람 + CA 느리게 · field = 인터랙션.
import { disposeTree, clamp01, easeOutCubic } from './_lib_d.js';
import { mulberry32, createNoise } from '../src/algo/noise.js';
import { barkMaterial, leafMaterial, createBranches, createLeaves } from '../stages/_tree.js';

export const month = 5;

/** d를 angle만큼 기울인 방향 (az = d 둘레 방위) */
function tilt(THREE, d, angle, az) {
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const w = new THREE.Vector3().crossVectors(d, u);
  return d.clone().multiplyScalar(Math.cos(angle))
    .addScaledVector(u, Math.cos(az) * Math.sin(angle)).addScaledVector(w, Math.sin(az) * Math.sin(angle)).normalize();
}

/** 재귀 가지 나무 (시드 결정적 — 6월도 같은 시드·같은 규칙). 줄기 = 원점에서 곧게 위로 (덩굴이 감는 원통) */
function buildTree(THREE, T) {
  const rand = mulberry32(T.seed);
  const segs = [];
  const tips = [];
  const TS = T.segPer * 2;   // 줄기는 잘게 (가늘어지는 계단이 덜 보이게)
  for (let k = 0; k < TS; k++) {
    segs.push({ a: [0, T.trunkH * k / TS, 0], b: [0, T.trunkH * (k + 1) / TS, 0], r: T.trunkR + (T.topR - T.trunkR) * k / TS });
  }
  function grow(p, dir, len, r, depth) {
    const d = dir.clone();
    let q = p.clone();
    for (let k = 0; k < T.segPer; k++) {
      d.x += (rand() - 0.5) * T.bend; d.z += (rand() - 0.5) * T.bend; d.y += T.rise;
      d.normalize();
      const nq = q.clone().addScaledVector(d, len / T.segPer);
      segs.push({ a: q.toArray(), b: nq.clone().addScaledVector(d, r * 0.6).toArray(), r });   // 끝을 조금 늘려 꺾인 마디 틈을 덮음
      r *= T.rK ** (1 / T.segPer);
      q = nq;
    }
    if (depth >= T.depth - 1) tips.push({ p: q.clone(), d: d.clone(), depth });
    if (depth >= T.depth) return;
    const nb = T.fork[0] + Math.floor(rand() * (T.fork[1] - T.fork[0] + 1));
    const az0 = rand() * Math.PI * 2;
    for (let j = 0; j < nb; j++) {
      const az = az0 + j * Math.PI * 2 / nb + (rand() - 0.5) * 0.7;
      grow(q, tilt(THREE, d, T.spread * (0.75 + rand() * 0.5), az), len * T.lenK * (0.85 + rand() * 0.3), r, depth + 1);
    }
  }
  const top = new THREE.Vector3(0, T.trunkH, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const az0 = rand() * Math.PI * 2;
  for (let j = 0; j < T.crown; j++) {
    grow(top, tilt(THREE, up, T.spread * 0.8, az0 + j * Math.PI * 2 / T.crown), T.firstLen, T.topR, 1);
  }
  return { segs, tips };
}

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w05;
  const TC = ctx.config.tree;
  const V = C.vine;
  const T = C.tree;
  const group = new THREE.Group();
  group.name = 'work_m05';
  const rand = mulberry32(C.seed);
  const rnd = (a, b) => a + rand() * (b - a);
  const noise = createNoise(C.seed);

  // ---------- 부채꼴 좌표 (작품 로컬: 마당 중심 = (0, 0, MID), +Z = 마당 쪽) ----------
  const S = ctx.sector;
  const MID = (S.innerR + S.outerR) / 2;
  const HALF = S.span / 2;
  const G = C.ground;
  const R0 = S.innerR + G.inGap;
  const R1 = S.outerR - G.outGap;
  /** (u 각 방향, v 반지름 방향) ∈ [0,1]² → 로컬 [x, z]. 옆 여백은 흙길처럼 폭이 일정 (각 = gap / r) */
  function uvToLocal(u, v, out = []) {
    const r = R0 + v * (R1 - R0);
    const phi = (u - 0.5) * 2 * (HALF - G.sideGap / r);
    out[0] = r * Math.sin(phi); out[1] = MID - r * Math.cos(phi);
    return out;
  }
  function cellAt(x, z) {
    const dz = MID - z;
    const r = Math.hypot(x, dz);
    const v = (r - R0) / (R1 - R0);
    const u = Math.atan2(x, dz) / (2 * (HALF - G.sideGap / r)) + 0.5;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return -1;
    return Math.floor(v * G.nr) * G.na + Math.floor(u * G.na);
  }
  /** 점을 밭 안(여백 m 안쪽)으로 */
  function keepInside(p, m) {
    const dz = MID - p.z;
    let r = Math.hypot(p.x, dz);
    let phi = Math.atan2(p.x, dz);
    const r0 = R0 + m; const r1 = R1 - m;
    const lim = HALF - (G.sideGap + m) / Math.max(r, 1);
    if (r >= r0 && r <= r1 && Math.abs(phi) <= lim) return;
    r = Math.min(r1, Math.max(r0, r));
    phi = Math.max(-lim, Math.min(lim, phi));
    p.x = r * Math.sin(phi); p.z = MID - r * Math.cos(phi);
  }

  // ---------- 나무 (4월보다 조금 자람, 가뭄으로 잎 성김) ----------
  const tree = buildTree(THREE, T);
  const barkMat = barkMaterial(THREE, TC, 'fresh');
  const trunk = createBranches(THREE, TC, { capacity: tree.segs.length, material: barkMat });
  trunk.set(tree.segs);
  group.add(trunk.mesh);
  const treeLeaves = createLeaves(THREE, TC, { capacity: T.leaves + T.fallen, material: leafMaterial(THREE, TC, 'dry') });
  const leafFresh = new THREE.Color(TC.leaf.fresh);
  const leafDry = new THREE.Color(TC.leaf.dry);
  const leafDead = new THREE.Color(TC.leaf.dead);
  const _col = new THREE.Color();
  function leafColor(tint, j) {
    if (tint <= 0.5) _col.copy(leafFresh).lerp(leafDry, tint * 2); else _col.copy(leafDry).lerp(leafDead, (tint - 0.5) * 2);
    return _col.offsetHSL(0, 0, j * TC.leaf.jitter);
  }
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  /** 잎 행렬: 길이 방향 = 수평 (dx, dz) 쪽, lift = 수평에서 들린 각 (0 = 땅에 누움, π/2 = 곧게 위) */
  function leafMatrix(x, y, z, dx, dz, lift, s) {
    return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-Math.PI / 2 + lift, Math.atan2(-dx, -dz), 0, 'YXZ')), _s.setScalar(s));
  }
  {
    const lm = treeLeaves.mesh;
    for (let i = 0; i < T.leaves; i++) {
      const tip = tree.tips[Math.floor(rand() * tree.tips.length)];
      const a = rnd(0, Math.PI * 2);
      lm.setMatrixAt(i, leafMatrix(
        tip.p.x + rnd(-0.6, 0.6), tip.p.y + rnd(-0.5, 0.4), tip.p.z + rnd(-0.6, 0.6),
        Math.cos(a), Math.sin(a), rnd(-0.6, 0.5), T.leafScale * rnd(0.75, 1.1),
      ));
      lm.setColorAt(i, leafColor(rnd(T.leafTint[0], T.leafTint[1]), rand() - 0.5));
    }
    for (let i = 0; i < T.fallen; i++) {   // 떨어진 마른 잎
      const a = rnd(0, Math.PI * 2); const r = rnd(1, T.fallenR);
      const b = rnd(0, Math.PI * 2);
      lm.setMatrixAt(T.leaves + i, leafMatrix(Math.cos(a) * r, 0.06, Math.sin(a) * r, Math.cos(b), Math.sin(b), rnd(0, 0.15), T.leafScale * rnd(0.7, 1)));
      lm.setColorAt(T.leaves + i, leafColor(rnd(0.65, 1), rand() - 0.5));
    }
    treeLeaves.commit();
  }
  group.add(treeLeaves.mesh);
  /** 줄기 반지름 (높이 y) */
  const trunkR = (y) => T.trunkR + (T.topR - T.trunkR) * clamp01(y / T.trunkH);

  // ---------- 가뭄 지면 (CA 격자 → 작은 격자 텍스처 → 셰이더) ----------
  // 칸 마름 값(0..1)을 na × nr 텍스처에 넣고 선형 보간. 경계는 노이즈로 흐트러뜨리고, 마른 곳에 Voronoi 금(장식)
  const NR = G.nr; const NA = G.na;
  const dryData = new Uint8Array(NA * NR * 4).fill(255);
  const dryTex = new THREE.DataTexture(dryData, NA, NR, THREE.RGBAFormat);
  dryTex.magFilter = THREE.LinearFilter;
  dryTex.minFilter = THREE.LinearFilter;
  dryTex.needsUpdate = true;
  const cells = [];
  for (let ir = 0; ir < NR; ir++) for (let ia = 0; ia < NA; ia++) cells.push({ i: cells.length, ir, ia, lvl: 0, d: 0, painted: -1, vine: false });
  const nb8 = cells.map(({ ir, ia }) => {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) for (let da = -1; da <= 1; da++) {
      const r = ir + dr; const a = ia + da;
      if ((dr || da) && r >= 0 && r < NR && a >= 0 && a < NA) out.push(r * NA + a);
    }
    return out;
  });
  const CA = C.ca;
  const groundMat = new THREE.MeshStandardMaterial({
    map: dryTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  const gU = {
    uMoist: { value: new THREE.Color(G.moist) }, uDryC: { value: new THREE.Color(G.dry) }, uCrack: { value: new THREE.Color(G.crack) },
    uCrackFrom: { value: CA.crackFrom }, uGrain: { value: G.grain }, uEdge: { value: G.edge },
    uCell: { value: G.crackCell }, uCrackW: { value: G.crackW },
  };
  groundMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, gU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLocalXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalXZ = position.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vLocalXZ;
        uniform vec3 uMoist; uniform vec3 uDryC; uniform vec3 uCrack;
        uniform float uCrackFrom; uniform float uGrain; uniform float uEdge; uniform float uCell; uniform float uCrackW;
        vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        float vn(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i).x, h2(i + vec2(1.0, 0.0)).x, u.x), mix(h2(i + vec2(0.0, 1.0)).x, h2(i + vec2(1.0)).x, u.x), u.y);
        }
        float vEdge(vec2 x) {   // Voronoi F2 − F1 (금 = 작은 곳)
          vec2 n = floor(x); vec2 f = fract(x); float f1 = 8.0; float f2 = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)); float d = length(g + h2(n + g) - f);
            if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
          }
          return f2 - f1;
        }`)
      .replace('#include <map_fragment>', `
        vec2 wp = vLocalXZ;
        float nz = vn(wp * 0.05) * 0.6 + vn(wp * 0.17) * 0.3 + vn(wp * 0.6) * 0.1;
        float dn = clamp(texture2D(map, vMapUv).r + (nz - 0.5) * uEdge, 0.0, 1.0);
        vec3 gcol = mix(uMoist, uDryC, smoothstep(0.2, 0.8, dn)) * (1.0 + (vn(wp * 1.7) - 0.5) * uGrain);
        float e = vEdge(wp / uCell + (vec2(vn(wp * 0.3), vn(wp * 0.3 + 7.0)) - 0.5) * 0.6) * uCell;
        float fw = fwidth(e);
        float crack = 1.0 - smoothstep(uCrackW * 0.5 - fw, uCrackW * 0.5 + fw, e);
        gcol = mix(gcol, uCrack, crack * smoothstep(uCrackFrom, 1.0, dn) * 0.85);
        diffuseColor.rgb *= gcol;`);
  };
  const ground = (() => {
    const SU = 32; const SV = 48;
    const pos = []; const uv = []; const idx = []; const p = [];
    for (let j = 0; j <= SV; j++) {
      for (let i = 0; i <= SU; i++) {
        uvToLocal(i / SU, j / SV, p);
        pos.push(p[0], 0.04, p[1]); uv.push(i / SU, j / SV);
      }
    }
    for (let j = 0; j < SV; j++) {
      for (let i = 0; i < SU; i++) {
        const a = j * (SU + 1) + i; const b = a + 1; const c = a + SU + 1; const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, groundMat);
    m.receiveShadow = true;
    m.name = 'm05_drought';
    return m;
  })();
  group.add(ground);

  /** CA 한 세대: 칸마다 확률 p = seed + p × (이웃 마름 단계 합 / 최대) (덩굴이 지나간 칸 × vineMul)로 한 단계 마름 */
  function caStep() {
    for (const v of vines) for (let i = 0; i < v.nodes.length; i += 2) {
      const k = cellAt(v.nodes[i].x, v.nodes[i].z);
      if (k >= 0) cells[k].vine = true;
    }
    const up = [];
    for (const c of cells) {
      if (c.lvl >= CA.levels) continue;
      let s = 0;
      for (const j of nb8[c.i]) s += cells[j].lvl;
      let p = CA.seedP + CA.p * (s / CA.levels);
      if (c.vine) p *= CA.vineMul;
      if (rand() < p) up.push(c);
    }
    for (const c of up) c.lvl++;
  }
  function easeCells(dt, all) {
    for (const c of cells) {
      const target = c.lvl / CA.levels;
      c.d = all ? target : c.d + (target - c.d) * (1 - Math.exp(-CA.ease * dt));
      if (Math.abs(c.d - c.painted) > 0.01 || (all && c.d !== c.painted)) {
        c.painted = c.d;
        dryData[c.i * 4] = Math.round(c.d * 255);
        dirtyDry = true;
      }
    }
    if (dirtyDry) { dryTex.needsUpdate = true; dirtyDry = false; }
  }
  let dirtyDry = false;
  {
    // 처음: 바깥 쪽이 조금 더 마름 + 마른 씨 몇 칸
    for (const c of cells) if (rand() < CA.start1 * (0.5 + c.ir / NR)) c.lvl = 1;
    for (let k = 0; k < CA.startSeeds; k++) cells[Math.floor(rand() * cells.length)].lvl = CA.levels;
  }

  // ---------- 덩굴 (Differential Growth) ----------
  const vineMat = new THREE.MeshStandardMaterial({ name: 'm05_vine', color: '#FFFFFF', roughness: 0.85 });
  const vineCap = V.maxVines * V.maxNodes;
  const vineMesh = createBranches(THREE, TC, { capacity: vineCap, material: vineMat });
  vineMesh.mesh.castShadow = false;
  vineMesh.mesh.frustumCulled = false;
  group.add(vineMesh.mesh);
  const vineLeafMat = leafMaterial(THREE, TC, 'fresh');
  const vineLeaves = createLeaves(THREE, TC, { capacity: V.maxLeaves, material: vineLeafMat });
  vineLeaves.mesh.castShadow = false;
  vineLeaves.mesh.frustumCulled = false;
  vineLeaves.setCount(0);
  group.add(vineLeaves.mesh);
  // 붉은 꽃 = 꽃잎 5장 별 + 노란 가운데 (정점 색, 위를 봄)
  const flowerGeo = (() => {
    const pos = []; const col = []; const red = new THREE.Color(V.flower.color); const core = new THREE.Color(V.flower.core);
    const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b); };
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 2 / 5;
      const tip = [Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5];
      const l = [Math.cos(a - 0.5) * 0.24, 0.03, Math.sin(a - 0.5) * 0.24];
      const r = [Math.cos(a + 0.5) * 0.24, 0.03, Math.sin(a + 0.5) * 0.24];
      tri([0, 0, 0], r, tip, red); tri([0, 0, 0], tip, l, red);
    }
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3; const b = (j + 1) * Math.PI / 3;
      tri([0, 0.1, 0], [Math.cos(b) * 0.12, 0.08, Math.sin(b) * 0.12], [Math.cos(a) * 0.12, 0.08, Math.sin(a) * 0.12], core);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  })();
  const flowers = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: new THREE.Color(V.flower.emissive), emissiveIntensity: 1,
  }), V.flower.max);
  flowers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flowers.count = 0;
  flowers.frustumCulled = false;
  group.add(flowers);
  group.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });   // 클릭 판정은 광선 ↔ 덩굴 점 직접 계산

  const vineCol = new THREE.Color(V.color);
  const vineDead = new THREE.Color(V.deadColor);
  const vineLeafCol = new THREE.Color(V.leafColor);
  const rest = V.restLen;
  let simT = 0;
  let nextId = 0;
  const vines = [];      // 살아 있는 덩굴
  const pieces = [];     // 끊긴 조각 (시들어 사라짐)
  const newNode = (x, y, z) => ({ x, y, z, c: false, leaf: rand() < V.leafChance ? (rand() < 0.5 ? -1 : 1) : 0, h: rand() - 0.5, fl: 0, fT: 0, v: null, i: 0 });

  /** 밭 둘레 매개 u ∈ [0,1) → 뿌리 자리 (왼쪽 옆 흙길 → 바깥 호 → 오른쪽 옆 → 안쪽 호) */
  const sideLen = R1 - R0;
  const outerLen = R1 * 2 * HALF;
  const innerLen = R0 * 2 * HALF;
  const perim = 2 * sideLen + outerLen + innerLen;
  function rootAt(u) {
    let s = ((u % 1) + 1) % 1 * perim;
    const m = V.rootInset;
    let x; let z;
    const side = (r, sign) => { const phi = sign * (HALF - (G.sideGap + m) / r); x = r * Math.sin(phi); z = MID - r * Math.cos(phi); };
    if (s < sideLen) side(R0 + s, -1);
    else if ((s -= sideLen) < outerLen) { const phi = -HALF + (s / outerLen) * 2 * HALF; x = (R1 - m) * Math.sin(phi); z = MID - (R1 - m) * Math.cos(phi); }
    else if ((s -= outerLen) < sideLen) side(R1 - s, 1);
    else { s -= sideLen; const phi = HALF - (s / innerLen) * 2 * HALF; x = (R0 + m) * Math.sin(phi); z = MID - (R0 + m) * Math.cos(phi); }
    const p = { x, z };
    keepInside(p, m * 0.5);
    return p;
  }
  function spawnVine(u) {
    const root = rootAt(u);
    const heading = Math.atan2(-root.x, -root.z) + rnd(-0.5, 0.5);
    const v = { id: nextId++, nodes: [], urgent: false, state: 'grow', heading, growAcc: 0, shakeT: -1, theta: 0, climbY: 0, tint: rnd(-V.tintJitter, V.tintJitter) };
    const n = Math.max(3, Math.round(V.startLen / rest));
    for (let k = 0; k < n; k++) {
      v.nodes.push(newNode(root.x + Math.sin(heading) * rest * k, V.y, root.z + Math.cos(heading) * rest * k));
    }
    vines.push(v);
    return v;
  }
  function bloom(v) {
    v.urgent = true;
    const n = v.nodes.length;
    for (let k = 0; k < V.flower.per; k++) {
      const i = Math.min(n - 2, Math.max(1, Math.floor(n * (0.3 + 0.68 * (k + 0.5) / V.flower.per))));
      v.nodes[i].fl = 1; v.nodes[i].fT = 0;
    }
  }

  // 공간 해시 (반발 이웃 찾기) — 칸 = 반발 반지름
  const HC = V.repelR;
  const HX0 = -S.outerR; const HZ0 = MID - S.outerR - 2;
  const HW = Math.ceil(2 * S.outerR / HC) + 1;
  const HH = Math.ceil((S.outerR - S.innerR * Math.cos(HALF) + 4) / HC) + 1;
  const head = new Int32Array(HW * HH);
  const next = new Int32Array(vineCap);
  const slot = new Array(vineCap);
  const hcell = (x, z) => Math.min(HH - 1, Math.max(0, Math.floor((z - HZ0) / HC))) * HW + Math.min(HW - 1, Math.max(0, Math.floor((x - HX0) / HC)));
  function rebuildHash() {
    head.fill(-1);
    let k = 0;
    for (const v of vines) {
      for (let i = 0; i < v.nodes.length; i++) {
        const nd = v.nodes[i];
        nd.v = v; nd.i = i;
        const c = hcell(nd.x, nd.z);
        slot[k] = nd; next[k] = head[c]; head[c] = k; k++;
      }
    }
  }
  const R2 = V.repelR * V.repelR;
  const f = new Float32Array(V.maxNodes * 3);
  function insertAt(v, i) {   // 마디 (i−1, i) 가운데에 점 하나
    const a = v.nodes[i - 1]; const b = v.nodes[i];
    const nd = newNode((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    nd.c = a.c || b.c;
    v.nodes.splice(i, 0, nd);
  }
  /** 고정 간격 한 걸음. g = 성장 배율 (field 1, focus 느리게) */
  function simulate(dt, g) {
    simT += dt * g;
    rebuildHash();
    for (const v of vines) {
      if (v.state === 'done') continue;
      const ns = v.nodes;
      const n = ns.length;
      const last = v.state === 'grow' && n < V.maxNodes ? n - 1 : n;   // 자라는 생장점은 DG 힘 대신 조향만 (주름에 밀려 헤매지 않게)
      // 활성 구간: 생장점에서 먼 마디는 굳음 (힘·쪼개기 없음 — 오래된 줄기, 남의 반발 상대로만 남음)
      const lo = Math.max(1, n - (v.state === 'grow' ? V.activeNodes : V.climbActive));
      for (let i = lo; i < last; i++) {
        const nd = ns[i];
        let fx = 0; let fy = 0; let fz = 0;
        const pr = ns[i - 1]; const nx = ns[i + 1];
        if (nx) { fx += V.align * ((pr.x + nx.x) / 2 - nd.x); fy += V.align * ((pr.y + nx.y) / 2 - nd.y); fz += V.align * ((pr.z + nx.z) / 2 - nd.z); }
        for (let s = 0; s < 2; s++) {   // 이웃 점 스프링 (쉬는 길이보다 멀면 당김)
          const nb = s ? nx : pr;
          if (!nb) continue;
          const dx = nb.x - nd.x; const dy = nb.y - nd.y; const dz = nb.z - nd.z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d > rest) { const k = V.attract * (d - rest) / d; fx += dx * k; fy += dy * k; fz += dz * k; }
        }
        const cx = Math.floor((nd.x - HX0) / HC); const cz = Math.floor((nd.z - HZ0) / HC);
        for (let b = cz - 1; b <= cz + 1; b++) {
          if (b < 0 || b >= HH) continue;
          for (let a = cx - 1; a <= cx + 1; a++) {
            if (a < 0 || a >= HW) continue;
            for (let k = head[b * HW + a]; k >= 0; k = next[k]) {
              const q = slot[k];
              if (q === nd || (q.v === v && Math.abs(q.i - i) <= 1)) continue;
              const dx = nd.x - q.x; const dy = nd.y - q.y; const dz = nd.z - q.z;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= R2 || d2 < 1e-8) continue;
              const d = Math.sqrt(d2);
              const kk = V.repel * (V.repelR - d) / (V.repelR * d);
              fx += dx * kk; fy += dy * kk; fz += dz * kk;
            }
          }
        }
        const fl = Math.hypot(fx, fy, fz);
        const lim = V.maxStep;
        const sc = (fl > lim ? lim / fl : 1) * g;
        f[i * 3] = fx * sc; f[i * 3 + 1] = fy * sc; f[i * 3 + 2] = fz * sc;
      }
      for (let i = lo; i < last; i++) {
        const nd = ns[i];
        nd.x += f[i * 3]; nd.z += f[i * 3 + 2];
        if (nd.c) nd.y += f[i * 3 + 1];
        constrain(nd);
      }
      // 끝(생장점): 나무 쪽으로 + 노이즈로 헤매며 / 줄기에 닿으면 나선을 따라 감아 오름
      const tip = ns[n - 1];
      if (n < V.maxNodes) {
        if (v.state === 'grow') {
          const want = Math.atan2(-tip.x, -tip.z);
          let dh = want - v.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          v.heading += (dh * V.steer + noise.noise2(v.id * 17.3, simT * V.wanderFreq) * V.wander) * dt * g;
          tip.x += Math.sin(v.heading) * V.tipSpeed * dt * g;
          tip.z += Math.cos(v.heading) * V.tipSpeed * dt * g;
          keepInside(tip, 0.5);
          if (Math.hypot(tip.x, tip.z) < trunkR(0) + V.radius + V.climbReach) {
            v.state = 'climb';
            v.theta = Math.atan2(tip.x, tip.z);
            v.climbY = V.y;
          }
        } else if (v.state === 'climb') {
          const step = V.climbSpeed * dt * g;
          v.climbY += step * Math.sin(V.helix);
          v.theta += V.spin * step * Math.cos(V.helix) / (trunkR(v.climbY) + V.radius);
          const rc = trunkR(v.climbY) + V.radius;
          tip.x = Math.sin(v.theta) * rc; tip.y = v.climbY; tip.z = Math.cos(v.theta) * rc;
          tip.c = true;
          if (v.climbY >= T.trunkH * V.climbTop) v.state = 'done';
        }
      }
      // 차등 성장: 길어진 마디 쪼개기 + 무작위 마디에 점 끼우기.
      // 점 예산(초당 nodeRate)으로 묶음 — 촘촘한 곳의 반발 → 늘어남 → 쪼개기 되먹임이 폭증하지 않게 (못 쪼갠 마디는 스프링이 당김)
      v.budget = Math.min(V.nodeRate, (v.budget || 0) + V.nodeRate * dt * g);
      for (let i = ns.length - 1; i >= lo && ns.length < V.maxNodes && v.budget >= 1; i--) {
        const a = ns[i - 1]; const b = ns[i];
        if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > V.maxEdge) { insertAt(v, i); v.budget -= 1; }
      }
      // 끼울 마디: tipShare만큼은 생장점 가까이(지수 분포, 평균 growZone 점), 나머지는 활성 구간에서 길이 비례
      if (v.state === 'grow') v.growAcc += V.growRate * dt * g;   // 감기 시작하면 땅 쪽 주름은 그대로, 생장점 쪼개기로만 오름
      while (v.growAcc >= 1 && v.budget >= 1 && ns.length < V.maxNodes) {
        v.growAcc -= 1;
        v.budget -= 1;
        const m = ns.length;
        const lo2 = Math.max(1, m - V.activeNodes);
        let i;
        if (rand() < V.tipShare) i = m - 1 - Math.floor(-Math.log(1 - rand()) * V.growZone);
        else {
          for (let tries = 0; tries < 6; tries++) {
            i = lo2 + Math.floor(rand() * (m - lo2));
            const a = ns[i - 1]; const b = ns[i];
            if (rand() * V.maxEdge < Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)) break;
          }
        }
        insertAt(v, Math.max(lo2, Math.min(m - 1, i)));
      }
      v.growAcc = Math.min(v.growAcc, 2);
      if (ns.length >= V.maxNodes) v.growAcc = 0;
    }
  }
  /** 땅 점 = 밭 안·줄기 밖, 감는 점 = 줄기 원통 위 */
  function constrain(nd) {
    if (nd.c) {
      nd.y = Math.min(T.trunkH * V.climbTop, Math.max(V.y, nd.y));   // 줄기 높이 안에서만
      if (nd.y < V.y + 0.05) nd.c = false;
      const rc = trunkR(nd.y) + V.radius;
      const th = Math.atan2(nd.x, nd.z);
      nd.x = Math.sin(th) * rc; nd.z = Math.cos(th) * rc;
    } else {
      nd.y = V.y;
      keepInside(nd, 0.4);
      const r = Math.hypot(nd.x, nd.z);
      const rc = trunkR(0) + V.radius;
      if (r < rc) { nd.x *= rc / Math.max(r, 1e-4); nd.z *= rc / Math.max(r, 1e-4); }
    }
  }

  // ---------- 그리기 ----------
  const segPool = Array.from({ length: vineCap }, () => ({ a: [0, 0, 0], b: [0, 0, 0], r: 0 }));
  const segList = [];
  const segCol = [];
  const _c2 = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function draw(t) {
    segList.length = 0; segCol.length = 0;
    let nl = 0; let nf = 0;
    const lm = vineLeaves.mesh;
    const emit = (ns, opt) => {
      const { wither = 0, shake = 0, tint = 0 } = opt;
      const n = ns.length;
      _c2.copy(vineCol).offsetHSL(0, 0, tint).lerp(vineDead, wither);
      const sink = wither * V.radius * 1.5;
      let px = 0; let py = 0; let pz = 0;
      for (let i = 0; i < n; i++) {
        const nd = ns[i];
        let ox = 0; let oz = 0;
        if (shake > 0 && !nd.c) {
          const pr = ns[Math.max(0, i - 1)]; const nx = ns[Math.min(n - 1, i + 1)];
          const dx = nx.x - pr.x; const dz = nx.z - pr.z; const dl = Math.hypot(dx, dz) || 1;
          const w = Math.sin(t * V.shake.hz * 6.283 + i * 0.45) * V.shake.amp * shake * Math.min(1, i / 12);
          ox = -dz / dl * w; oz = dx / dl * w;
        }
        const x = nd.x + ox; const y = nd.y - sink; const z = nd.z + oz;
        if (i > 0 && segList.length < vineCap) {
          const s = segPool[segList.length];
          s.a[0] = px; s.a[1] = py; s.a[2] = pz;
          s.b[0] = x; s.b[1] = y; s.b[2] = z;
          const taper = Math.min(1, 0.35 + (n - 1 - i) / V.taperNodes);
          s.r = V.radius * taper * (1 - wither * 0.7);
          segList.push(s); segCol.push(_c2.getHex());
        }
        if (nd.leaf && nl < V.maxLeaves && i > 0 && i < n - 1) {
          const pr = ns[i - 1];
          const dx = x - pr.x; const dz = z - pr.z;
          const sx = -dz * nd.leaf; const sz = dx * nd.leaf;
          const ls = V.leafScale * (1 + nd.h * 0.4) * (1 - wither) * Math.min(1, (n - 1 - i) / 4);
          if (nd.c) {
            lm.setMatrixAt(nl, leafMatrix(x, y, z, x + sx * 0.3, z + sz * 0.3, V.leafLift + 0.5, ls));   // 줄기 바깥쪽으로
          } else {
            lm.setMatrixAt(nl, leafMatrix(x, y + 0.05, z, sx, sz, V.leafLift, ls));
          }
          lm.setColorAt(nl, _col.copy(vineLeafCol).offsetHSL(0, 0, nd.h * 0.12 + tint).lerp(vineDead, wither));
          nl++;
        }
        if (nd.fl && nf < V.flower.max) {
          const bloomK = easeOutCubic(clamp01(nd.fT / V.flower.bloomDur));
          const s = V.flower.size * bloomK * (1 - wither);
          const fy = y + V.radius + (nd.c ? 0 : 0.05) - wither * 0.5;
          // 땅 = 위를 봄 / 줄기 위 = 바깥쪽으로 젖힘
          if (nd.c) _e.set(Math.PI / 2 * 0.8, Math.atan2(x, z), 0, 'YXZ');
          else _e.set(0, nd.h * 6.28 + wither * 2, 0, 'YXZ');
          flowers.setMatrixAt(nf++, _m.compose(_p.set(x, fy, z), _q.setFromEuler(_e), _s.setScalar(Math.max(s, 1e-4))));
        }
        px = x; py = y; pz = z;
      }
    };
    for (const v of vines) emit(v.nodes, { shake: v.shakeT >= 0 ? 1 - v.shakeT / V.shake.dur : 0, tint: v.tint });
    for (const pc of pieces) emit(pc.nodes, { wither: clamp01(pc.t / pc.dur), tint: pc.tint });
    vineMesh.set(segList);
    for (let i = 0; i < segList.length; i++) vineMesh.mesh.setColorAt(i, _c2.setHex(segCol[i]));
    if (vineMesh.mesh.instanceColor) vineMesh.mesh.instanceColor.needsUpdate = true;
    for (let i = nl; i < lm.count; i++) lm.setMatrixAt(i, zero);
    vineLeaves.setCount(nl);
    lm.instanceMatrix.needsUpdate = true;
    if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
    flowers.count = nf;
    flowers.instanceMatrix.needsUpdate = true;
  }

  // ---------- 인터랙션 ----------
  let cut = 0;
  let bloomT = 0;
  const respawns = [];
  const climbed = () => vines.filter((v) => v.state !== 'grow').length;
  function hint() {
    ctx.ui.setHint(`${ctx.info.hint} 끊은 급한 덩굴 ${Math.min(cut, C.goal)} / ${C.goal} · 나무를 감은 덩굴 ${climbed()}`);
  }
  let lastClimbed = 0;
  function cutVine(v, i) {
    i = Math.min(v.nodes.length - 3, Math.max(2, i));
    vines.splice(vines.indexOf(v), 1);
    // 끊긴 자리 = 마디 둘을 비워 틈이 바로 보이게
    pieces.push({ nodes: v.nodes.slice(i + 1), t: 0, dur: C.cut.tipDur, tint: v.tint });   // 잘린 쪽: 빨리 시듦
    pieces.push({ nodes: v.nodes.slice(0, i), t: 0, dur: C.cut.rootDur, tint: v.tint });   // 뿌리 쪽: 천천히
    cut++;
    if (cut === C.goal) ctx.ui.stamp();
    respawns.push(C.cut.respawn);
  }
  const _inv = new THREE.Matrix4();
  const _ray = new THREE.Ray();
  const _v = new THREE.Vector3();
  function pick(ev) {
    group.updateWorldMatrix(true, false);
    _ray.copy(ev.ray).applyMatrix4(_inv.copy(group.matrixWorld).invert());
    let best = null; let bestI = 0; let bestD = Infinity;
    for (const v of vines) {
      for (let i = 0; i < v.nodes.length; i += 1) {
        const nd = v.nodes[i];
        const d = Math.sqrt(_ray.distanceSqToPoint(_v.set(nd.x, nd.y, nd.z))) * (v.urgent ? C.urgentBias : 1);
        if (d < bestD) { bestD = d; best = v; bestI = i; }
      }
    }
    return bestD < C.pickR ? { v: best, i: bestI } : null;
  }

  // ---------- 시작 상태 ----------
  {
    const n = V.count;
    const off = rnd(0, 1);
    const urgentIds = new Set();
    while (urgentIds.size < Math.min(V.startUrgent, n)) urgentIds.add(Math.floor(rand() * n));
    for (let k = 0; k < n; k++) {
      const v = spawnVine(off + (k + rnd(0.2, 0.8)) / n);
      if (urgentIds.has(k)) v.urgentLater = true;
    }
    const steps = Math.round(V.preSim / C.sim.dt);
    for (let k = 0; k < steps; k++) simulate(C.sim.dt, 1);
    for (const v of vines) if (v.urgentLater) { bloom(v); for (const nd of v.nodes) nd.fT = V.flower.bloomDur; }
    easeCells(0, true);
    draw(0);
  }

  let acc = 0;
  let caT = 0;
  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;   // 멀리: 지금 모습 그대로
      const field = state === 'field';
      const g = field ? 1 : V.focusSpeed;
      acc += dt;
      let sub = 0;
      while (acc >= C.sim.dt && sub < C.sim.maxSub) { simulate(C.sim.dt, g); acc -= C.sim.dt; sub++; }
      if (sub === C.sim.maxSub) acc = 0;
      caT += dt;
      const period = field ? CA.period : CA.focusPeriod;
      if (caT >= period) { caT -= period; caStep(); }
      easeCells(dt, false);
      for (const v of vines) {
        for (const nd of v.nodes) if (nd.fl && nd.fT < V.flower.bloomDur) nd.fT += dt;
        if (v.shakeT >= 0) { v.shakeT += dt; if (v.shakeT >= V.shake.dur) v.shakeT = -1; }
      }
      for (let k = pieces.length - 1; k >= 0; k--) { pieces[k].t += dt; if (pieces[k].t >= pieces[k].dur) pieces.splice(k, 1); }
      if (field) {
        // 급한 일이 계속 생김: 땅을 기는 덩굴 하나에 붉은 꽃 (동시에 maxUrgent까지)
        bloomT += dt;
        if (bloomT >= V.flower.every) {
          bloomT = 0;
          const urgentN = vines.filter((v) => v.urgent).length;
          const cand = vines.filter((v) => !v.urgent && v.state === 'grow' && v.nodes.length > V.flower.minNodes);
          if (urgentN < V.flower.maxUrgent && cand.length) bloom(cand[Math.floor(rand() * cand.length)]);
        }
        for (let k = respawns.length - 1; k >= 0; k--) {
          respawns[k] -= dt;
          if (respawns[k] <= 0) { respawns.splice(k, 1); if (vines.length < V.maxVines) spawnVine(rand()); }
        }
        const cl = climbed();
        if (cl !== lastClimbed) { lastClimbed = cl; hint(); }
      }
      draw(t);
    },
    onEnter() { lastClimbed = climbed(); hint(); },
    onExit() {},
    onPointer(ev) {
      if (ev.type !== 'down' || ev.button !== 0) return;
      const hit = pick(ev);
      if (!hit) return;
      if (hit.v.urgent) cutVine(hit.v, hit.i);
      else hit.v.shakeT = 0;   // 급하지 않은 덩굴: 흔들리기만
      hint();
    },
    dispose() {
      disposeTree(group);
      dryTex.dispose();
      for (const m of [trunk.mesh, treeLeaves.mesh, vineMesh.mesh, vineLeaves.mesh, flowers]) m.dispose();
    },
  };
}
