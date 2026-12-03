// 공용 노이즈 (배치 2 계약, design-works/algorithms.md #05 #06 #07) — 순수 함수, Three.js 의존 없음.
// 쓰는 곳: m03 Curl Noise 꽃가루 · m09 fBm 대지·Flow Field · 헛간 굴뚝 Curl Noise 연기 · 그 밖 자유.
// 같은 seed = 같은 결과. 출력 범위: noise2/noise3 ≈ [-1, 1], fbm ≈ [-1, 1](진폭 합으로 정규화).

/** 시드 고정 난수 [0, 1) — mulberry32 */
export function mulberry32(seed = 1) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GRAD3 = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0,
  1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1,
  0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1,
]);
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const F3 = 1 / 3;
const G3 = 1 / 6;

/**
 * 시드 노이즈 묶음. 예: const N = createNoise(7); N.fbm2(x * 0.02, z * 0.02, { octaves: 4 })
 * @returns {{ noise2, noise3, fbm2, fbm3, curl2, curl3 }}
 */
export function createNoise(seed = 1) {
  const rand = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  const perm = new Uint8Array(512);
  const permMod12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; permMod12[i] = perm[i] % 12; }

  /** 2D simplex ≈ [-1, 1] */
  function noise2(xin, yin) {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) { const g = permMod12[ii + perm[jj]] * 3; t0 *= t0; n += t0 * t0 * (GRAD3[g] * x0 + GRAD3[g + 1] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) { const g = permMod12[ii + i1 + perm[jj + j1]] * 3; t1 *= t1; n += t1 * t1 * (GRAD3[g] * x1 + GRAD3[g + 1] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) { const g = permMod12[ii + 1 + perm[jj + 1]] * 3; t2 *= t2; n += t2 * t2 * (GRAD3[g] * x2 + GRAD3[g + 1] * y2); }
    return 70 * n;
  }

  /** 3D simplex ≈ [-1, 1] */
  function noise3(xin, yin, zin) {
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
    const t = (i + j + k) * G3;
    const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    const corner = (tt, gi, x, y, z) => {
      if (tt <= 0) return 0;
      const g = gi * 3; tt *= tt;
      return tt * tt * (GRAD3[g] * x + GRAD3[g + 1] * y + GRAD3[g + 2] * z);
    };
    const n = corner(0.6 - x0 * x0 - y0 * y0 - z0 * z0, permMod12[ii + perm[jj + perm[kk]]], x0, y0, z0)
      + corner(0.6 - x1 * x1 - y1 * y1 - z1 * z1, permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x1, y1, z1)
      + corner(0.6 - x2 * x2 - y2 * y2 - z2 * z2, permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x2, y2, z2)
      + corner(0.6 - x3 * x3 - y3 * y3 - z3 * z3, permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x3, y3, z3);
    return 32 * n;
  }

  /** fBm (#06): 옥타브 합 / 진폭 합 ≈ [-1, 1] */
  function fbm2(x, y, { octaves = 4, lacunarity = 2, gain = 0.5 } = {}) {
    let sum = 0, amp = 1, norm = 0, f = 1;
    for (let o = 0; o < octaves; o++) { sum += amp * noise2(x * f, y * f); norm += amp; amp *= gain; f *= lacunarity; }
    return sum / norm;
  }
  function fbm3(x, y, z, { octaves = 4, lacunarity = 2, gain = 0.5 } = {}) {
    let sum = 0, amp = 1, norm = 0, f = 1;
    for (let o = 0; o < octaves; o++) { sum += amp * noise3(x * f, y * f, z * f); norm += amp; amp *= gain; f *= lacunarity; }
    return sum / norm;
  }

  /** Curl Noise 2D (#07): 퍼텐셜 ψ = noise3(x, y, t)의 회전 (∂ψ/∂y, −∂ψ/∂x). 발산 없음. out = [vx, vy] */
  function curl2(x, y, t = 0, eps = 1e-3, out = [0, 0]) {
    const dy = (noise3(x, y + eps, t) - noise3(x, y - eps, t)) / (2 * eps);
    const dx = (noise3(x + eps, y, t) - noise3(x - eps, y, t)) / (2 * eps);
    out[0] = dy; out[1] = -dx;
    return out;
  }

  /** Curl Noise 3D (#07): 오프셋한 세 노이즈를 벡터 퍼텐셜로 쓴 ∇×ψ. out = [vx, vy, vz] */
  function curl3(x, y, z, eps = 1e-3, out = [0, 0, 0]) {
    const a = (px, py, pz) => noise3(px, py, pz);
    const b = (px, py, pz) => noise3(px + 31.4, py - 17.2, pz + 9.7);
    const c = (px, py, pz) => noise3(px - 23.1, py + 41.8, pz - 5.3);
    const d = 2 * eps;
    const dcy = (c(x, y + eps, z) - c(x, y - eps, z)) / d;
    const dbz = (b(x, y, z + eps) - b(x, y, z - eps)) / d;
    const daz = (a(x, y, z + eps) - a(x, y, z - eps)) / d;
    const dcx = (c(x + eps, y, z) - c(x - eps, y, z)) / d;
    const dbx = (b(x + eps, y, z) - b(x - eps, y, z)) / d;
    const day = (a(x, y + eps, z) - a(x, y - eps, z)) / d;
    out[0] = dcy - dbz; out[1] = daz - dcx; out[2] = dbx - day;
    return out;
  }

  return { noise2, noise3, fbm2, fbm3, curl2, curl3 };
}
