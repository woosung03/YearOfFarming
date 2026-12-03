// 11월 서리 = DLA (Diffusion-Limited Aggregation, 수업 카드 #14) — design-sky-season §2 배치 2.
// 로드 때 한 번(프레임에 나눠): 11월 부채꼴 격자에서 무작위 보행 입자가 이미 붙은 성에에 닿으면 붙는다 → 가지 친 성에 무늬.
// 붙은 순서를 텍스처(R = 성에 있음, G = 붙은 순서 0..1)에 굽고, 지면 셰이더가 uGrow 임계값으로 드러낸다
// → 매 프레임 CPU는 uniform 하나. 자라는 때 = 11월을 바라볼 때(SELECT 정면·FIELD), 다른 때는 그 자리에 정지.
// 쓰는 곳: world.js(11월 부채꼴 재질에 applyFrost) · weather.js(update·반짝이 점).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, indexOfMonth, sectorFrame } from './layout.js';
import { mulberry32 } from './algo/noise.js';

const F = CONFIG.weather.frost;
export const FROST_INDEX = indexOfMonth(F.month);

/**
 * DLA 격자 (제너레이터 — 보행 입자 256개마다 yield, 호출 쪽이 프레임에 나눠 돌림).
 * 영역 = 작품 로컬 (x, z)에서 sector.contains. 씨앗 = 밭 가장자리 선(울타리·흙길).
 * 반환 { w, h, order(Int32, -1 빈 칸), count, minX, minZ, cell }
 */
function* runDLA(frame) {
  const cell = F.cell;
  const halfW = CONFIG.layout.outerR * Math.sin(frame.span / 2) + 1;
  const halfD = (CONFIG.layout.outerR - CONFIG.layout.yardR) / 2 + 1;
  const minX = -halfW, minZ = -halfD;
  const w = Math.ceil((2 * halfW) / cell), h = Math.ceil((2 * halfD) / cell);
  const N = w * h;
  const valid = new Uint8Array(N);
  let validCount = 0;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = minX + (i + 0.5) * cell, z = minZ + (j + 0.5) * cell;
      if (frame.contains(x, z)) { valid[j * w + i] = 1; validCount++; }
    }
  }
  // u = 칸에서 가장 가까운 밭 가장자리(바깥 호 울타리·양옆 흙길)까지 거리 (m). 마당 쪽 안쪽 호는 가장자리로 안 침
  const u = new Float32Array(N).fill(Infinity);
  const ch = Math.cos(frame.heading), sh = Math.sin(frame.heading);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (!valid[k]) continue;
      const x = minX + (i + 0.5) * cell, z = minZ + (j + 0.5) * cell;
      const wx = frame.center.x + ch * x - sh * z, wz = frame.center.z + sh * x + ch * z;
      const r = Math.hypot(wx, wz);
      let d = Math.atan2(wx, -wz) - frame.heading;
      d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      u[k] = Math.min(CONFIG.layout.outerR - r, r * Math.sin(frame.span / 2 - d));
    }
  }

  const order = new Int32Array(N).fill(-1);
  const near = new Uint8Array(N);   // 붙은 칸의 8이웃 = 1 (보행 중 이웃 검사를 한 번 조회로)
  let count = 0;
  let front = 0;                    // 지금까지 붙은 칸의 가장 깊은 u
  const stick = (k) => {
    order[k] = count++;
    front = Math.max(front, u[k]);
    const i = k % w, j = (k - i) / w;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if (ii >= 0 && ii < w && jj >= 0 && jj < h) near[jj * w + ii] = 1;
      }
    }
  };

  // 씨앗 = 가장자리 선(울타리·흙길) 자체: 붙을 수는 있지만 그려지지 않는 칸 → 가장자리에서 손가락처럼 자라 들어옴
  let anchors = 0;
  for (let k = 0; k < N; k++) {
    if (valid[k] && u[k] < cell) { near[k] = 1; anchors++; }
  }
  // 보행 입자: 성에 앞선(front)보다 조금 안쪽 띠에서 출발해, 가장자리 쪽으로 기우는 무작위 보행(drift).
  // 앞선에서 너무 멀어지면 버림. 튀어나온 가지 끝에 먼저 닿아 가지가 침 (Witten–Sander DLA, 선 씨앗 + 표류)
  const rand = mulberry32(F.seed + 1);
  const target = Math.floor(validCount * F.fill);
  const DI = [1, -1, 0, 0], DJ = [0, 0, 1, -1];
  let walkers = 0;
  let misses = 0;                   // 출발 띠에 빈 칸이 없음(부채꼴 가운데까지 다 옴) → 그만
  while (count < target && walkers < target * 60 && misses < 50) {
    walkers++;
    if ((walkers & 255) === 0) yield;
    let k = -1;
    for (let t = 0; t < 200; t++) {
      const c = Math.floor(rand() * N);
      if (valid[c] && !near[c] && u[c] > front && u[c] < front + F.launch) { k = c; break; }
    }
    if (k < 0) { misses++; continue; }
    misses = 0;
    let i = k % w, j = (k - i) / w;
    for (let step = 0; step < F.maxSteps; step++) {
      let ii, jj;
      if (rand() < F.drift) {
        // 가장자리 쪽(u가 가장 작은 이웃)으로 한 걸음
        let best = Infinity;
        for (let d = 0; d < 4; d++) {
          const a = i + DI[d], b = j + DJ[d];
          if (a < 0 || a >= w || b < 0 || b >= h) continue;
          const v = u[b * w + a];
          if (v < best) { best = v; ii = a; jj = b; }
        }
        if (best === Infinity) continue;
      } else {
        const d = Math.floor(rand() * 4);
        ii = i + DI[d]; jj = j + DJ[d];
        if (ii < 0 || ii >= w || jj < 0 || jj >= h || !valid[jj * w + ii]) continue;   // 영역 밖 = 제자리
      }
      i = ii; j = jj; k = j * w + i;
      if (u[k] > front + F.launch * 2) break;
      if (near[k] && order[k] < 0 && rand() < F.stick) { stick(k); break; }
    }
  }
  return { w, h, order, count, minX, minZ, cell, seeds: anchors };
}

