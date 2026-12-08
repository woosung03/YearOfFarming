// 공용 날씨 파티클 (design-sky-season §2): 3 봄비·옅은 안개, 4 먼지, 5·6 아지랑이,
// 9 마른 풀 바람, 10 낙엽, 11 서리, 12 눈. 각 밭 위에만 놓이고, 세기는 SELECT 회전 각도로 보간.
// THREE.Points 하나 = 시스템 하나. 움직임은 전부 정점 셰이더(시간 uniform) → CPU 갱신 없음.
// sky.js가 만들고 sky.setBlend 안에서 update한다 (main.js 루프를 건드리지 않음).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, SECTOR_RAD, headingOfIndex, indexOfMonth } from './layout.js';
import { createFrostSparkles, updateFrost, FROST_INDEX } from './frost.js';

const W = CONFIG.weather;
const L = CONFIG.layout;
const KINDS = ['rain', 'mist', 'dust', 'haze', 'straw', 'leaf', 'frost', 'snow'];

const vertexShader = /* glsl */`
  // position = (r, a(-1..1, 부채꼴 안 각도), y01) — 실제 위치는 아래에서 계산
  attribute float aSeed;
  uniform float uTime, uHeading, uHalf, uHeight, uSpeed, uSize, uScale, uR0, uR1;
  varying float vSeed;
  varying float vAlpha;
  varying float vRot;
  #include <fog_pars_vertex>

  void main() {
    float r = position.x, a = position.y * uHalf, y01 = position.z, seed = aSeed;
    float t = uTime;
    float y = y01 * uHeight;
    vAlpha = 1.0;
    vRot = 0.0;
  #if defined(KIND_RAIN)
    y = uHeight - mod(y01 * uHeight + uSpeed * t, uHeight);
  #elif defined(KIND_SNOW)
    y = uHeight - mod(y01 * uHeight + uSpeed * t * (0.7 + 0.6 * seed), uHeight);
    a += sin(t * 0.8 + seed * 40.0) * 0.6 / r;
    r += cos(t * 0.6 + seed * 31.0) * 0.5;
  #elif defined(KIND_LEAF)
    float fall = mod(y01 * uHeight + uSpeed * t * (0.6 + 0.8 * seed), uHeight);
    y = uHeight - fall;
    a += (sin(t * 1.1 + seed * 50.0) * 1.4 + fall * 0.25) / r;
    vRot = seed * 6.2832 + t * (1.0 + 2.0 * seed) * (seed > 0.5 ? 1.0 : -1.0);
  #elif defined(KIND_STRAW)
    // 바람 방향 = 시계방향(+a). 부채꼴 폭을 가로질러 흘러가고 넘어가면 반대편에서 다시
    float span = 2.0 * uHalf;
    a = mod(a + uHalf + uSpeed * t * (0.6 + 0.8 * seed) / r, span) - uHalf;
    y = 0.3 + y01 * 3.2 + sin(t * 3.0 + seed * 20.0) * 0.35;
    vRot = sin(t * 4.0 + seed * 9.0) * 0.5;
    float e = (a + uHalf) / span;
    vAlpha = smoothstep(0.0, 0.08, e) * smoothstep(1.0, 0.92, e);
  #elif defined(KIND_DUST)
    y = 0.2 + y01 * 4.5 + sin(t * 0.5 + seed * 30.0) * 0.6;
    a += sin(t * uSpeed + seed * 17.0) * 1.2 / r;
    r += cos(t * uSpeed * 0.8 + seed * 23.0) * 1.2;
    vAlpha = 0.5 + 0.5 * sin(t * 1.3 + seed * 60.0);
  #elif defined(KIND_MIST)
    y = 1.0 + y01 * 2.5;
    a += sin(t * 0.07 * uSpeed + seed * 12.0) * 4.0 / r;
  #elif defined(KIND_HAZE)
    float life = fract(y01 + t * 0.06 * uSpeed * (0.7 + 0.6 * seed));
    y = 0.3 + life * 3.5;
    vAlpha = sin(life * 3.14159) * (0.75 + 0.25 * sin(t * 6.0 + seed * 40.0));
  #elif defined(KIND_FROST)
    y = 0.08 + y01 * y01 * 1.6;
    float tw = sin(t * (1.5 + 2.5 * seed) + seed * 80.0);
    vAlpha = 0.15 + 0.85 * pow(max(tw, 0.0), 6.0);
  #endif
    r = clamp(r, uR0, uR1);
    float h = uHeading + a;
    vec3 p = vec3(sin(h) * r, y, -cos(h) * r);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float d = -mvPosition.z;
    // 멀리(SELECT ≈ 300 m)서도 보이게 최소 픽셀 크기 — 대신 키운 만큼 옅게 (선형: 면적 보정의 절반쯤)
    float px = uSize * uScale / max(d, 0.1);
    gl_PointSize = clamp(px, ${W.minPx.toFixed(2)}, 512.0);
    vAlpha *= min(px / ${W.minPx.toFixed(2)}, 1.0);
    vAlpha *= smoothstep(${W.nearFade.toFixed(1)}, ${(W.nearFade * 3).toFixed(1)}, d);
    vSeed = seed;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */`
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vSeed;
  varying float vAlpha;
  varying float vRot;
  #include <fog_pars_fragment>

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float m;
    vec3 col = uColor;
  #if defined(KIND_RAIN)
    m = smoothstep(0.07, 0.0, abs(p.x)) * smoothstep(0.5, 0.2, abs(p.y));
  #elif defined(KIND_STRAW)
    float c = cos(vRot), s = sin(vRot);
    vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    m = smoothstep(0.06, 0.0, abs(q.y)) * smoothstep(0.5, 0.3, abs(q.x));
    col *= 0.8 + 0.4 * vSeed;
  #elif defined(KIND_LEAF)
    float c = cos(vRot), s = sin(vRot);
    vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    q.y *= 1.9;
    m = smoothstep(0.42, 0.36, length(q));
    col = mix(col, vec3(0.55, 0.27, 0.12), step(0.6, vSeed));
    col = mix(col, vec3(0.85, 0.58, 0.20), step(0.85, vSeed));
    col *= 0.8 + 0.4 * fract(vSeed * 7.0);
  #elif defined(KIND_FROST)
    float d = length(p);
    m = smoothstep(0.5, 0.0, d) * 0.4 + smoothstep(0.06, 0.0, abs(p.x)) * smoothstep(0.5, 0.0, abs(p.y))
      + smoothstep(0.06, 0.0, abs(p.y)) * smoothstep(0.5, 0.0, abs(p.x));
  #elif defined(KIND_MIST) || defined(KIND_HAZE)
    float d = length(p) * 2.0;
    m = (1.0 - smoothstep(0.0, 1.0, d)) * (1.0 - smoothstep(0.0, 1.0, d));
  #else
    m = smoothstep(0.5, 0.15, length(p));
  #endif
    float alpha = m * vAlpha * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

