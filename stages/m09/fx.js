// 9월 한붓 균열 (TSP Art #31) + 앞 달 색 섞기 — stages/m09.js · stages/m10.js가 함께 씀 (배치 6 피드백 2라운드, 사용자 2026-12-10 ★ 승인)
// 9월 = 메마름에 따라 균열이 길어지고 넓어짐 · 10월 = 착지 때 9월 끝 균열(경로 전체)이 놓였다가 먼 끝에서부터 거꾸로 메워짐.
// 수치 = CONFIG.stages[9].crack (두 달 모두 9월 수치를 읽음 — 같은 시드 = 같은 균열)
import { mulberry32 } from '../../src/algo/noise.js';
import { PoissonSampler } from '../../src/algo/poisson.js';

const fx = (v) => Number(v).toFixed(5);
export const glslColor = (THREE, hex) => { const c = new THREE.Color(hex); return `vec3(${fx(c.r)}, ${fx(c.g)}, ${fx(c.b)})`; };
export const sub01 = (k, [a, b]) => Math.min(1, Math.max(0, (k - a) / (b - a)));
export const smooth01 = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

/**
 * 한붓 균열 띠 하나 (Mesh). H = 땅 높이 heightAt, fieldR = 밭 반지름(안쪽만 촘촘히), CK = CONFIG.stages[9].crack.
 * widthU = 반폭 halfW[0] → [1] 보간 유니폼 (9월 = 메마름), sun = 키 빛 위치(Vector3 — 해 쪽 입술이 밝음, 없으면 CK.sunXZ).
 * 반환 { mesh, openU(갈라진 길이 m), total(경로 전체 길이 m), headAt(s, out) = 길이 s 자리(땅 위), haloField() = 마른 후광 거리장 }
 * 배치 7 b1: 경로 전체를 밭 가운데 둘레로 돌려 첫 구간이 CK.aim(카메라 쪽)을 향하게 — 처음 갈라진 CK.start m가 착지 화면 아래로 뻗음
 */
