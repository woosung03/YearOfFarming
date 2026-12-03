// 월드: 마당 원판 + 8개 부채꼴 밭(계절색) + 방사형 흙길 + 바깥 땅 + 바람 풀(인스턴싱) + 바깥 울타리.
// 밭 팻말은 wt-c (src/signs.js). 날씨 파티클은 src/weather.js(sky.js가 갱신).
// 지면 층은 서로 겹치지 않게 만든다 (부감 높이에서 z-fighting 줄무늬가 생김 — design-sky-season §6).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, SECTOR_RAD, headingOfIndex, headingOfPoint, polar, MID_R, indexOfMonth } from './layout.js';
import { poissonDisk } from './algo/poisson.js';
import { applyFrost, FROST_INDEX } from './frost.js';

const L = CONFIG.layout;
const G = CONFIG.ground;
const W2 = CONFIG.world2;

/** 결정적 난수 (스크린샷이 매번 같도록) */
function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 값 노이즈 (정점 색용, 부드러운 얼룩) */
function noise2(x, z) {
  const s = Math.sin(x * 0.37 + z * 0.11) * 0.5 + Math.sin(x * 0.13 - z * 0.29 + 1.7) * 0.3
    + Math.sin(x * 0.91 + z * 0.73 + 4.1) * 0.2;
  return s;   // 대략 -1..1
}

/** 지오메트리(수평, y=0)에 정점 색 노이즈: 1 ± amp. colorAt(x,z)가 있으면 그 색에 곱한다 */
function paintVertices(geo, amp, colorAt = null) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const v = 1 + noise2(x, z) * amp;
    if (colorAt) colorAt(x, z, c); else c.setRGB(1, 1, 1);
    col[i * 3] = c.r * v; col[i * 3 + 1] = c.g * v; col[i * 3 + 2] = c.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

const SECTOR_COLORS = G.sectors.map((c) => new THREE.Color(c));

/**
 * 바깥 땅 배경색 (sky.js가 매 프레임 채움). 바깥 땅은 반지름이 커질수록 안개색 → 이 색으로 번진다.
 * SELECT 부감에선 화면 위쪽이 하늘이 아니라 바깥 땅이라, 여기서 하늘 그라디언트를 대신 보여준다.
 */
export const BACKDROP = { color: { value: new THREE.Color() } };