/** R = 성에 있음, G = 붙은 순서(0..1, 빈 칸은 8이웃 중 가장 이른 순서로 채움 → 선형 보간해도 가장자리가 어긋나지 않음) */
function makeTexture(g) {
  const { w, h, order, count } = g;
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      let o = order[k];
      if (o < 0) {
        o = Infinity;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || ii >= w || jj < 0 || jj >= h) continue;
            const v = order[jj * w + ii];
            if (v >= 0 && v < o) o = v;
          }
        }
        if (o === Infinity) o = count;
      }
      data[k * 4] = order[k] >= 0 ? 255 : 0;
      data[k * 4 + 1] = Math.round((o / count) * 254);
      data[k * 4 + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** 공유 uniform — 지면 재질(applyFrost)과 반짝이 점이 같이 씀. 계산 전 텍스처 = 1×1 빈 칸(성에 없음) */
const U = {
  uFrostTex: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat) },
  uFrostMat: { value: new THREE.Matrix3() },   // 월드 (x, z, 1) → 텍스처 uv
  uFrostGrow: { value: F.start },
  uFrostColor: { value: new THREE.Color(F.color) },
  uFrostGlow: { value: F.glow },
};
U.uFrostTex.value.needsUpdate = true;

let started = false;
const onReady = [];

/** DLA를 프레임마다 F.sliceMs씩 나눠 계산 (로드를 막지 않음) → 끝나면 텍스처·uv 행렬을 채우고 onReady 호출 */
function startDLA() {
  if (started) return;
  started = true;
  const fr = sectorFrame(FROST_INDEX);
  const gen = runDLA(fr);
  const pump = () => {
    const t0 = performance.now();
    let r;
    do { r = gen.next(); } while (!r.done && performance.now() - t0 < F.sliceMs);
    if (!r.done) { setTimeout(pump, 0); return; }
    const grid = r.value;
    U.uFrostTex.value = makeTexture(grid);
    const c = Math.cos(fr.heading), s = Math.sin(fr.heading);
    const sx = 1 / (grid.w * grid.cell), sz = 1 / (grid.h * grid.cell);
    // 로컬 x = c·dx + s·dz, z = −s·dx + c·dz (dx, dz = 월드 − 밭 중심) — layout.sectorFrame.contains의 역
    const cx = fr.center.x, cz = fr.center.z;
    U.uFrostMat.value.set(
      c * sx, s * sx, (-(c * cx + s * cz) - grid.minX) * sx,
      -s * sz, c * sz, (-(-s * cx + c * cz) - grid.minZ) * sz,
      0, 0, 1,
    );
    onReady.splice(0).forEach((fn) => fn(grid));
  };
  setTimeout(pump, 0);
}