export function buildCrack(THREE, { H, fieldR, CK, widthU, sun = null, name = 'm09_crack' }) {
  const pts = crackSpots(CK);
  const order = tspPath(pts, CK.twoOptPasses);                // order[0] = 밭 가운데
  const NODES = order.length;
  if (CK.aim && NODES > 1) {                                  // 강체 회전 = 거리 그대로 → TSP 순서도 그대로
    const b = order[1];
    const rot = Math.atan2(CK.aim[1], CK.aim[0]) - Math.atan2(pts[b * 2 + 1], pts[b * 2]);
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i], z = pts[i + 1];
      pts[i] = x * c - z * s; pts[i + 1] = x * s + z * c;
    }
  }

  // 갈지자 균열 선: 경로 구간마다 가운데 점을 옆으로 흔들기(중점 변위, jag 깊이) → 촘촘한 꺾은선
  const line = [pts[0], pts[1]];
  {
    const r = mulberry32(CK.seed + 7);
    const sub = (ax, az, bx, bz, depth) => {
      if (depth === 0) { line.push(bx, bz); return; }
      const len = Math.hypot(bx - ax, bz - az);
      const d = (r() * 2 - 1) * CK.jagAmp * len;
      const mx = (ax + bx) / 2 - ((bz - az) / len) * d, mz = (az + bz) / 2 + ((bx - ax) / len) * d;
      sub(ax, az, mx, mz, depth - 1);
      sub(mx, mz, bx, bz, depth - 1);
    };
    for (let k = 1; k < NODES; k++) {
      const a = order[k - 1], b = order[k];
      sub(pts[a * 2], pts[a * 2 + 1], pts[b * 2], pts[b * 2 + 1], CK.jag);
    }
  }

  // 균열 띠: 꺾은선을 땅 높이에 붙인 리본 1개. 정점 셰이더가 폭을 펼치고(넓어짐·끝 가늘게·멀면 최소 화면 폭), 누적 길이 aS ≤ 갈라진 길이만 보임
  const cp = [], cperp = [], cside = [], cs = [], cidx = [];
  const wSide = CK.halfW[1] * 1.1;
  const segS = [0];                                           // 꺾은선 점 k/2까지 누적 길이 (headAt·후광 거리장)
  let total = 0;
  for (let k = 2; k < line.length; k += 2) {
    const ax = line[k - 2], az = line[k - 1], bx = line[k], bz = line[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    segS.push(total + len);
    if (len < 1e-4) continue;
    const nx = -(bz - az) / len, nz = (bx - ax) / len;
    const step = Math.hypot(ax, az) < fieldR + 3 ? CK.step : CK.step * 3;   // 밭 이랑 위만 촘촘히 (바깥 땅은 매끈)
    const steps = Math.max(1, Math.ceil(len / step));
    const base = cs.length;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      const y = Math.max(H(x, z), H(x + nx * wSide, z + nz * wSide), H(x - nx * wSide, z - nz * wSide)) + CK.lift;
      for (const side of [-1, 1]) { cp.push(x, y, z); cperp.push(nx, nz); cside.push(side); cs.push(total + len * u); }
      if (s > 0) {
        const a = base + (s - 1) * 2;
        cidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    total += len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  geo.setAttribute('aPerp', new THREE.Float32BufferAttribute(cperp, 2));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(cside, 1));
  geo.setAttribute('aS', new THREE.Float32BufferAttribute(cs, 1));
  geo.setIndex(cidx);
  geo.computeBoundingSphere();
  const openU = { value: CK.start };
  const mat = new THREE.MeshLambertMaterial({
    color: '#FFFFFF', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  let sx = CK.sunXZ?.[0] ?? -1, sz = CK.sunXZ?.[1] ?? 0;
  if (sun) { sx = sun.x; sz = sun.z; }
  const sl = Math.hypot(sx, sz) || 1;
  mat.onBeforeCompile = (sh) => crackShader(sh, THREE, CK, openU, widthU, [sx / sl, sz / sl]);
  mat.customProgramCacheKey = () => 'm09-crack';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};

  /** 갈라진 길이 s 자리 (땅 위 lift) → out (Vector3) */
  function headAt(s, out) {
    const t = Math.min(Math.max(s, 0), total);
    let lo = 0, hi = segS.length - 1;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (segS[m] <= t) lo = m; else hi = m; }
    const L = segS[hi] - segS[lo], u = L > 1e-6 ? (t - segS[lo]) / L : 0;
    const x = line[lo * 2] + (line[hi * 2] - line[lo * 2]) * u, z = line[lo * 2 + 1] + (line[hi * 2 + 1] - line[lo * 2 + 1]) * u;
    return out.set(x, H(x, z) + CK.lift, z);
  }

  /**
   * 마른 후광 거리장 (9월 땅 셰이더가 읽음 — 띠 메시를 넓히면 이랑에 묻히므로 땅 색으로): 원판(반지름 R) 격자 N×N에
   * 칸마다 가장 가까운 균열 점까지 거리 d(m, ≤ maxD) · 그 점의 누적 길이 s(m). HalfFloat RG + 선형 보간. 반환 { texture, R }
   */
  function haloField(N, maxD) {
    const R = CK.r + maxD + 1, cell = (2 * R) / N;
    const S = new Float32Array(N * N).fill(1e4), D = new Float32Array(N * N).fill(maxD);
    const rr = Math.ceil(maxD / cell);
    for (let k = 1; k < segS.length; k++) {
      const ax = line[(k - 1) * 2], az = line[(k - 1) * 2 + 1], bx = line[k * 2], bz = line[k * 2 + 1];
      const L = segS[k] - segS[k - 1];
      const n = Math.max(1, Math.ceil(L / (cell * 0.75)));
      for (let q = 0; q <= n; q++) {
        const u = q / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u, sv = segS[k - 1] + L * u;
        const ci = Math.floor((x + R) / cell), cj = Math.floor((z + R) / cell);
        for (let j = Math.max(0, cj - rr); j <= Math.min(N - 1, cj + rr); j++) {
          const tz = -R + (j + 0.5) * cell - z;
          for (let i = Math.max(0, ci - rr); i <= Math.min(N - 1, ci + rr); i++) {
            const tx = -R + (i + 0.5) * cell - x;
            const d = Math.sqrt(tx * tx + tz * tz), t = j * N + i;
            if (d < D[t]) { D[t] = d; S[t] = sv; }
          }
        }
      }
    }
    const data = new Uint16Array(N * N * 2);
    for (let t = 0; t < N * N; t++) { data[t * 2] = THREE.DataUtils.toHalfFloat(S[t]); data[t * 2 + 1] = THREE.DataUtils.toHalfFloat(D[t]); }
    const texture = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.HalfFloatType);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return { texture, R };
  }
  return { mesh, openU, total, headAt, haloField };
}