/** heading → 두 밭 사이 보간 계수 */
function sectorBlend(h) {
  const f = h / SECTOR_RAD;
  const fl = Math.floor(f);
  const i0 = ((fl % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT;
  const x = f - fl;
  return { i0, i1: (i0 + 1) % SECTOR_COUNT, k: x * x * (3 - 2 * x) };
}

export function createWorld(scene) {
  const group = new THREE.Group();
  group.name = 'world';
  scene.add(group);

  // ---------- 바깥 땅 (밭 바깥 ~ 지평선) — 밭과 겹치지 않는 고리 ----------
  {
    const geo = new THREE.RingGeometry(L.outerR, W2.farR, 128, 10).rotateX(-Math.PI / 2);
    const far = new THREE.Color(W2.farColor);
    const open = W2.fence.skipMonths.map(indexOfMonth).filter((i) => i >= 0);
    const season = new THREE.Color();
    const reach = new Float32Array(geo.attributes.position.count);
    const posAttr = geo.attributes.position;
    for (let v = 0; v < reach.length; v++) {
      let d = Infinity;
      for (const oi of open) {
        const dd = headingOfPoint(posAttr.getX(v), posAttr.getZ(v)) - headingOfIndex(oi);
        d = Math.min(d, Math.abs(Math.atan2(Math.sin(dd), Math.cos(dd))));
      }
      const inside = 1 - THREE.MathUtils.smoothstep(d, SECTOR_RAD * 0.38, SECTOR_RAD * 0.62);
      reach[v] = THREE.MathUtils.lerp(1, W2.openReach, inside);
    }
    geo.setAttribute('aReach', new THREE.BufferAttribute(reach, 1));
    paintVertices(geo, W2.groundNoise, (x, z, out) => {
      const h = headingOfPoint(x, z);
      const { i0, i1, k } = sectorBlend(h);
      season.copy(SECTOR_COLORS[i0]).lerp(SECTOR_COLORS[i1], k);
      let tint = W2.farTint;   // 바깥 땅에 계절색이 이만큼 비침
      // 울타리 없는 밭(9월): 그 부채꼴 폭만큼 계절색이 지평선 쪽으로 옅어지며 이어짐
      for (const oi of open) {
        let d = h - headingOfIndex(oi);
        d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
        const inside = 1 - THREE.MathUtils.smoothstep(d, SECTOR_RAD * 0.38, SECTOR_RAD * 0.62);
        if (inside <= 0) continue;
        const fade = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z), L.outerR, W2.farR * 0.6);
        season.lerp(SECTOR_COLORS[oi], inside);
        tint = THREE.MathUtils.lerp(tint, W2.openTint * (0.4 + 0.6 * fade), inside);
      }
      return out.copy(far).lerp(season, tint);
    });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const [r0, r1, r2] = W2.fadeR.map((v) => v.toFixed(1));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uBack = BACKDROP.color;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aReach;
          varying float vFarR;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
          vFarR = length((modelMatrix * vec4(transformed, 1.0)).xz) / aReach;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vFarR;
          uniform vec3 uBack;`)
        .replace('#include <fog_fragment>', `
          #ifdef USE_FOG
            float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
            vec3 back = mix(fogColor, uBack, smoothstep(${r1}, ${r2}, vFarR));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, back, max(fogFactor, smoothstep(${r0}, ${r1}, vFarR)));
          #endif`);
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'far_ground';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // ---------- 마당 ----------
  const yardGeo = new THREE.CircleGeometry(L.yardR, 64).rotateX(-Math.PI / 2);
  paintVertices(yardGeo, W2.groundNoise);
  const yard = new THREE.Mesh(
    yardGeo,
    new THREE.MeshStandardMaterial({ color: G.yard, roughness: 1, vertexColors: true }),
  );
  yard.name = 'yard';
  yard.receiveShadow = true;
  group.add(yard);

  // ---------- 부채꼴 밭 ----------
  const sectors = [];
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i);
    const geo = new THREE.RingGeometry(
      L.yardR, L.outerR, L.groundSegments, 10,
      Math.PI / 2 - h - SECTOR_RAD / 2, SECTOR_RAD,
    ).rotateX(-Math.PI / 2);
    paintVertices(geo, W2.groundNoise);
    const mat = new THREE.MeshStandardMaterial({ color: G.sectors[i], roughness: 1, vertexColors: true });
    if (i === FROST_INDEX) applyFrost(mat);   // 11월 서리 = DLA 성에 (src/frost.js)
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `sector_${i}`;
    mesh.userData.pick = 'sector';
    mesh.userData.index = i;
    mesh.receiveShadow = true;
    group.add(mesh);
    sectors.push(mesh);
  }

  // ---------- 방사형 흙길 (부채꼴 경계) — polygonOffset으로 밭 위에 ----------
  const pathLen = L.outerR - L.yardR;
  const pathMat = new THREE.MeshStandardMaterial({
    color: G.path, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i) + SECTOR_RAD / 2;
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(L.pathWidth, pathLen).rotateX(-Math.PI / 2),
      pathMat,
    );
    polar(h, L.yardR + pathLen / 2, 0.02, path.position);
    path.rotation.y = -h;
    path.receiveShadow = true;
    path.name = `path_${i}`;
    group.add(path);
  }

  const grass = createGrass();
  group.add(grass);
  const fence = createFence();
  fence.forEach((m) => group.add(m));

  let highlighted = -1;
  function setHighlight(index) {
    if (index === highlighted) return;
    sectors.forEach((m, i) => {
      m.material.emissive.set(i === index ? '#ffffff' : '#000000');
      m.material.emissiveIntensity = i === index ? G.highlight : 0;
    });
    highlighted = index;
  }

  return {
    group,
    sectors,
    setHighlight,
    midR: MID_R,
  };
}

