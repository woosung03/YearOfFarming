// 무대 땅 (사용자 2026-12-09 — 쐐기 디오라마 대체: "원을 자른 일부분이 아니라 그냥 땅을 가꾸는 모습",
// "평지 말고 월별 상태에 따라 다르게, 계절이 변하는 것처럼"). 수치 = CONFIG.land (달별 = CONFIG.land.months[m]).
//
//   createLand(ctx, opts?) → { group, mesh, fieldR, state, heightAt(x, z), fieldMask(x, z), contains(x, z) }
//     가운데 = 가꾸는 밭(이랑), 둘레 = 그 달 땅이 안개 속 지평선까지. 원점 = 밭 가운데 지면(y ≈ 0), +Z = 관람자 쪽.
//     heightAt = 지면 높이(메시와 같은 함수) · fieldMask = 밭 안 1 → 둘레 0 · contains = 밭 안인가
//     opts = CONFIG.land.months[m]의 값을 덮어씀 (예: { tufts: [] , trees: false }) + 달 무대 손질 고리 (배치 6 준비, 2026-12-09):
//       height(x, z, h) → 새 높이   (구덩이·반쪽 밭 등 — heightAt·메시·풀·나무 위치에 모두 반영)
//       tint(x, z, color, h)        (THREE.Color를 제자리에서 바꿈 — 지면 정점색 마지막 단계)
//       clear: [{ x, z, r }]        (이 원들 안에는 풀·작물·나무를 놓지 않음 — 주인공 자리)
//       from: 달 번호, tintFrom(x, z, color, h), fromCrowns: true(먼 나무 수관 색도)   (이전 달 땅색을 따로 칠해 둠 → land.setFrom(k) 1 → 0으로 이 달 색으로 — 보통 buildStage intro가 부름)
//   draw call = 땅 1 + 풀 층 ≤ 2 + 나무 2
//
//   createFieldMask(ctx, opts?) → fieldMask(x, z) — createLand와 같은 식. 땅을 만들기 전(height·tint 고리 안)에 밭 경계가 필요할 때 (11월)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

export function createFieldMask(ctx, opts = {}) {
  const L = ctx.config.land;
  const R = opts.fieldR ?? (L.months[ctx.month] || L.months[3]).fieldR ?? L.fieldR;
  const N = createNoise(ctx.month * 7919 + 13);
  return (x, z) => {
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const jag = 1 + L.edgeJag * N.noise2(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4 - 3);
    return 1 - smooth(R - L.edgeSoft, R + L.edgeSoft, r / jag);
  };
}