/** 밭 가운데를 첫 점으로 원판 안 Poisson Disk — 넘치면 먼 것부터 버림. 반환 납작 [x0, z0(가운데), …] */
function crackSpots(CK) {
  const ps = new PoissonSampler({
    minDist: CK.minDist,
    bounds: { minX: -CK.r, maxX: CK.r, minZ: -CK.r, maxZ: CK.r },
    contains: (x, z) => Math.hypot(x, z) <= CK.r,
    seed: CK.seed,
  });
  ps.add(0, 0);
  ps.fill({ k: 30 });
  const rest = [];
  for (let i = 1; i < ps.count; i++) rest.push([ps.points[i * 2], ps.points[i * 2 + 1]]);
  rest.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  rest.length = Math.min(rest.length, CK.count);
  return Float64Array.from([0, 0, ...rest.flat()]);
}

/**
 * TSP Art (#31) — 열린 경로, 시작점 고정 (works/m09.js tspPath 그대로).
 * pts = 납작 [x0, z0, x1, z1, …], 0번 = 시작(밭 가운데). 가까운 점 잇기로 초기 경로 → 2-opt(구간 뒤집기)로
 * 교차를 풀며 다듬음. 열린 경로라 마지막 점은 돌아오지 않음 (끝 간선 없음). 반환 = 방문 순서 (order[0] = 0)
 */