// ---------- 바람에 흔들리는 풀 (마당 둘레·길가) — Poisson Disk 포기 배치, InstancedMesh 하나 ----------
function bladeGeometry() {
  // 3단 가늘어지는 잎 (y 0..1, 폭 1) + 밑동 어둡게
  const ys = [0, 0.35, 0.7, 1];
  const ws = [0.5, 0.42, 0.26, 0];
  const pos = [];
  const col = [];
  for (let i = 0; i < ys.length; i++) {
    const shade = 0.55 + 0.45 * ys[i];
    if (ws[i] > 0) {
      pos.push(-ws[i], ys[i], 0, ws[i], ys[i], 0);
      col.push(shade, shade, shade, shade, shade, shade);
    } else {
      pos.push(0, ys[i], 0);
      col.push(shade, shade, shade);
    }
  }
  const idx = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function createGrass() {
  const GR = W2.grass;
  const colors = GR.colors.map((c) => new THREE.Color(c));
  const rnd = rand(7);
  const items = [];   // 잎 하나 = { x, z, i0, i1, k, near(0..1 길가·마당 쪽일수록 1) }
  const sparse = new Set(GR.sparseMonths.map(indexOfMonth));

  /** 포기 중심(Poisson 점) 하나 → 잎 n장을 tuft 반지름 안에 흩음 */
  function tuft(cx, cz, n, blend, near) {
    for (let b = 0; b < n; b++) {
      const a = rnd() * Math.PI * 2;
      const d = GR.tuft * Math.sqrt(rnd());
      items.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, ...blend, near });
    }
  }
  const bladeCount = ([a, b], t) => Math.max(1, Math.round(THREE.MathUtils.lerp(a, b, t) + (rnd() - 0.5)));

  // 마당 둘레: 마당 가장자리 안팎 띠 (Poisson Disk), 가까운 두 달 색 보간
  {
    const Y = GR.yard;
    const r0 = L.yardR + Y.band[0], r1 = L.yardR + Y.band[1];
    const pts = poissonDisk({
      minDist: Y.minDist,
      bounds: { minX: -r1, maxX: r1, minZ: -r1, maxZ: r1 },
      contains: (x, z) => { const r = Math.hypot(x, z); return r >= r0 && r <= r1; },
      seed: 101,
    });
    for (let n = 0; n < pts.length; n += 2) {
      const x = pts[n], z = pts[n + 1];
      const edge = 1 - Math.abs(Math.hypot(x, z) - L.yardR) / Math.max(-Y.band[0], Y.band[1]);   // 가장자리 = 1
      tuft(x, z, bladeCount(Y.blades, 1 - edge), sectorBlend(headingOfPoint(x, z)), edge);
    }
  }

  // 흙길 양쪽: 길 따라 (s, off) 띠를 Poisson Disk로 채움 — 그 쪽 밭 색. 길가에 가까울수록 포기가 큼
  const P = GR.path;
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i) + SECTOR_RAD / 2;
    for (const side of [-1, 1]) {
      const owner = side < 0 ? i : (i + 1) % SECTOR_COUNT;
      const sMax = sparse.has(owner) ? L.yardR + GR.sparseReach : L.outerR - 0.5;
      const o0 = L.pathWidth / 2 + 0.05;
      const pts = poissonDisk({
        minDist: P.minDist,
        bounds: { minX: L.yardR + 0.3, maxX: sMax, minZ: o0, maxZ: o0 + P.band },
        seed: 200 + i * 2 + (side > 0 ? 1 : 0),
      });
      const blend = { i0: owner, i1: owner, k: 0 };
      for (let n = 0; n < pts.length; n += 2) {
        const s = pts[n];
        const t = (pts[n + 1] - o0) / P.band;   // 0 = 길가
        const off = side * pts[n + 1];
        tuft(Math.sin(h) * s + Math.cos(h) * off, -Math.cos(h) * s + Math.sin(h) * off,
          bladeCount(P.blades, t), blend, 1 - t);
      }
    }
  }
  if (items.length > GR.maxBlades) items.length = GR.maxBlades;

  const geo = bladeGeometry();
  const windAttr = new Float32Array(items.length);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const uTime = { value: 0 };
  const windCode = /* glsl */`
    {
      vec3 ip = vec3(instanceMatrix[3]);
      float ph = uTime * ${GR.windSpeed.toFixed(2)} + dot(ip.xz, vec2(0.21, 0.17));
      float sway = (sin(ph) + 0.35 * sin(ph * 2.3 + 1.3)) * aWind * position.y * position.y;
      mvPosition.xz += normalize(vec2(-ip.z, ip.x) + vec2(0.0001)) * sway;   // 바람 = 마당 둘레 시계방향
    }
    mvPosition = modelViewMatrix * mvPosition;`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aWind;')
      .replace('#include <project_vertex>',
        THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', windCode));
  };

  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  mesh.name = 'grass';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const c = new THREE.Color();
  items.forEach((it, n) => {
    const hgt = THREE.MathUtils.lerp(GR.height[0], GR.height[1], rnd()) * (0.75 + 0.25 * it.near);
    e.set((rnd() - 0.5) * 0.35, rnd() * Math.PI, (rnd() - 0.5) * 0.35);
    q.setFromEuler(e);
    sc.set(GR.width * (0.7 + rnd() * 0.6) * 2, hgt, 1);
    pos.set(it.x, 0, it.z);
    m.compose(pos, q, sc);
    mesh.setMatrixAt(n, m);
    c.copy(colors[it.i0]).lerp(colors[it.i1], it.k).multiplyScalar(0.85 + rnd() * 0.3);
    mesh.setColorAt(n, c);
    windAttr[n] = THREE.MathUtils.lerp(GR.wind[it.i0], GR.wind[it.i1], it.k) * (0.7 + rnd() * 0.6);
  });
  geo.setAttribute('aWind', new THREE.InstancedBufferAttribute(windAttr, 1));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  mesh.onBeforeRender = () => { uTime.value = performance.now() / 1000; };
  return mesh;
}

