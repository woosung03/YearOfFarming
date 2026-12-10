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
 * widthU = 반폭 halfW[0] → [1] 보간 유니폼 (9월 = 메마름), 반환 { mesh, openU(갈라진 길이 m), total(경로 전체 길이 m) }
 */
export function buildCrack(THREE, { H, fieldR, CK, widthU, name = 'm09_crack' }) {
  const pts = crackSpots(CK);
  const order = tspPath(pts, CK.twoOptPasses);                // order[0] = 밭 가운데
  const NODES = order.length;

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
  let total = 0;
  for (let k = 2; k < line.length; k += 2) {
    const ax = line[k - 2], az = line[k - 1], bx = line[k], bz = line[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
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
  mat.onBeforeCompile = (sh) => crackShader(sh, THREE, CK, openU, widthU);
  mat.customProgramCacheKey = () => 'm09-crack';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.raycast = () => {};
  return { mesh, openU, total };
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
function crackShader(sh, THREE, CK, openU, widthU) {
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
      vCut = uOpen - aS;
      vNear = m09base / m09hw;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vSide;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (vCut < 0.0) discard;
      float m09e = smoothstep(0.55, 0.95, abs(vSide)) * vNear;   // 들뜬 흙은 가장자리 가는 띠만 (가까이에서)
      diffuseColor.rgb *= mix(${glslColor(THREE, CK.deep)}, ${glslColor(THREE, CK.lip)}, m09e);`)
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