export function tspPath(pts, passes) {
  const n = pts.length / 2;
  const d = (a, b) => Math.hypot(pts[a * 2] - pts[b * 2], pts[a * 2 + 1] - pts[b * 2 + 1]);
  const order = [0];
  const used = new Uint8Array(n);
  used[0] = 1;
  for (let k = 1; k < n; k++) {
    const last = order[k - 1];
    let best = -1, bd = Infinity;
    for (let j = 0; j < n; j++) if (!used[j]) { const dd = d(last, j); if (dd < bd) { bd = dd; best = j; } }
    used[best] = 1;
    order.push(best);
  }
  // 2-opt: 간선 (i-1,i)·(j,j+1)을 (i-1,j)·(i,j+1)로 — order[i..j] 뒤집기. j가 끝이면 뒤 간선 없음
  for (let pass = 0; pass < passes; pass++) {
    let improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = order[i - 1], b = order[i], c = order[j], e = j + 1 < n ? order[j + 1] : -1;
        const before = d(a, b) + (e >= 0 ? d(c, e) : 0);
        const after = d(a, c) + (e >= 0 ? d(b, e) : 0);
        if (after < before - 1e-6) {
          for (let l = i, r = j; l < r; l++, r--) { const tmp = order[l]; order[l] = order[r]; order[r] = tmp; }
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return order;
}

/**
 * 균열 띠 셰이더 (works/m09.js furrowShader에서): 정점마다 경로 가운데 + 옆 방향(aPerp)·쪽(aSide).
 * 반폭 = widthU에 따라 halfW[0] → [1] × 길이 따라 흔들림 × 끝(갈라지는 머리) 가늘게, 멀면 거리 × screenHalf 이상
 * (부감에서도 선 하나). aS(누적 길이) > 갈라진 길이면 버림. 가운데 = 갈라진 속(짙음), 가장자리 = 들뜬 마른 흙(가까이에서만)
 */
function crackShader(sh, THREE, CK, openU, widthU, sunXZ) {
  sh.uniforms.uOpen = openU;
  sh.uniforms.uCrackW = widthU;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 aPerp;
      attribute float aSide;
      attribute float aS;
      uniform float uOpen;
      uniform float uCrackW;
      varying float vSide;
      varying float vSun;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(0.0, 1.0, 0.0);
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1.0, 0.0, 0.0);
      #endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float m09d = -(modelViewMatrix * vec4(position, 1.0)).z;
      float m09tip = smoothstep(0.0, ${fx(CK.tipLen)}, uOpen - aS);
      float m09wob = 1.0 + ${fx(CK.wobble)} * (0.6 * sin(aS * 1.7) + 0.4 * sin(aS * 0.53 + 1.3));
      float m09base = mix(${fx(CK.halfW[0])}, ${fx(CK.halfW[1])}, uCrackW) * m09wob * m09tip;
      float m09hw = max(m09base, m09d * ${fx(CK.screenHalf)} * (0.35 + 0.65 * m09tip));
      transformed.xz += aPerp * aSide * m09hw;
      vSide = aSide;
      vSun = aSide * dot(aPerp, vec2(${fx(sunXZ[0])}, ${fx(sunXZ[1])}));   // +1 = 해 쪽 가장자리
      vCut = uOpen - aS;
      vNear = m09base / m09hw;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vSide;
      varying float vSun;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (vCut < 0.0) discard;
      // 단면 (배치 7 b1): 가운데 = 갈라진 속(짙음) → 벽(해를 마주 보는 쪽 벽이 조금 밝음) → 가장자리 들뜬 흙 입술(해 쪽이 밝음). 멀면 짙은 선 하나
      float m09a = abs(vSide);
      float m09lipK = smoothstep(${fx(CK.lipAt[0])}, ${fx(CK.lipAt[1])}, m09a) * vNear;
      float m09wall = smoothstep(0.0, ${fx(CK.lipAt[0])}, m09a);
      vec3 m09in = mix(${glslColor(THREE, CK.deep)}, ${glslColor(THREE, CK.wall)}, m09wall * m09wall * mix(0.45, 1.0, clamp(0.5 - 0.5 * vSun, 0.0, 1.0)) * vNear);
      vec3 m09lip = mix(${glslColor(THREE, CK.lip)} * ${fx(CK.lipShade)}, ${glslColor(THREE, CK.lipSun)}, clamp(0.5 + 0.5 * vSun, 0.0, 1.0));
      diffuseColor.rgb *= mix(m09in, m09lip, m09lipK);`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * ${fx(CK.fogK)});
      #endif`);
}

/**
 * 앞 달 색 섞기 (공용 _land.js 수정 없음): 인스턴스 색 재질(먼 나무 왕관 stage_tree_crowns 등)에 고리를 담아
 * 색 × mix(1, 앞 달 평균색 / 이 달 평균색, uFrom) — 그루마다 흔들림은 그대로 두고 색조만 앞 달로. uFrom = { value } (1 앞 달 → 0 이 달)
 */
