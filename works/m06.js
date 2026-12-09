// 6월 열의 — 한여름 폭발 성장 (배치 3 재기획). 설계 = .claude/skills/design-works/m06.md §배치 3 재기획
// 1학기 "한 그루 이야기": 5월과 같은 나무(같은 시드 골격 = config.w05.tree, _tree.js 재질)가 한여름 수관으로 서 있다.
//  주   Space Colonization(#13): 나무 위 공간에 유인점(할 일) 두 덩어리. 누르고 있는 동안 큰 가지 두 개(버그 수정·아트 디렉팅)가
//       동시에 자기 덩어리의 유인점 쪽으로 뻗는다 — 유인점마다 영향 거리 안 가장 가까운 마디를 끌고, 끌린 마디는 평균 방향으로
//       새 마디를 낸다, 닿은(kill 거리) 유인점은 사라짐. 가지 굵기 = 파이프 모델(끝 수). 가지 끝에 초록 잎.
//  보조 Particle System(#22): 이미터 = 가지 끝. 누르는 동안 열에 따라 열기·꽃가루 방출(음의 중력·감쇠·수명), 과열 근처 폭주.
//  열 1(계속 누름 6 s) = 짧은 밤 4 s(1.5시간 수면): 하늘 밤 → 새벽(override), 입력 무시, 잎이 처졌다 새벽에 듦. 첫 짧은 밤이 끝나면 도장.
//  출처 패턴: 수업 갤러리 4 「Turmoil in Your Mind」(누르기 → 응축, 놓기 → 풀림).
// 상태별 비용: idle = 갱신 0 · focus = 가지가 유인점 몇 개 쪽으로 아주 느리게 · field = 인터랙션.
import { disposeTree, additiveMaterial, glowTexture, clamp01, easeInOut } from './_lib_d.js';
import { mulberry32 } from '../src/algo/noise.js';
import { barkMaterial, leafMaterial, createBranches, createLeaves } from '../stages/_tree.js';

export const month = 6;