// ---------- 낮은 나무 울타리: 부채꼴 바깥 호 (9월 제외) — 기둥·가로대 InstancedMesh ----------
function createFence() {
  const F = W2.fence;
  const r = L.outerR + F.offset;
  const skip = new Set(F.skipMonths.map(indexOfMonth));
  const rnd = rand(11);
  const posts = [];   // { h, tilt, hgt }
  const rails = [];   // { a: Vector3, b: Vector3, y }
  for (let i = 0; i < SECTOR_COUNT; i++) {
    if (skip.has(i)) continue;
    const h0 = headingOfIndex(i) - SECTOR_RAD / 2;
    const arc = SECTOR_RAD * r;
    const n = Math.max(2, Math.round(arc / F.spacing));
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const h = h0 + (SECTOR_RAD * k) / n;
      // 이웃 밭도 울타리면 경계 기둥은 한 번만
      const shared = k === 0 && !skip.has((i + SECTOR_COUNT - 1) % SECTOR_COUNT);
      const p = polar(h, r);
      if (!shared) posts.push({ p, h, tilt: (rnd() - 0.5) * 0.08, hgt: F.postH * (0.92 + rnd() * 0.16) });
      if (prev) for (const y of F.rails) rails.push({ a: prev, b: p, y: y + (rnd() - 0.5) * 0.04 });
      prev = p;
    }
  }

  const mat = new THREE.MeshStandardMaterial({ color: F.color, roughness: 0.95 });
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(F.postW, 1, F.postW).translate(0, 0.5, 0), mat, posts.length);
  postMesh.name = 'fence_posts';
  const railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, F.railH, F.railD), mat, rails.length);
  railMesh.name = 'fence_rails';

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  posts.forEach((o, n) => {
    e.set(o.tilt, -o.h, o.tilt * 0.5);
    q.setFromEuler(e);
    m.compose(o.p, q, s.set(1, o.hgt, 1));
    postMesh.setMatrixAt(n, m);
    postMesh.setColorAt(n, c.setScalar(0.85 + rnd() * 0.3));
  });
  rails.forEach((o, n) => {
    const len = o.a.distanceTo(o.b) + F.postW;
    v.addVectors(o.a, o.b).multiplyScalar(0.5).setY(o.y);
    const ang = Math.atan2(o.b.z - o.a.z, o.b.x - o.a.x);
    e.set(0, -ang, (rnd() - 0.5) * 0.03);
    q.setFromEuler(e);
    m.compose(v, q, s.set(len, 1, 1));
    railMesh.setMatrixAt(n, m);
    railMesh.setColorAt(n, c.setScalar(0.85 + rnd() * 0.3));
  });
  for (const mesh of [postMesh, railMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return [postMesh, railMesh];
}