export function createLand(ctx, opts = {}) {
  const L = ctx.config.land;
  const M = { ...(L.months[ctx.month] || L.months[3]), ...opts };
  const seed = ctx.month * 7919 + 13;
  const N = createNoise(seed);
  const rand = mulberry32(seed + 1);
  const fbm = (x, z, o = 4) => N.fbm2(x, z, { octaves: o });

  // ---------- 높이 ----------
  const R = M.fieldR ?? L.fieldR;
  const F = M.furrow;
  const fc = Math.cos(F.angle), fs = Math.sin(F.angle);
  const RL = M.relief;

  const fieldMask = createFieldMask(ctx, opts);
  function ridgeOf(x, z) {   // 0 = 골, 1 = 이랑 꼭대기
    const u = x * fc + z * fs;
    const c = 0.5 + 0.5 * Math.cos((TAU * u) / F.spacing);
    return Math.pow(c, F.sharp);
  }
  function relief(x, z) {   // ≈ [-1, 1] × amp (terrace는 단으로)
    const s = RL.scale;
    switch (RL.type) {
      case 'bumpy': return RL.amp * (0.6 * fbm(x * s, z * s, 3) + 0.4 * fbm(x * s * 3.1, z * s * 3.1, 2));
      case 'ridged': {
        const n = 1 - Math.abs(fbm(x * s, z * s, 4));
        return RL.amp * (2 * n * n - 1);
      }
      case 'waves': {
        const a = RL.angle ?? 0;
        const u = x * Math.cos(a) + z * Math.sin(a);
        return RL.amp * (0.75 * Math.sin((TAU * u) / RL.wave + 2.2 * fbm(x * s, z * s, 3)) + 0.25 * fbm(x * s * 2, z * s * 2, 2));
      }
      case 'terrace': {
        const q = (fbm(x * s, z * s, 3) * RL.amp) / RL.step;
        const k = Math.floor(q);
        return (k + smooth(0.72, 1, q - k)) * RL.step;
      }
      case 'drift': return RL.amp * (0.7 * fbm(x * s * 0.45, z * s * 1.7, 3) + 0.3 * fbm(x * s, z * s, 2));
      default: return RL.amp * fbm(x * s, z * s, 4);   // roll
    }
  }
  const [fl0, fl1] = L.flat;
  const [h0, h1, hg] = L.hills;
  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    const ramp = smooth(fl0, fl1, r) * (1 + (hg - 1) * smooth(h0, h1, r));
    const fm = fieldMask(x, z);
    const h = relief(x, z) * ramp + F.amp * (ridgeOf(x, z) - 0.5) * fm;
    return M.height ? M.height(x, z, h) : h;
  }
  const clears = M.clear || [];
  const cleared = (x, z) => clears.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);

  // ---------- 격자: 가운데 촘촘, 바깥으로 점점 넓게 ----------
  const G = L.grid;
  const nIn = Math.round(G.innerHalf / G.step);
  let g = 1.2;   // 바깥 칸 비율: step·(g^n − 1)/(g − 1) = farR − innerHalf
  for (let lo = 1.0001, hi = 2, k = 0; k < 40; k++) {
    g = (lo + hi) / 2;
    const span = (G.step * (Math.pow(g, G.outer) - 1)) / (g - 1);
    if (span > G.farR - G.innerHalf) hi = g; else lo = g;
  }
  const axis = [];
  for (let i = -nIn - G.outer; i <= nIn + G.outer; i++) {
    const a = Math.abs(i);
    let v;
    if (a <= nIn) v = a * G.step;
    else { const k = a - nIn; v = G.innerHalf + (G.step * g * (Math.pow(g, k) - 1)) / (g - 1); }
    axis.push(Math.sign(i) * v);
  }
  const n = axis.length;
  const pos = new Float32Array(n * n * 3);
  const col = new Float32Array(n * n * 3);
  const C = (h) => new THREE.Color(h);
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();
  const [ff0, ff1] = L.farFade;
  const noise = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    const z = axis[iz];
    for (let ix = 0; ix < n; ix++) {
      const x = axis[ix];
      const k = iz * n + ix;
      pos[k * 3] = x; pos[k * 3 + 1] = heightAt(x, z); pos[k * 3 + 2] = z;
      noise[k] = rand() * 2 - 1;
    }
  }
  // 정점색: Mx = 그 달 땅 값 (현재 달 M, 또는 opts.from 달 — 이전 달에서 바뀌는 연출, 배치 6 피드백 2라운드)
  function paint(out, Mx, tintFn) {
    const soil = C(Mx.soil), grass = C(Mx.grass), far = C(Mx.far), patch = C(Mx.patches.color);
    const snowC = Mx.snowColor ? C(Mx.snowColor) : null;
    const snowShade = Mx.snowShade ? C(Mx.snowShade) : snowC;
    const frostC = Mx.frostColor ? C(Mx.frostColor) : null;
    for (let k = 0; k < n * n; k++) {
      const x = pos[k * 3], h = pos[k * 3 + 1], z = pos[k * 3 + 2];
      const r = Math.hypot(x, z);
      const fm = fieldMask(x, z);
      const ridge = ridgeOf(x, z);
      // 색: 둘레 풀(+얼룩) → 밭 흙(+이랑 골 어둡게) → 멀리 far → 눈·서리
      const ps = Mx.patches.scale;
      const pn = fbm(x * ps + 31, z * ps - 17, 2);
      tmp.copy(grass).lerp(patch, smooth(0.1, 0.5, pn + Mx.patches.amount - 0.5));
      tmp2.copy(soil).multiplyScalar(1 - Mx.shade * (1 - ridge));
      tmp.lerp(tmp2, fm);
      tmp.lerp(far, smooth(ff0, ff1, r));
      if (snowC) {
        const sn = (Mx.snow ?? 0) + 0.22 * fbm(x * 0.07, z * 0.07, 2) + 0.15 * (ridge - 0.5) * fm;
        let cover = smooth(0.42, 0.58, sn);
        if (Mx.snowLine != null) cover = Math.max(cover, smooth(Mx.snowLine, Mx.snowLine + 1.6, h + 0.8 * fbm(x * 0.05, z * 0.05, 2)));
        tmp2.copy(snowShade).lerp(snowC, 0.55 + 0.45 * ridge);
        tmp.lerp(tmp2, cover);
      }
      if (frostC) {
        const fr = Mx.frost * smooth(-0.2, 0.6, fbm(x * 0.35, z * 0.35, 2) + 0.4 * ridge * fm);
        tmp.lerp(frostC, fr);
      }
      tmp.offsetHSL(0, 0, noise[k] * L.colorNoise);
      if (tintFn) tintFn(x, z, tmp, h);
      out[k * 3] = tmp.r; out[k * 3 + 1] = tmp.g; out[k * 3 + 2] = tmp.b;
    }
    return out;
  }
  paint(col, M, M.tint);
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let p = 0;
  for (let iz = 0; iz < n - 1; iz++) {
    for (let ix = 0; ix < n - 1; ix++) {
      const a = iz * n + ix, b = a + 1, c = a + n, d = c + 1;
      idx[p++] = a; idx[p++] = c; idx[p++] = b;   // 위(+Y)에서 볼 때 반시계
      idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (M.from != null) {   // 이전 달 땅색 (opts.from = 달 번호, opts.tintFrom = 그 색에 무대 손질) — setFrom(k)로 섞음
    const MF = { ...(L.months[M.from] || L.months[3]) };
    geo.setAttribute('colorFrom', new THREE.BufferAttribute(paint(new Float32Array(n * n * 3), MF, M.tintFrom), 3));
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  if (M.cracks?.amount) patchCracks(mat, M.cracks);
  const fromMix = { value: 1 };   // 1 = 이전 달 색 그대로 → 0 = 이 달 색
  if (M.from != null) patchFrom(mat, fromMix);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'stage_land';
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;

  const group = new THREE.Group();
  group.name = 'stage_land_group';
  group.add(mesh);

  // ---------- 풀·작물 무리 ----------
  const contains = (x, z) => fieldMask(x, z) > 0.5;
  for (const [li, T] of (M.tufts || []).entries()) {
    const im = buildTufts(T, li);
    if (im) group.add(im);
  }
  // ---------- 먼 나무 ----------
  const cols0 = (i) => C(M.trees.crowns[i % M.trees.crowns.length]);
  let crownMix = null;   // 먼 나무 수관 색: 이전 달 → 이 달 (opts.from, 모양은 이 달 것)
  if (M.trees) {
    const [trunk, crown] = buildTrees(M.trees);
    if (trunk) group.add(trunk, crown);
    const TF = M.from != null && M.fromCrowns ? (L.months[M.from] || {}).trees : null;
    if (crown?.instanceColor && TF?.crowns?.length) {
      const now = crown.instanceColor.array.slice();
      const was = new Float32Array(now.length);
      const cf = TF.crowns.map(C);
      for (let i = 0; i < crown.count; i++) {
        const c = cf[i % cf.length], l = (now[i * 3] + now[i * 3 + 1] + now[i * 3 + 2]) / 3;
        const ref = cols0(i), lr = (ref.r + ref.g + ref.b) / 3 || 1;
        const kk = l / lr;   // 그루마다 밝기 흔들림은 그대로
        was[i * 3] = c.r * kk; was[i * 3 + 1] = c.g * kk; was[i * 3 + 2] = c.b * kk;
      }
      crownMix = (k) => {   // k = 1 이전 달 → 0 이 달
        const a = crown.instanceColor.array;
        for (let j = 0; j < a.length; j++) a[j] = now[j] + (was[j] - now[j]) * k;
        crown.instanceColor.needsUpdate = true;
      };
      crownMix(1);
    }
  }

  function buildTufts(T, li) {
    if (!T.count) return null;
    const geoT = tuftGeometry(T.mode === 'rows' && T.h[1] < 0.3 ? 'stubble' : 'blades');
    const im = new THREE.InstancedMesh(geoT, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), T.count);
    im.name = `stage_tufts_${li}`;
    im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const cols = T.colors.map(C);
    let made = 0;
    for (let tries = 0; made < T.count && tries < T.count * 20; tries++) {
      let x, z;
      if (T.mode === 'ring') {
        const [r0, r1] = T.r;
        const rr = Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0));
        const a = rand() * TAU;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        if (fieldMask(x, z) > 0.3) continue;
      } else {
        const rr = R * 1.15 * Math.sqrt(rand());
        const a = rand() * TAU;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        if (fieldMask(x, z) < 0.6) continue;
        if (T.mode === 'rows' || T.mode === 'sprouts') {   // 이랑 꼭대기에 맞춤
          const u = x * fc + z * fs, w = -x * fs + z * fc;
          const u2 = Math.round(u / F.spacing) * F.spacing;
          x = u2 * fc - w * fs; z = u2 * fs + w * fc;
        }
      }
      if (cleared(x, z)) continue;
      const h = T.h[0] + rand() * (T.h[1] - T.h[0]);
      q.setFromAxisAngle(up, rand() * TAU);
      s.set(0.6 + h * 0.8, h, 0.6 + h * 0.8);
      v.set(x, heightAt(x, z) - 0.02, z);
      im.setMatrixAt(made, m4.compose(v, q, s));
      tmp.copy(cols[Math.floor(rand() * cols.length)]).offsetHSL(0, 0, (rand() - 0.5) * 0.06);
      im.setColorAt(made, tmp);
      made++;
    }
    im.count = made;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    return im;
  }

  function buildTrees(T) {
    const TL = L.trees;
    const count = Math.round(TL.count * (T.density ?? 1));
    if (!count) return [];
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1, 6, 1);
    trunkGeo.translate(0, 0.5, 0);
    paintGradient(trunkGeo, 0.7, 1);
    let crownGeo;
    if (T.shape === 'cone') { crownGeo = new THREE.ConeGeometry(1, 2.4, 7, 1); crownGeo.translate(0, 1.0, 0); }
    else if (T.shape === 'bare') crownGeo = branchGeometry();
    else { crownGeo = new THREE.IcosahedronGeometry(1, 1); crownGeo.scale(1, 0.85, 1); }
    paintGradient(crownGeo, 0.72, 1.05);
    const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#5A4636', vertexColors: true, roughness: 1 }), count);
    const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: T.shape !== 'bare' }), count);
    trunk.name = 'stage_tree_trunks';
    crown.name = 'stage_tree_crowns';
    const cols = T.crowns.map(C);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const pts = [];
    const [r0, r1] = TL.r;
    for (let tries = 0; pts.length < count && tries < count * 40; tries++) {
      const rr = Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0));
      const a = rand() * TAU;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const md = TL.minDist * (rr / r0);
      if (cleared(x, z)) continue;
      if (pts.some((pp) => (pp[0] - x) ** 2 + (pp[1] - z) ** 2 < md * md)) continue;
      pts.push([x, z]);
    }
    pts.forEach(([x, z], i) => {
      const ht = (TL.h[0] + rand() * (TL.h[1] - TL.h[0])) * T.scale;
      const y = heightAt(x, z) - 0.2;
      const lean = (rand() - 0.5) * 0.12;
      q.setFromAxisAngle(up, rand() * TAU);
      const trunkH = T.shape === 'cone' ? ht * 0.25 : T.shape === 'bare' ? ht * 0.55 : ht * 0.45;
      v.set(x, y, z); s.set(ht * 0.18, trunkH, ht * 0.18);
      trunk.setMatrixAt(i, m4.compose(v, q, s));
      const cw = T.shape === 'bare' ? ht * 0.5 : T.shape === 'cone' ? ht * 0.3 : ht * 0.32;
      v.set(x + lean * ht, y + trunkH + (T.shape === 'round' ? cw * 0.6 : 0), z);
      s.set(cw, T.shape === 'cone' ? ht * 0.32 : cw, cw);
      crown.setMatrixAt(i, m4.compose(v, q, s));
      crown.setColorAt(i, tmp.copy(cols[i % cols.length]).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
    });
    trunk.count = crown.count = pts.length;
    for (const im of [trunk, crown]) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
    if (crown.instanceColor) crown.instanceColor.needsUpdate = true;
    return [trunk, crown];
  }

  return {
    group, mesh, fieldR: R, state: M,
    heightAt, fieldMask, contains,
    /** 이전 달 땅색 섞기 (opts.from 줬을 때만): k = 1 이전 달 → 0 이 달 */
    setFrom(k) { fromMix.value = k; crownMix?.(k); },
  };
}