const SHIMMER_VS = /* glsl */`
  uniform float uTime; varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.x += sin(p.y * 0.6 + uTime * 2.0) * 0.25;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const SHIMMER_FS = /* glsl */`
  uniform float uTime; uniform float uStrength; uniform vec3 uColor; varying vec2 vUv;
  void main() {
    float band = 0.5 + 0.5 * sin(vUv.y * 30.0 - uTime * 3.0 + sin(vUv.x * 7.0 + uTime) * 2.2);
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
               * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    gl_FragColor = vec4(uColor, band * band * edge * uStrength);
  }`;

/** d를 angle만큼 기울인 방향 (az = d 둘레 방위) — m05.js와 같은 규칙 */
function tilt(THREE, d, angle, az) {
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const w = new THREE.Vector3().crossVectors(d, u);
  return d.clone().multiplyScalar(Math.cos(angle))
    .addScaledVector(u, Math.cos(az) * Math.sin(angle)).addScaledVector(w, Math.sin(az) * Math.sin(angle)).normalize();
}

/** 재귀 가지 나무 — m05.js buildTree와 같은 코드·같은 시드 → 같은 나무 (k = 한여름 크기 배율) */
function buildTree(THREE, T, k) {
  const rand = mulberry32(T.seed);
  const segs = [];
  const tips = [];
  const S = (v) => v.map((x) => x * k);
  const TS = T.segPer * 2;
  for (let i = 0; i < TS; i++) {
    segs.push({ a: S([0, T.trunkH * i / TS, 0]), b: S([0, T.trunkH * (i + 1) / TS, 0]), r: k * (T.trunkR + (T.topR - T.trunkR) * i / TS) });
  }
  function grow(p, dir, len, r, depth) {
    const d = dir.clone();
    let q = p.clone();
    for (let i = 0; i < T.segPer; i++) {
      d.x += (rand() - 0.5) * T.bend; d.z += (rand() - 0.5) * T.bend; d.y += T.rise;
      d.normalize();
      const nq = q.clone().addScaledVector(d, len / T.segPer);
      segs.push({ a: S(q.toArray()), b: S(nq.clone().addScaledVector(d, r * 0.6).toArray()), r: r * k });
      r *= T.rK ** (1 / T.segPer);
      q = nq;
    }
    if (depth >= T.depth - 1) tips.push({ p: q.clone().multiplyScalar(k), d: d.clone(), depth });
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
  const C = ctx.config.w06;
  const TC = ctx.config.tree;
  const SC = C.sc;
  const T = { ...ctx.config.w05.tree, ...C.tree };   // 골격 = 5월 나무 (같은 시드), 잎만 한여름
  const K = C.tree.grow;
  const group = new THREE.Group();
  group.name = 'work_m06';
  const rand = mulberry32(C.seed);
  const rnd = (a, b) => a + rand() * (b - a);

  const S = ctx.sector;
  const MID = (S.innerR + S.outerR) / 2;
  const HALF = S.span / 2;
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _v = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const DOWN = new THREE.Vector3(0, -1, 0);

  // ---------- 한여름 풀밭 (정적 인스턴스, 그림자 없음) ----------
  {
    const Gs = C.grass;
    const pos = []; const col = [];
    for (let b = 0; b < 3; b++) {   // 풀 한 포기 = 가는 잎 3장
      const a = b * Math.PI * 2 / 3;
      const lean = 0.18;
      const ox = Math.cos(a) * 0.05; const oz = Math.sin(a) * 0.05;
      const tx = Math.cos(a) * lean; const tz = Math.sin(a) * lean;
      pos.push(ox - Math.sin(a) * 0.06, 0, oz + Math.cos(a) * 0.06, ox + Math.sin(a) * 0.06, 0, oz - Math.cos(a) * 0.06, tx, 1, tz);
      col.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1, 1, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), Gs.count);
    const cols = Gs.colors.map((c) => new THREE.Color(c));
    let n = 0;
    const e = new THREE.Euler();
    for (let tries = 0; n < Gs.count && tries < Gs.count * 4; tries++) {
      const r = rnd(S.innerR + Gs.edge, S.outerR - Gs.edge);
      const phi = rnd(-1, 1) * (HALF - Gs.edge / r);
      const x = r * Math.sin(phi); const z = MID - r * Math.cos(phi);
      const near = Math.hypot(x, z);
      if (near < Gs.clear) continue;
      if (rand() > Gs.nearBias + (1 - Gs.nearBias) * Math.min(1, Gs.denseR / near)) continue;   // 나무 둘레가 더 빽빽
      const h = rnd(Gs.h[0], Gs.h[1]);
      mesh.setMatrixAt(n, _m.compose(_p.set(x, 0, z), _q.setFromEuler(e.set(0, rnd(0, 6.283), 0)), _s.set(h * 0.9, h, h * 0.9)));
      mesh.setColorAt(n, cols[Math.floor(rand() * cols.length)]);
      n++;
    }
    mesh.count = n;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  // ---------- 나무 (5월과 같은 골격, 한여름) ----------
  const tree = buildTree(THREE, T, K);
  const trunkTop = T.trunkH * K;
  const barkMat = barkMaterial(THREE, TC, 'fresh');
  const branches = createBranches(THREE, TC, { capacity: tree.segs.length + SC.maxNodes, material: barkMat });
  group.add(branches.mesh);
  const leafMat = leafMaterial(THREE, TC, 'fresh');
  leafMat.emissive = new THREE.Color(C.sparkle.color);
  leafMat.emissiveIntensity = 0;
  const leaves = createLeaves(THREE, TC, { capacity: T.leaves + SC.maxLeaves, material: leafMat });
  const lm = leaves.mesh;
  group.add(lm);
  const leafFresh = new THREE.Color(TC.leaf.fresh);
  const leafDry = new THREE.Color(TC.leaf.dry);
  const _col = new THREE.Color();
  const leafColor = (tint, j) => _col.copy(leafFresh).lerp(leafDry, tint * 2).offsetHSL(0, 0, j * TC.leaf.jitter);
  // 잎 목록: { x, y, z, d(Vector3 방향), s, node(가지 마디 — 자라는 중이면 크기 따라감) }
  const leafList = [];
  for (let i = 0; i < T.leaves; i++) {
    const tip = tree.tips[Math.floor(rand() * tree.tips.length)];
    const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).normalize();
    leafList.push({ x: tip.p.x + d.x * rnd(0.2, 1.4), y: tip.p.y + d.y * rnd(0.2, 1.2), z: tip.p.z + d.z * rnd(0.2, 1.4), d, s: T.leafScale * rnd(0.75, 1.1), node: null });
    lm.setColorAt(i, leafColor(rnd(T.leafTint[0], T.leafTint[1]), rand() - 0.5));
  }
  const baseLeaves = leafList.length;

  // ---------- Space Colonization ----------
  // 유인점 = 두 덩어리(타원체 안 균등). 덩어리 k의 유인점은 큰 가지 k의 마디만 끈다 (두 가지가 동시에 자기 일 쪽으로)
  const att = [];
  SC.clumps.forEach((cl, k) => {
    for (let i = 0; i < cl.n;) {
      const x = rnd(-1, 1); const y = rnd(-1, 1); const z = rnd(-1, 1);
      if (x * x + y * y + z * z > 1) continue;
      att.push({ x: cl.c[0] + x * cl.r[0], y: cl.c[1] + y * cl.r[1], z: cl.c[2] + z * cl.r[2], k, alive: true, near: -1, nd: Infinity });
      i++;
    }
  });
  const nodes = [];   // { x, y, z, parent, k, born, kids, tips, r, dx, dy, dz }
  let growClock = 0;
  const di2 = SC.influence * SC.influence;
  const dk2 = SC.kill * SC.kill;
  function addNode(x, y, z, parent, k) {
    const n = { x, y, z, parent, k, born: growClock, kids: 0, tips: 1, r: SC.tipR, dx: 0, dy: 0, dz: 0, cnt: 0 };
    if (parent >= 0) {
      const p = nodes[parent];
      p.kids++;
      const l = Math.hypot(x - p.x, y - p.y, z - p.z) || 1;
      n.ux = (x - p.x) / l; n.uy = (y - p.y) / l; n.uz = (z - p.z) / l;
    } else { n.ux = 0; n.uy = 1; n.uz = 0; }
    nodes.push(n);
    return nodes.length - 1;
  }
  /** 새 마디 [from, nodes.length)만 유인점의 가장 가까운 마디 후보로 비교 (마디는 움직이지 않음) */
  function relink(from) {
    for (const a of att) {
      if (!a.alive) continue;
      for (let i = from; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.k !== a.k) continue;
        const d2 = (a.x - n.x) ** 2 + (a.y - n.y) ** 2 + (a.z - n.z) ** 2;
        if (d2 < a.nd) { a.nd = d2; a.near = i; }
      }
      if (a.nd < dk2) { a.alive = false; attDirty = true; }
    }
  }
  // 큰 가지 두 개의 뿌리: 줄기 위쪽에서 각자 덩어리 쪽으로 몇 마디
  SC.roots.forEach((rt, k) => {
    const y = trunkTop * rt.y;
    const d = new THREE.Vector3(...rt.dir).normalize();
    let i = addNode(d.x * T.topR * K, y, d.z * T.topR * K, -1, k);
    for (let s = 0; s < rt.seed; s++) {
      const p = nodes[i];
      i = addNode(p.x + d.x * SC.step, p.y + d.y * SC.step, p.z + d.z * SC.step, i, k);
    }
  });
  for (const n of nodes) n.born = -1;   // 처음부터 다 자란 모습
  let attDirty = true;
  relink(0);
  let attAlive = att.filter((a) => a.alive).length;
  let done = false;
  /** 한 세대: 유인점이 끄는 마디마다 평균 방향으로 새 마디. 아무 마디도 안 끌리면 수관 완성 */
  function iterate() {
    for (const n of nodes) { n.dx = 0; n.dy = 0; n.dz = 0; n.cnt = 0; }
    for (const a of att) {
      if (!a.alive || a.near < 0 || a.nd > di2) continue;
      const n = nodes[a.near];
      const l = Math.sqrt(a.nd) || 1;
      n.dx += (a.x - n.x) / l; n.dy += (a.y - n.y) / l; n.dz += (a.z - n.z) / l; n.cnt++;
    }
    const from = nodes.length;
    for (let i = 0; i < from && nodes.length < SC.maxNodes; i++) {
      const n = nodes[i];
      if (!n.cnt) continue;
      _v.set(n.dx + rnd(-1, 1) * SC.jitter * n.cnt, n.dy + rnd(-1, 1) * SC.jitter * n.cnt, n.dz + rnd(-1, 1) * SC.jitter * n.cnt);
      if (_v.lengthSq() < 1e-6) continue;
      _v.normalize().multiplyScalar(SC.step);
      addNode(n.x + _v.x, n.y + _v.y, n.z + _v.z, i, n.k);
    }
    if (nodes.length === from) { done = true; return; }
    relink(from);
    attAlive = att.filter((a) => a.alive).length;
    if (attAlive <= att.length * (1 - SC.doneFrac)) done = true;
    pipe();
    assignLeaves();
  }
  /** 파이프 모델: 끝 수(tips)로 굵기. 마디는 부모 뒤에 생기므로 뒤에서부터 한 번에 */
  function pipe() {
    for (const n of nodes) n.tips = n.kids ? 0 : 1;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (n.kids && n.tips === 0) n.tips = 1;
      if (n.parent >= 0) nodes[n.parent].tips += n.tips;
    }
    for (const n of nodes) n.r = Math.min(SC.maxR, SC.tipR * n.tips ** (1 / SC.pipe));
  }
  /** 가지 끝 근처(끝 수 ≤ leafTips) 마디에 잎 leavesPer장 — 결정적 (마디 번호로 방향) */
  function assignLeaves() {
    leafList.length = baseLeaves;
    for (let i = 0; i < nodes.length && leafList.length < baseLeaves + SC.maxLeaves; i++) {
      const n = nodes[i];
      if (n.tips > SC.leafTips || n.parent < 0) continue;
      const h = mulberry32(i * 7919 + 13);
      for (let j = 0; j < SC.leavesPer; j++) {
        const d = new THREE.Vector3(n.ux + (h() - 0.5) * 2.2, n.uy + (h() - 0.2) * 1.2, n.uz + (h() - 0.5) * 2.2).normalize();
        const li = leafList.length;
        leafList.push({ x: n.x, y: n.y, z: n.z, d, s: SC.leafScale * (0.75 + h() * 0.4), node: n });
        lm.setColorAt(li, leafColor(h() * 0.08, h() - 0.5));
      }
    }
    if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
  }
  pipe();
  assignLeaves();

  // ---------- 유인점 (희미한 빛 점) ----------
  const A = C.attractors;
  const aPos = new Float32Array(att.length * 3);
  const aGeo = new THREE.BufferGeometry();
  aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  const aPts = new THREE.Points(aGeo, additiveMaterial(THREE, 'PointsMaterial', { color: A.color, size: A.size, opacity: A.opacity, map: glowTexture(THREE) }));
  aPts.frustumCulled = false;
  aPts.visible = A.show;
  group.add(aPts);
  function writeAttractors() {
    att.forEach((a, i) => aPos.set(a.alive ? [a.x, a.y, a.z] : [0, -1000, 0], i * 3));
    aGeo.attributes.position.needsUpdate = true;
    attDirty = false;
  }

  // ---------- 그리기: 가지·잎 ----------
  const segList = tree.segs.slice();
  const segPool = Array.from({ length: SC.maxNodes }, () => ({ a: [0, 0, 0], b: [0, 0, 0], r: 0 }));
  /** 마디가 돋는 정도 0..1 (새 마디는 한 세대 시간 동안 자람) */
  const grown = (n) => (n.born < 0 ? 1 : clamp01((growClock - n.born) * itRateShown));
  let itRateShown = SC.rate;
  function drawBranches() {
    segList.length = tree.segs.length;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const s = segPool[i];
      const g = grown(n);
      if (n.parent < 0) {   // 줄기에서 큰 가지 뿌리까지
        s.a[0] = 0; s.a[1] = n.y - n.r; s.a[2] = 0;
      } else {
        const p = nodes[n.parent];
        s.a[0] = p.x; s.a[1] = p.y; s.a[2] = p.z;
      }
      s.b[0] = s.a[0] + (n.x - s.a[0]) * g; s.b[1] = s.a[1] + (n.y - s.a[1]) * g; s.b[2] = s.a[2] + (n.z - s.a[2]) * g;
      s.r = n.r;
      segList.push(s);
    }
    branches.set(segList);
  }
  let droop = 0;
  const _d = new THREE.Vector3();
  function drawLeaves() {
    for (let i = 0; i < leafList.length; i++) {
      const L = leafList[i];
      const g = L.node ? grown(L.node) : 1;
      _d.copy(L.d).lerp(DOWN, droop * C.night.leafDroop).normalize();
      _q.setFromUnitVectors(UP, _d);
      lm.setMatrixAt(i, _m.compose(_p.set(L.x, L.y, L.z), _q, _s.setScalar(Math.max(1e-4, L.s * g))));
    }
    leaves.setCount(leafList.length);
    lm.instanceMatrix.needsUpdate = true;
    lm.computeBoundingSphere();
  }

  // ---------- 입자 (Particle System) — 이미터 = 가지 끝 ----------
  const Q = C.particles;
  const qPos = new Float32Array(Q.count * 3).fill(-100);
  const qVel = new Float32Array(Q.count * 3);
  const qCol = new Float32Array(Q.count * 3);
  const qBase = new Float32Array(Q.count * 3);
  const qLife = new Float32Array(Q.count);
  const qMax = new Float32Array(Q.count).fill(1);
  const qGeo = new THREE.BufferGeometry();
  qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3));
  qGeo.setAttribute('color', new THREE.BufferAttribute(qCol, 3));
  const qMat = additiveMaterial(THREE, 'PointsMaterial', { color: '#FFFFFF', size: Q.size, map: glowTexture(THREE) });
  qMat.vertexColors = true;
  const points = new THREE.Points(qGeo, qMat);
  points.frustumCulled = false;
  group.add(points);
  const pollenC = new THREE.Color(Q.pollen);
  const heatC = new THREE.Color(Q.heat);
  let qNext = 0;
  let qAcc = 0;
  let qAlive = 0;
  function emit() {
    const i = qNext; qNext = (qNext + 1) % Q.count;
    // 가지 끝 = 가장 최근 마디들 중 하나 (아직 없으면 수관 끝)
    const recent = Math.min(nodes.length, Q.recent);
    const n = nodes[nodes.length - 1 - Math.floor(rand() * recent)];
    qPos[i * 3] = n.x; qPos[i * 3 + 1] = n.y; qPos[i * 3 + 2] = n.z;
    const sp = Q.speed * rnd(0.5, 1.2);
    const ol = Math.hypot(n.x, n.z) || 1;
    qVel[i * 3] = (n.x / ol * 0.5 + n.ux) * sp * 0.6 + rnd(-1, 1) * Q.spread;
    qVel[i * 3 + 1] = sp + rnd(0, 1) * Q.spread;
    qVel[i * 3 + 2] = (n.z / ol * 0.5 + n.uz) * sp * 0.6 + rnd(-1, 1) * Q.spread;
    const col = rand() < Q.heatShare * (0.5 + heat) ? heatC : pollenC;
    qBase[i * 3] = col.r; qBase[i * 3 + 1] = col.g; qBase[i * 3 + 2] = col.b;
    qMax[i] = qLife[i] = Q.life * rnd(0.6, 1);
    qAlive = Q.life;
  }
  function stepParticles(dt, rate) {
    qAcc += rate * dt;
    while (qAcc >= 1) { qAcc -= 1; emit(); }
    if (qAlive <= 0) return;
    qAlive -= dt;
    const drag = Math.exp(-Q.drag * dt);
    for (let i = 0; i < Q.count; i++) {
      if (qLife[i] <= 0) continue;
      qLife[i] -= dt;
      if (qLife[i] <= 0) { qPos[i * 3 + 1] = -100; qCol.fill(0, i * 3, i * 3 + 3); continue; }
      qVel[i * 3 + 1] += Q.lift * dt;   // 음의 중력: 열기에 떠오름
      for (let k = 0; k < 3; k++) { qVel[i * 3 + k] *= drag; qPos[i * 3 + k] += qVel[i * 3 + k] * dt; }
      const f = Math.sin(Math.PI * (qLife[i] / qMax[i]));   // 가산 혼합: 검정 = 안 보임 → 나타났다 사라짐
      for (let k = 0; k < 3; k++) qCol[i * 3 + k] = qBase[i * 3 + k] * f;
    }
    qGeo.attributes.position.needsUpdate = true;
    qGeo.attributes.color.needsUpdate = true;
  }

  // ---------- 아지랑이 (작품 고유 판) ----------
  const shimmerMat = new THREE.ShaderMaterial({
    vertexShader: SHIMMER_VS, fragmentShader: SHIMMER_FS, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: C.shimmer.base }, uColor: { value: new THREE.Color(C.shimmer.color) } },
  });
  const shimmers = C.shimmer.planes.map(([x, y, z, w, hgt]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt, 8, 12), shimmerMat);
    m.position.set(x, y, z);
    m.renderOrder = 2;
    m.visible = false;
    group.add(m);
    return m;
  });
  group.traverse((o) => { if (o.isMesh || o.isPoints) o.raycast = () => {}; });   // 누르기 판정은 광선 계산으로 직접

  // ---------- 상태 ----------
  let heat = 0;
  let holding = false;
  let viewing = false;
  let closed = false;
  let night = 0;
  let itAcc = 0;
  let focusIts = 0;
  let hintT = 0;
  let lastSky = -1;
  const skyNight = { top: new THREE.Color(), bottom: new THREE.Color(), sunElev: 0, sunIntensity: 1, weight: 0 };
  const N = C.night;
  const nTop = new THREE.Color(N.top); const nBot = new THREE.Color(N.bottom);
  const dTop = new THREE.Color(N.dawnTop); const dBot = new THREE.Color(N.dawnBottom);
  const white = new THREE.Color(C.sky.bottom);
  const hintBase = ctx.info.hint.replace(/[.。]\s*$/, '');
  function hint() {
    if (night > 0) ctx.ui.setHint('1.5시간 자고 일어나는 중…');
    else if (done) ctx.ui.setHint(`${hintBase} (수관 가득)`);
    else ctx.ui.setHint(`${hintBase} (열기 ${Math.round(heat * 100)}%)`);
  }
  function release() {
    if (!holding) return;
    holding = false;
    if (!viewing) ctx.orbit(true);
  }
  function startNight() {
    release();
    night = C.nightDur;
    for (let k = 0; k < Q.overheatBurst; k++) emit();
    hint();
  }
  /** 밤 진행 k(0..1) → 하늘 override: 밤으로 떨어졌다 새벽 → 원래 한낮 */
  function nightSky(k) {
    const fall = easeInOut(clamp01(k / 0.22));
    const dawn = easeInOut(clamp01((k - 0.45) / 0.3));
    const back = easeInOut(clamp01((k - 0.78) / 0.22));
    skyNight.top.copy(nTop).lerp(dTop, dawn);
    skyNight.bottom.copy(nBot).lerp(dBot, dawn);
    skyNight.sunElev = THREE.MathUtils.lerp(N.sunElev, N.dawnElev, dawn);
    skyNight.sunIntensity = THREE.MathUtils.lerp(N.sunIntensity, N.dawnIntensity, dawn);
    skyNight.weight = fall * (1 - back);
    return skyNight;
  }

  // ---------- 고르기 (광선 ↔ 줄기 선분·두 덩어리 구) ----------
  const _inv = new THREE.Matrix4();
  const _ray = new THREE.Ray();
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  function hitsTree(ev) {
    group.updateWorldMatrix(true, false);
    _ray.copy(ev.ray).applyMatrix4(_inv.copy(group.matrixWorld).invert());
    if (_ray.distanceSqToSegment(_a.set(0, 0, 0), _b.set(0, trunkTop, 0)) < C.pick.trunk ** 2) return true;
    if (_ray.distanceSqToPoint(_a.set(0, trunkTop + C.pick.crownY, 0)) < C.pick.crown ** 2) return true;
    return SC.clumps.some((cl) => _ray.distanceSqToPoint(_a.fromArray(cl.c)) < (Math.max(...cl.r) * 0.9) ** 2);
  }

  drawBranches();
  drawLeaves();
  writeAttractors();

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') {
        for (const m of shimmers) m.visible = false;
        return;   // 멀리: 지금 모습 그대로
      }
      const field = state === 'field';
      let rate = 0;   // Space Colonization 세대 / s
      let droopChanged = false;
      if (night > 0) {
        night -= dt;
        const k = 1 - Math.max(0, night) / C.nightDur;
        droop = Math.sin(Math.PI * Math.min(1, k * 1.15));   // 처졌다가 해와 함께 듦
        droopChanged = true;
        heat = Math.max(0, heat - dt / (C.nightDur * 0.5));
        if (field) ctx.sky.override(nightSky(k));
        if (night <= 0) {
          night = 0; droop = 0; lastSky = -1;
          ctx.ui.stamp();   // 첫 짧은 밤이 끝나면 도장 (두 번째부터는 false)
          if (field) hint();
        }
      } else if (field && holding) {
        if (!done) {
          rate = SC.rate;
          heat = Math.min(1, heat + dt / C.heatTime);
          if (heat >= 1) startNight();
        }
      } else {
        heat = Math.max(0, heat - dt / C.coolTime);
        if (state === 'focus' && focusIts < SC.focusMax && !done) rate = SC.focusRate;   // 미리보기: 몇 세대만 아주 느리게
      }
      let changed = false;
      if (rate > 0) {
        itRateShown = rate;
        growClock += dt;
        itAcc += rate * dt;
        changed = true;
        while (itAcc >= 1 && !done) {
          itAcc -= 1;
          iterate();
          if (state === 'focus') focusIts++;
          if (done) hint();
        }
      } else if (nodes.some((n) => n.born >= 0 && grown(n) < 1)) {
        growClock += dt;   // 놓은 뒤에도 막 돋던 마디는 끝까지
        changed = true;
      }
      if (changed) drawBranches();
      if (changed || droopChanged) drawLeaves();
      if (attDirty) writeAttractors();
      leafMat.emissiveIntensity = done ? C.sparkle.max * (holding ? 1 : 0.55) * (0.5 + 0.5 * Math.sin(t * C.sparkle.hz * 6.283)) : 0;

      // 입자: 누르는 세기(누르는 중) × 열, 과열 근처 폭주. 완성 뒤 누르면 반짝임 + 꽃가루만
      let emitRate = 0;
      if (field && holding) emitRate = Q.rate * (0.3 + heat) * (heat > Q.burstHeat ? Q.burst : 1);
      else if (state === 'focus' && rate > 0) emitRate = Q.rate * 0.05;
      stepParticles(dt, emitRate);

      for (const m of shimmers) m.visible = true;
      shimmerMat.uniforms.uTime.value = t * C.shimmer.speed;
      shimmerMat.uniforms.uStrength.value = C.shimmer.base + C.shimmer.hot * heat;
      if (!field) return;
      if (night <= 0) {
        const w = Math.round(heat * 20) / 20;
        if (w !== lastSky) { lastSky = w; ctx.sky.override(w > 0 ? { bottom: white, weight: C.sky.weight * w } : null); }
      }
      hintT += dt;
      if (hintT >= C.hintEvery) { hintT = 0; if (night <= 0 && !done && (holding || heat > 0)) hint(); }
    },
    onEnter() { lastSky = -1; closed = false; hint(); },
    onExit() {
      // 궤도 카메라·하늘은 main이 되돌림 → 상태만
      holding = false;
      viewing = false;
      lastSky = -1;
    },
    onPointer(ev) {
      if (ev.type === 'down' && ev.button === 0 && night <= 0 && hitsTree(ev)) {
        holding = true;
        ctx.orbit(false);   // 누르는 동안 드래그가 카메라를 돌리지 않게
        if (!closed) {
          // 첫 누름: 나무 가까이 (두 가지가 뻗는 게 읽히게). 끝나면 아직 누르고 있지 않을 때만 궤도 복구
          closed = true;
          viewing = true;
          const V = C.closeView;
          ctx.view({ target: [0, V.y, 0], distance: V.distance, height: V.height, dur: V.dur })
            .then(() => { viewing = false; if (!holding) ctx.orbit(true); });
        }
      } else if (ev.type === 'up') {
        release();
      }
    },
    dispose() {
      disposeTree(group);
      for (const o of [branches.mesh, lm]) o.dispose();
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    },
  };
}