export function patchFromTint(THREE, mat, { fromColors, toColors, uFrom, key }) {
  if (!mat) return;
  const avg = (list) => {
    const c = new THREE.Color(0, 0, 0);
    for (const h of list) c.add(new THREE.Color(h));
    return c.multiplyScalar(1 / list.length);
  };
  const a = avg(fromColors), b = avg(toColors);
  const ratio = `vec3(${fx(a.r / Math.max(b.r, 1e-3))}, ${fx(a.g / Math.max(b.g, 1e-3))}, ${fx(a.b / Math.max(b.b, 1e-3))})`;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uTintFrom = uFrom;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTintFrom;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(1.0), ${ratio}, uTintFrom);`);
  };
  mat.customProgramCacheKey = () => `${prevKey()}|${key}`;
  mat.needsUpdate = true;
}

/**
 * 균열 머리 먼지 + 짧은 빛 (배치 7 b1 — 9월 클릭마다): Points 하나, 자리 SLOTS개를 돌려 씀 (CPU = 유니폼 몇 개).
 * 자리마다 먼지 B.count알(머리에서 퍼지며 솟았다 가라앉고 흐려짐) + 빛 1알(HDR 색 → 블룸, flashDur s에 꺼짐 — 빛은 follow(i, p)로 머리를 따라감).
 * 조명 없는 재질 → 밝기 B.light 곱, 안개는 손으로 (scene.fog 값을 update에서). fire(p, now) → 자리 번호
 */
export function crackBurst(THREE, B) {
  const SLOTS = 4, n = B.count + 1;
  const total = SLOTS * n;
  const aSlot = new Float32Array(total), aR = new Float32Array(total * 4);
  let seed = 0x9e3779b9 ^ (B.seed ?? 917);
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let s = 0; s < SLOTS; s++) {
    for (let k = 0; k < n; k++) {
      const i = s * n + k;
      aSlot[i] = s;
      aR.set(k === 0 ? [0, 0, 1, -1] : [rnd() * Math.PI * 2, 0.4 + 0.6 * rnd(), 0.6 + 0.8 * rnd(), rnd()], i * 4);   // 방향 · 빠르기 · 크기 · 위상 (w < 0 = 빛)
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3));
  geo.setAttribute('aSlot', new THREE.BufferAttribute(aSlot, 1));
  geo.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
  const U = {
    uO: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) },
    uF: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) },
    uT0: { value: new THREE.Vector4(-1e4, -1e4, -1e4, -1e4) },
    uNow: { value: 0 }, uScale: { value: 1 },
    uFogCol: { value: new THREE.Color() }, uFogNear: { value: 10 }, uFogFar: { value: 100 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute float aSlot; attribute vec4 aR;
      uniform vec3 uO[${SLOTS}]; uniform vec3 uF[${SLOTS}]; uniform vec4 uT0; uniform float uNow, uScale, uFogNear, uFogFar;
      varying float vA; varying float vFlash; varying float vFog;
      void main() {
        int si = int(aSlot + 0.5);
        float t0 = si == 0 ? uT0.x : si == 1 ? uT0.y : si == 2 ? uT0.z : uT0.w;
        vec3 o = si == 0 ? uO[0] : si == 1 ? uO[1] : si == 2 ? uO[2] : uO[3];
        vec3 f = si == 0 ? uF[0] : si == 1 ? uF[1] : si == 2 ? uF[2] : uF[3];
        float t = uNow - t0;
        vec3 p; float sz;
        if (aR.w < 0.0) {                                  // 빛
          vFlash = 1.0;
          float k = t / ${fx(B.flashDur)};
          vA = t < 0.0 ? 0.0 : smoothstep(0.0, 0.06, t) * exp(-k * 2.2) * step(k, 2.5);
          p = f + vec3(0.0, ${fx(B.flashY)}, 0.0);
          sz = ${fx(B.flashSize)} * (0.8 + 0.4 * smoothstep(0.0, 0.3, t));
        } else {                                           // 먼지
          vFlash = 0.0;
          float life = ${fx(B.life)} * (0.7 + 0.6 * aR.w);
          float k = clamp(t / life, 0.0, 1.0);
          vec2 dir = vec2(cos(aR.x), sin(aR.x));
          float dd = ${fx(B.spread)} * aR.y * (1.0 - exp(-t * ${fx(B.drag)})) / ${fx(B.drag)};
          float up = ${fx(B.up)} * aR.y * t - 0.5 * ${fx(B.fall)} * t * t;
          p = o + vec3(dir.x * dd, max(up, 0.0) + 0.04, dir.y * dd);
          vA = t < 0.0 ? 0.0 : smoothstep(0.0, 0.05, t) * (1.0 - k) * (1.0 - k) * step(t, life);
          sz = ${fx(B.size)} * aR.z * (0.6 + 1.6 * k);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float depth = -mv.z;
        vFog = smoothstep(uFogNear, uFogFar, depth);
        gl_PointSize = vA > 0.003 ? min(sz * uScale / max(depth, 0.3), 96.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uFogCol;
      varying float vA; varying float vFlash; varying float vFog;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = vFlash > 0.5 ? pow(max(1.0 - d, 0.0), 2.0) : (1.0 - smoothstep(0.35, 1.0, d));
        vec3 c = vFlash > 0.5 ? ${glslColor(THREE, B.flash)} * ${fx(B.flashHdr)} : ${glslColor(THREE, B.color)} * ${fx(B.light)};
        gl_FragColor = vec4(mix(c, uFogCol, vFog * ${fx(B.fogK)}), a * vA * (vFlash > 0.5 ? 1.0 : ${fx(B.opacity)}));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'm09_crack_burst';
  points.frustumCulled = false;
  points.raycast = () => {};
  points.renderOrder = 2;
  let next = 0;
  const keys = ['x', 'y', 'z', 'w'];
  return {
    points,
    /** 자리 하나에 터뜨림: 먼지·빛 모두 p에서 */
    fire(p, now) {
      const i = next; next = (next + 1) % SLOTS;
      U.uO.value[i].copy(p); U.uF.value[i].copy(p);
      U.uT0.value[keys[i]] = now;
      return i;
    },
    /** 빛만 머리를 따라감 */
    follow(i, p) { U.uF.value[i].copy(p); },
    update(now, scale, fog) {
      U.uNow.value = now;
      U.uScale.value = scale;
      if (fog) { U.uFogCol.value.copy(fog.color); U.uFogNear.value = fog.near; U.uFogFar.value = fog.far; }
    },
  };
}

/**
 * 튀는 알갱이 (배치 8 — 9월 균열 흙 튐 · 12월 큰 새싹 눈 가루가 함께 씀): Points 하나, 자리 B.slots개를 돌려 씀 (CPU = 유니폼 몇 개).
 * 자리마다 B.count알이 터진 점 p에서 dir(xz, 길이 1 — 없으면 둘레 고르게) 양옆(side ±1)으로 speed·up 속도로 튀어 중력 grav로 떨어지고
 * p 높이에 내려앉아 rest s 놓였다가 fade s에 사라짐. 색 = dark ↔ light 알마다, 조명 없음 → 밝기 uLight(무대가 바꿈) · 안개는 손으로.
 * fire(p, now, dir = null, both = true) → 자리 번호. update(now, scale, fog)
 */
export function soilSpray(THREE, B, name = 'm09_soil_spray') {
  const SL = B.slots, n = B.count, total = SL * n;
  const aSlot = new Float32Array(total), aR = new Float32Array(total * 4);
  const r = mulberry32(B.seed ?? 941);
  for (let s = 0; s < SL; s++) {
    for (let k = 0; k < n; k++) {
      const i = s * n + k;
      aSlot[i] = s;
      aR.set([(r() * 2 - 1), r(), r(), k % 2 ? 1 : -1], i * 4);   // 방향 흔들림 · 빠르기 · 크기·색 · 쪽
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3));
  geo.setAttribute('aSlot', new THREE.BufferAttribute(aSlot, 1));
  geo.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
  const U = {
    uO: { value: Array.from({ length: SL }, () => new THREE.Vector3(0, -1e4, 0)) },
    uD: { value: Array.from({ length: SL }, () => new THREE.Vector3()) },   // xz 방향 · z 자리: w 없음 → y = 1 둘레 고르게
    uT0: { value: new Float32Array(SL).fill(-1e4) },
    uNow: { value: 0 }, uScale: { value: 1 }, uLight: { value: B.lightK ?? 1 },
    uFogCol: { value: new THREE.Color() }, uFogNear: { value: 10 }, uFogFar: { value: 100 },
  };
  const life = B.rest + B.fade;
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute float aSlot; attribute vec4 aR;
      uniform vec3 uO[${SL}]; uniform vec3 uD[${SL}]; uniform float uT0[${SL}];
      uniform float uNow, uScale, uFogNear, uFogFar;
      varying float vA; varying float vC; varying float vFog;
      void main() {
        int si = int(aSlot + 0.5);
        vec3 o = uO[si]; vec3 dd = uD[si];
        float t = uNow - uT0[si];
        // 방향: dir에 수직인 양옆(쪽 aR.w) ± spread, dir이 없으면(dd.y > 0.5) 둘레 고르게
        float base = dd.y > 0.5 ? (aR.x + 1.0) * 3.14159 + aR.z * 6.2832 : atan(dd.x * aR.w, -dd.z * aR.w) + aR.x * ${fx(B.spread)};
        vec2 dir = vec2(cos(base), sin(base));
        float sp = mix(${fx(B.speed[0])}, ${fx(B.speed[1])}, aR.y);
        float vu = mix(${fx(B.up[0])}, ${fx(B.up[1])}, fract(aR.y * 7.31 + aR.z));
        float tl = 2.0 * vu / ${fx(B.grav)};                     // 내려앉는 시각
        float tf = min(t, tl);
        vec3 p = o + vec3(dir.x * sp * tf, max(vu * tf - 0.5 * ${fx(B.grav)} * tf * tf, 0.0) + 0.02, dir.y * sp * tf);
        float rest = t - tl;
        vA = (t < 0.0 || rest > ${fx(life)}) ? 0.0 : 1.0 - smoothstep(${fx(B.rest)}, ${fx(life)}, rest);
        vC = aR.z;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float depth = -mv.z;
        vFog = smoothstep(uFogNear, uFogFar, depth);
        float sz = mix(${fx(B.size[0])}, ${fx(B.size[1])}, aR.z);
        gl_PointSize = vA > 0.003 ? clamp(sz * uScale / max(depth, 0.3), 0.0, 48.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uFogCol; uniform float uLight;
      varying float vA; varying float vC; varying float vFog;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        if (d > 1.0) discard;
        vec3 c = mix(${glslColor(THREE, B.dark)}, ${glslColor(THREE, B.light)}, vC);
        c *= mix(1.0, ${fx(B.shade)}, smoothstep(0.0, 1.0, d + q.y));   // 아래쪽이 어두운 덩이
        gl_FragColor = vec4(mix(c * uLight, uFogCol, vFog * ${fx(B.fogK)}), vA * (1.0 - smoothstep(0.75, 1.0, d)));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = name;
  points.frustumCulled = false;
  points.raycast = () => {};
  points.renderOrder = 2;
  let next = 0;
  return {
    points, U,
    /** 한 줌 터뜨림: p에서, dir(Vector2/3의 x·z — null이면 둘레 고르게) 양옆으로 */
    fire(p, now, dir = null) {
      const i = next; next = (next + 1) % SL;
      U.uO.value[i].copy(p);
      if (dir) U.uD.value[i].set(dir.x, 0, dir.z ?? dir.y); else U.uD.value[i].set(0, 1, 0);
      U.uT0.value[i] = now;
      return i;
    },
    update(now, scale, fog) {
      U.uNow.value = now;
      U.uScale.value = scale;
      if (fog) { U.uFogCol.value.copy(fog.color); U.uFogNear.value = fog.near; U.uFogFar.value = fog.far; }
    },
  };
}