// ---------- 모양 ----------
function paintGradient(geo, lo, hi) {   // 아래 어둡게 → 위 밝게 (정점색, 인스턴스 색과 곱해짐)
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const P = geo.attributes.position;
  const c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const t = (P.getY(i) - min.y) / Math.max(max.y - min.y, 1e-6);
    c.fill(lo + (hi - lo) * t, i * 3, i * 3 + 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

function tuftGeometry(kind) {   // 높이 1, 바닥 y 0 — 인스턴스가 (폭, 높이, 폭)으로 늘림
  const parts = [];
  const blades = kind === 'stubble' ? 5 : 4;
  for (let i = 0; i < blades; i++) {
    const g = kind === 'stubble' ? new THREE.CylinderGeometry(0.03, 0.035, 1, 4, 1, true) : new THREE.ConeGeometry(0.07, 1, 3, 1);
    g.translate(0, 0.5, 0);
    const a = (i / blades) * Math.PI * 2;
    const tilt = kind === 'stubble' ? 0.08 : 0.32;
    g.rotateX(Math.sin(a) * tilt);
    g.rotateZ(Math.cos(a) * tilt);
    g.translate(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07);
    parts.push(kind === 'stubble' ? g : g.toNonIndexed());
  }
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  parts.forEach((g) => g.dispose());
  paintGradient(merged, 0.5, 1);
  return merged;
}

function branchGeometry() {   // 잎 없는 가지: 가는 원뿔 5개가 바깥 위로 (크기 ≈ 1)
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.ConeGeometry(0.06, 1.3, 4, 1);
    g.translate(0, 0.65, 0);
    const a = (i / 5) * Math.PI * 2 + 0.4;
    g.rotateX(Math.sin(a) * 0.55);
    g.rotateZ(Math.cos(a) * 0.55);
    parts.push(g.toNonIndexed());
  }
  const m = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return m;
}

// 가뭄 균열: 월드 xz Voronoi 경계(F2 − F1)를 어둡게 — 정점 해상도와 무관하게 가는 선
function patchFrom(mat, uMix) {   // 정점색 = mix(이 달, 이전 달, uFromMix) — 앞 onBeforeCompile(균열·무대 손질)과 이어 붙음
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.uFromMix = uMix;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 colorFrom;\nuniform float uFromMix;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, colorFrom, uFromMix);');
  };
  mat.customProgramCacheKey = () => prevKey() + '|from';
}