/** 11월 부채꼴 지면 재질(MeshStandardMaterial)에 성에를 얹는다 — 지면에만 (작품 오브젝트 위 아님) */
export function applyFrost(material) {
  startDLA();
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform mat3 uFrostMat;
        varying vec2 vFrostUV;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 frostW = modelMatrix * vec4(transformed, 1.0);
        vFrostUV = (uFrostMat * vec3(frostW.xz, 1.0)).xy;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uFrostTex;
        uniform float uFrostGrow;
        uniform vec3 uFrostColor;
        uniform float uFrostGlow;
        varying vec2 vFrostUV;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 frostT = texture2D(uFrostTex, vFrostUV);
        // 붙은 순서 ≤ 자람 정도인 칸만. 가장자리 = 막 붙은 칸이 밝게 번쩍
        float frostAge = uFrostGrow - frostT.g;
        float frostM = smoothstep(0.3, 0.7, frostT.r) * smoothstep(0.0, ${F.edge.toFixed(3)}, frostAge);
        diffuseColor.rgb = mix(diffuseColor.rgb, uFrostColor, frostM);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float frostNew = 1.0 - smoothstep(0.0, ${(F.edge * 4).toFixed(3)}, frostAge);
        totalEmissiveRadiance += uFrostColor * frostM * (uFrostGlow + ${F.tipGlow.toFixed(2)} * frostNew);`);
  };
  material.customProgramCacheKey = () => 'frost-dla';
}

/** 성에 가지 위 반짝이 점 (자란 가지에서만) — weather.js가 group에 넣는다 */
export function createFrostSparkles() {
  startDLA();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  geo.setAttribute('aFrost', new THREE.BufferAttribute(new Float32Array(0), 2));
  onReady.push((g) => {
    const S = F.sparkle;
    const fr = sectorFrame(FROST_INDEX);
    const rand = mulberry32(F.seed + 2);
    const cells = [];
    for (let k = 0; k < g.order.length; k++) if (g.order[k] >= 0) cells.push(k);
    const n = Math.min(S.count, cells.length);
    const pos = new Float32Array(n * 3);
    const attr = new Float32Array(n * 2);   // (붙은 순서, 난수)
    const c = Math.cos(fr.heading), s = Math.sin(fr.heading);
    for (let m = 0; m < n; m++) {
      const k = cells[Math.floor(rand() * cells.length)];
      const i = k % g.w, j = (k - i) / g.w;
      const x = g.minX + (i + rand()) * g.cell, z = g.minZ + (j + rand()) * g.cell;
      pos[m * 3] = fr.center.x + c * x - s * z;
      pos[m * 3 + 1] = S.y;
      pos[m * 3 + 2] = fr.center.z + s * x + c * z;
      attr[m * 2] = g.order[k] / g.count;
      attr[m * 2 + 1] = rand();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aFrost', new THREE.BufferAttribute(attr, 2));
    geo.computeBoundingSphere();
  });
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uSize: { value: F.sparkle.size }, uScale: { value: 1 }, uOpacity: { value: 1 },
  }]);
  uniforms.uFrostGrow = U.uFrostGrow;
  uniforms.uFrostColor = U.uFrostColor;
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    vertexShader: /* glsl */`
      attribute vec2 aFrost;
      uniform float uTime, uSize, uScale, uFrostGrow;
      varying float vA;
      #include <fog_pars_vertex>
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float px = uSize * uScale / max(-mvPosition.z, 0.1);
        gl_PointSize = clamp(px, 1.5, 64.0);
        float tw = sin(uTime * (1.5 + 2.5 * aFrost.y) + aFrost.y * 80.0);
        vA = step(aFrost.x, uFrostGrow) * (0.1 + 0.9 * pow(max(tw, 0.0), 6.0)) * min(px / 1.5, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uFrostColor;
      uniform float uOpacity;
      varying float vA;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float m = smoothstep(0.5, 0.0, length(p)) * 0.4 + smoothstep(0.06, 0.0, abs(p.x)) * smoothstep(0.5, 0.0, abs(p.y))
          + smoothstep(0.06, 0.0, abs(p.y)) * smoothstep(0.5, 0.0, abs(p.x));
        float a = m * vA * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(uFrostColor, vec3(1.0), 0.5), a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'frost_sparkles';
  points.renderOrder = 2;
  return { points, uniforms };
}

/**
 * 매 프레임 (weather.update에서): 11월을 바라볼 때만 자람.
 * @param f 바라보는 연속 밭 인덱스 · @param intro 0..1 · @param dt 초
 */
export function updateFrost(f, intro, dt) {
  let d = Math.abs(f - FROST_INDEX) % SECTOR_COUNT;
  d = Math.min(d, SECTOR_COUNT - d);
  if (d < 0.5 && intro < 0.5) {
    U.uFrostGrow.value = Math.min(U.uFrostGrow.value + dt / F.growDur, 1 + F.edge);
  }
}