function rand(seed) {
  // 결정적 난수 (스크린샷이 매번 같도록)
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pixelScale() {
  const dpr = Math.min(window.devicePixelRatio, 2);
  return (window.innerHeight * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(CONFIG.camera.fov) / 2));
}

function makeSystem(cfg, n) {
  const index = indexOfMonth(cfg.month);
  const r0 = L.yardR + 2.5;
  const r1 = L.outerR - 1;
  const rnd = rand(cfg.month * 1000 + n);
  const base = new Float32Array(cfg.count * 3);
  const seeds = new Float32Array(cfg.count);
  for (let k = 0; k < cfg.count; k++) {
    const u = rnd();
    base[k * 3] = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * u);   // 면적 균일
    base[k * 3 + 1] = rnd() * 2 - 1;
    base[k * 3 + 2] = rnd();
    seeds[k] = rnd();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  // 위치는 셰이더에서 계산 → 컬링용 경계구만 넉넉히 (frustumCulled도 끔)
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), L.outerR + W.height);

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 },
    uHeading: { value: headingOfIndex(index) },
    uHalf: { value: SECTOR_RAD / 2 * 0.94 },
    uHeight: { value: W.height },
    uSpeed: { value: cfg.speed },
    uSize: { value: cfg.size },
    uScale: { value: pixelScale() },
    uR0: { value: r0 },
    uR1: { value: r1 },
    uColor: { value: new THREE.Color(cfg.color) },
    uOpacity: { value: 0 },
  }]);
  const additive = cfg.kind === 'frost' || cfg.kind === 'haze';
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    defines: { [`KIND_${cfg.kind.toUpperCase()}`]: '' },
    transparent: true,
    depthWrite: false,
    fog: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = `weather_m${String(cfg.month).padStart(2, '0')}_${cfg.kind}`;
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.visible = false;
  return { cfg, index, points, uniforms };
}

export function createWeather(scene) {
  const group = new THREE.Group();
  group.name = 'weather';
  scene.add(group);

  const systems = W.systems
    .filter((c) => KINDS.includes(c.kind) && indexOfMonth(c.month) >= 0)
    .map((c, n) => makeSystem(c, n));
  systems.forEach((s) => group.add(s.points));

  // 11월 서리 DLA: 자란 성에 가지 위 반짝이 (지면 무늬는 world.js 11월 부채꼴 재질)
  const sparkles = createFrostSparkles();
  sparkles.uniforms.uScale.value = pixelScale();
  group.add(sparkles.points);
  let lastT = performance.now() / 1000;

  window.addEventListener('resize', () => {
    const sc = pixelScale();
    systems.forEach((s) => { s.uniforms.uScale.value = sc; });
    sparkles.uniforms.uScale.value = sc;
  });

  /**
   * @param f     카메라가 바라보는 연속 밭 인덱스
   * @param intro 0..1 (1 = INTRO 부감)
   * @param camY  카메라 높이
   * @param mult  작품 override의 weather 배율 (기본 1)
   */
  function strength(index, f, intro, field, mult) {
    let d = Math.abs(f - index) % SECTOR_COUNT;
    d = Math.min(d, SECTOR_COUNT - d);
    const near = THREE.MathUtils.clamp(1 - d / W.width, 0, 1);
    const ns = near * near * (3 - 2 * near);
    let w = THREE.MathUtils.lerp(W.base, 1, ns);
    w = THREE.MathUtils.lerp(w, W.introMix * Math.max(ns, W.base), intro);   // C안: INTRO에서도 정면만
    if (field) w *= W.fieldMix;
    return w * mult;
  }

  function update(f, intro, camY, mult = 1) {
    const t = performance.now() / 1000;
    const dt = Math.min(t - lastT, 0.1);
    lastT = t;
    const field = camY < W.fieldY;
    for (const s of systems) {
      const w = strength(s.index, f, intro, field, mult);
      s.uniforms.uTime.value = t;
      s.uniforms.uOpacity.value = s.cfg.opacity * w;
      s.points.visible = w > 0.001;
    }
    // 서리: 자람은 작품 override와 무관(지면 무늬), 반짝이만 날씨 세기를 따름
    updateFrost(f, intro, dt);
    const ws = strength(FROST_INDEX, f, intro, false, mult);
    sparkles.uniforms.uTime.value = t;
    sparkles.uniforms.uOpacity.value = ws;
    sparkles.points.visible = ws > 0.001;
  }

  return { group, update };
}