function patchCracks(mat, K) {
  const color = new THREE.Color(K.color);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCrackScale = { value: K.scale };
    sh.uniforms.uCrackWidth = { value: K.width };
    sh.uniforms.uCrackAmt = { value: K.amount };
    sh.uniforms.uCrackColor = { value: color };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLandXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLandXZ = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vLandXZ;
        uniform float uCrackScale; uniform float uCrackWidth; uniform float uCrackAmt; uniform vec3 uCrackColor;
        vec2 crackHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        float crackEdge(vec2 x) {
          vec2 n = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)); vec2 o = crackHash(n + g);
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
          return d2 - d1;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ce = crackEdge(vLandXZ * uCrackScale);
        float ce2 = crackEdge(vLandXZ * uCrackScale * 2.7 + 7.0);
        float crack = max(1.0 - smoothstep(uCrackWidth * 0.5, uCrackWidth, ce), 0.6 * (1.0 - smoothstep(uCrackWidth * 0.35, uCrackWidth * 0.7, ce2)));
        crack *= uCrackAmt * (1.0 - smoothstep(60.0, 140.0, length(vLandXZ)));
        diffuseColor.rgb = mix(diffuseColor.rgb, uCrackColor, crack);`);
  };
  mat.customProgramCacheKey = () => 'stage_land_cracks';
}
