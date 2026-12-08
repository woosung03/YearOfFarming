// 무대 공용 프리셋 (배치 5 계약 — design-overview §2-0·2-6, 기획서 v3 §2-2·§3).
// 쐐기 디오라마 지오메트리 · 흙 단면 재질 · 그 달 하늘 돔 + 안개 · 키/림/하늘 반사광 + 그림자 1장 ·
// 후처리(블룸 — 빛나는 것만 + 비네트) · 해제 추적기. 수치 기본값 = CONFIG.stage (달마다 opts로 바꿔 씀).
//
//   createTracker()                              → { track(obj|geo|mat|tex|rt), dispose() }
//   createWedge(ctx, opts?)                      → { group, top, sides, radius, span, depth, contains(x, z) }
//       group = 윗면(top, 이름 'stage_top') + 옆면·밑면(sides, 이름 'stage_sides'). 원점 = 윗면 가운데, +Z = 꼭짓점(관람자) 쪽
//       opts = { radius, span(°), inner, depth, segments, rows, topColor, layers[], colorNoise, seed }
//   createSkyDome(ctx, opts?)                    → Mesh  (그 달 3색 그라디언트, 카메라를 따라감) — scene.fog도 함께 설정하려면 applyFog
//   applyFog(ctx, scene, opts?)                  → scene.fog = Fog(지평선색, fogNear, fogFar), scene.background = 지평선색
//   createLights(ctx, scene, { radius, sunElev?, sunAzimuth?, intensity? })
//       → { hemi, key, rim }  키 = 그 달 태양(고도 = CONFIG.sky.sunElev, 최소 lightMinElev), 그림자 맵 1장을 무대 크기에 맞춤
//   createPost(ctx, scene, opts?)                → { render(renderer, camera), resize(w, h), dispose() }
//   buildStage(ctx, opts?)                       → { scene, wedge, lights, post, tracker } — 위를 한 번에 (자리표시·달 무대 출발점)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------- 해제 추적 ----------
export function createTracker() {
  const geos = new Set(), mats = new Set(), texs = new Set(), rts = new Set(), lights = new Set(), others = new Set();
  function addMaterial(m) {
    if (!m || mats.has(m)) return;
    mats.add(m);
    for (const k in m) {
      const v = m[k];
      if (v && v.isTexture) texs.add(v);
    }
    if (m.uniforms) {
      for (const u of Object.values(m.uniforms)) {
        const v = u?.value;
        if (v && v.isTexture) texs.add(v);
      }
    }
  }
  function track(o) {
    if (!o) return o;
    if (o.isBufferGeometry) geos.add(o);
    else if (o.isMaterial) addMaterial(o);
    else if (o.isTexture) texs.add(o);
    else if (o.isRenderTarget || o.isWebGLRenderTarget) rts.add(o);
    else if (o.isObject3D) {
      o.traverse((c) => {
        if (c.geometry) geos.add(c.geometry);
        if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach(addMaterial);
        if (c.isLight && c.shadow) lights.add(c);
        if (c.isInstancedMesh || c.isSkinnedMesh) others.add(c);
      });
      if (o.isScene) {
        if (o.background?.isTexture) texs.add(o.background);
        if (o.environment?.isTexture) texs.add(o.environment);
      }
    } else if (typeof o.dispose === 'function') others.add(o);
    return o;
  }
  function dispose() {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
    rts.forEach((r) => r.dispose());
    lights.forEach((l) => l.shadow.dispose());   // 그림자 맵 렌더 타깃 (renderer가 만든 것)
    others.forEach((o) => o.dispose?.());
    geos.clear(); mats.clear(); texs.clear(); rts.clear(); lights.clear(); others.clear();
  }
  return { track, dispose };
}

// ---------- 결정적 난수 (색 흔들림) ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 쐐기 디오라마 ----------
export function createWedge(ctx, opts = {}) {
  const S = { ...ctx.config.stage, ...opts };
  const R = S.radius;
  const r0 = R * S.inner;
  const span = THREE.MathUtils.degToRad(S.span);
  const depth = S.depth;
  const nA = S.segments;
  const nR = Math.max(2, Math.round(nA / 3));
  const rows = S.rows;
  const mid = (r0 + R) / 2;                          // 원점 = 윗면 반지름 방향 가운데
  const rand = rng(S.seed ?? ctx.month * 7919);
  const noisy = (hex, amt) => {
    const c = new THREE.Color(hex);
    const d = (rand() * 2 - 1) * amt;
    return c.offsetHSL(0, 0, d);
  };
  // 쐐기 축 = -Z (바깥 호가 멀리), 꼭짓점 쪽(안쪽 호)이 +Z
  const at = (r, a, y, out = new THREE.Vector3()) => out.set(Math.sin(a) * r, y, mid - Math.cos(a) * r);

  // 윗면: (nR+1) × (nA+1) 격자
  const topPos = [], topCol = [], topIdx = [];
  for (let i = 0; i <= nR; i++) {
    const r = r0 + (R - r0) * (i / nR);
    for (let j = 0; j <= nA; j++) {
      const a = -span / 2 + span * (j / nA);
      const p = at(r, a, 0);
      topPos.push(p.x, p.y, p.z);
      const c = noisy(S.topColor, S.colorNoise);
      topCol.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nR; i++) {
    for (let j = 0; j < nA; j++) {
      const a = i * (nA + 1) + j, b = a + 1, c = a + nA + 1, d = c + 1;
      topIdx.push(a, b, c, b, d, c);   // 위(+Y)에서 볼 때 반시계 = 앞면
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(topCol, 3));
  topGeo.setIndex(topIdx);
  topGeo.computeVertexNormals();

  // 옆면(바깥 호·안쪽 호·좌우 반지름 면) + 밑면: 지층 띠 = 세로 rows 줄, 줄마다 layers 색
  const sPos = [], sCol = [], sIdx = [];
  const layerColor = (y) => {
    const t = THREE.MathUtils.clamp(-y / depth, 0, 0.9999) * S.layers.length;
    return S.layers[Math.floor(t)];
  };
  function strip(edge) {   // edge = 윗면 테두리 점 배열 (바깥에서 볼 때 왼→오른)
    const base = sPos.length / 3;
    for (let k = 0; k <= rows; k++) {
      const y = -depth * (k / rows);
      const col = layerColor(y - 1e-4);
      for (const p of edge) {
        sPos.push(p.x, y, p.z);
        const c = noisy(col, S.colorNoise);
        sCol.push(c.r, c.g, c.b);
      }
    }
    const n = edge.length;
    for (let k = 0; k < rows; k++) {
      for (let j = 0; j < n - 1; j++) {
        const a = base + k * n + j, b = a + 1, c = a + n, d = c + 1;
        sIdx.push(a, c, b, b, c, d);
      }
    }
  }
  const outer = [], inner = [], left = [], right = [];
  for (let j = 0; j <= nA; j++) outer.push(at(R, -span / 2 + span * (j / nA), 0));
  for (let j = nA; j >= 0; j--) inner.push(at(r0, -span / 2 + span * (j / nA), 0));
  for (let i = 0; i <= nR; i++) left.push(at(r0 + (R - r0) * (i / nR), -span / 2, 0));
  for (let i = nR; i >= 0; i--) right.push(at(r0 + (R - r0) * (i / nR), span / 2, 0));
  // 감는 방향: 바깥에서 볼 때 반시계(앞면)가 되게 각 테두리를 정렬
  strip(outer.slice().reverse());
  strip(inner.slice().reverse());
  strip(left);
  strip(right);
  const sidesGeo = new THREE.BufferGeometry();
  sidesGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  sidesGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
  sidesGeo.setIndex(sIdx);
  sidesGeo.computeVertexNormals();

  const topMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const sideMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const top = new THREE.Mesh(topGeo, topMat);
  top.name = 'stage_top';
  top.receiveShadow = true;
  const sides = new THREE.Mesh(sidesGeo, sideMat);
  sides.name = 'stage_sides';
  sides.receiveShadow = true;
  sides.castShadow = true;
  const group = new THREE.Group();
  group.name = 'stage_wedge';
  group.add(top, sides);

  const half = span / 2;
  return {
    group, top, sides, radius: R, span, depth, mid,
    /** 무대 좌표 (x, z)가 윗면 안인가 */
    contains(x, z) {
      const dz = mid - z;
      const r = Math.hypot(x, dz);
      if (r < r0 || r > R) return false;
      return Math.abs(Math.atan2(x, dz)) <= half;
    },
  };
}

// ---------- 하늘 ----------
const domeVertex = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const domeFragment = /* glsl */`
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uBelow;
  varying vec3 vDir;
  void main() {
    float y = normalize(vDir).y;
    vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.24, y));
    col = mix(col, uTop, smoothstep(0.2, 0.8, y));
    col = mix(uBelow, col, smoothstep(-0.12, 0.02, y));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function createSkyDome(ctx, opts = {}) {
  const S = { ...ctx.config.stage, ...opts };
  const p = ctx.sky.palette;
  const hor = new THREE.Color(opts.horizon ?? p.horizon);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(S.skyRadius, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(opts.top ?? p.top) },
        uMid: { value: new THREE.Color(opts.mid ?? p.mid) },
        uHor: { value: hor },
        uBelow: { value: hor.clone() },   // 지평선 아래 = 지평선색 (안개와 같은 색 → 무대가 떠 있는 느낌)
      },
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: domeVertex, fragmentShader: domeFragment,
    }),
  );
  dome.name = 'stage_sky';
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  dome.raycast = () => {};
  dome.onBeforeRender = (_r, _s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  return dome;
}

export function applyFog(ctx, scene, opts = {}) {
  const S = { ...ctx.config.stage, ...opts };
  const hor = new THREE.Color(opts.horizon ?? ctx.sky.palette.horizon);
  scene.fog = new THREE.Fog(hor, S.fogNear, S.fogFar);
  scene.background = hor.clone();
}

// ---------- 조명 ----------
export function createLights(ctx, scene, opts = {}) {
  const S = ctx.config.stage;
  const L = { ...S.light, ...(opts.light || {}) };
  const p = ctx.sky.palette;
  const radius = opts.radius ?? S.radius;
  const elev = THREE.MathUtils.degToRad(Math.max(opts.sunElev ?? p.sunElev, ctx.config.sky.lightMinElev));
  const az = opts.sunAzimuth ?? -0.7;              // 관람자 기준 왼쪽 뒤에서 (반역광 그림자가 앞으로)
  const inten = Math.max(opts.intensity ?? p.sunIntensity, 0.08);
  const horC = new THREE.Color(p.horizon);
  const topC = new THREE.Color(p.top).lerp(new THREE.Color(p.mid), 0.5);

  const hemi = new THREE.HemisphereLight(topC.clone().lerp(new THREE.Color(0xffffff), 0.25), new THREE.Color(S.topColor).multiplyScalar(0.5), L.hemi);
  const key = new THREE.DirectionalLight(new THREE.Color(0xffffff).lerp(horC, 0.3), L.key * inten);
  const dist = radius * 3;
  key.position.set(Math.sin(az) * Math.cos(elev) * dist, Math.sin(elev) * dist, -Math.cos(az) * Math.cos(elev) * dist);
  key.target.position.set(0, 0, 0);
  const SH = S.shadow;
  key.castShadow = true;
  key.shadow.mapSize.set(SH.mapSize, SH.mapSize);
  key.shadow.bias = SH.bias;
  key.shadow.normalBias = SH.normalBias;
  const ext = radius * SH.margin * 0.6;            // 쐐기 윗면(반지름 radius, 원점 = 가운데)을 덮는 반폭
  const sc = key.shadow.camera;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
  sc.near = dist - radius * 2; sc.far = dist + radius * 2;
  sc.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(horC.clone().lerp(new THREE.Color(0xffffff), 0.3), L.rim);
  rim.position.set(-Math.sin(az) * dist, dist * 0.4, Math.cos(az) * dist * -1);
  scene.add(hemi, key, key.target, rim);
  return { hemi, key, rim };
}

// ---------- 후처리 ----------
// 비네트 = 가장자리를 곱해서 어둡게 (three VignetteShader는 회색으로 섞어 어두운 달 가장자리가 밝아짐)
const VignetteMul = {
  uniforms: { tDiffuse: { value: null }, uAmount: { value: 0.35 }, uStart: { value: 0.45 } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uAmount; uniform float uStart;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = length(vUv - 0.5) * 1.41421;
      c.rgb *= 1.0 - uAmount * smoothstep(uStart, 1.0, d);
      gl_FragColor = c;
    }`,
};
export function createPost(ctx, scene, opts = {}) {
  const P = { ...ctx.config.stage.post, ...opts };
  const renderer = ctx.renderer;
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(size.x, size.y);
  const renderPass = new RenderPass(scene, ctx.camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(size.clone(), P.bloom.strength, P.bloom.radius, P.bloom.threshold);
  composer.addPass(bloom);
  const vignette = new ShaderPass(VignetteMul);
  vignette.uniforms.uAmount.value = P.vignette.amount;
  vignette.uniforms.uStart.value = P.vignette.start;
  composer.addPass(vignette);
  composer.addPass(new OutputPass());
  return {
    composer, bloom, vignette,
    render(_renderer, camera) {
      renderPass.camera = camera;
      composer.render();
    },
    resize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
    },
    dispose() {
      composer.passes.forEach((p) => p.dispose?.());
      composer.dispose();
    },
  };
}

// ---------- 한 번에 ----------
/**
 * opts = { wedge?: createWedge opts | false, sky?: {top,mid,horizon} , fog?: {fogNear,fogFar}, light?: createLights opts, post?: false | createPost opts }
 */
export function buildStage(ctx, opts = {}) {
  const tracker = createTracker();
  const scene = new THREE.Scene();
  scene.name = `stage_m${String(ctx.month).padStart(2, '0')}`;
  applyFog(ctx, scene, { ...(opts.sky || {}), ...(opts.fog || {}) });
  scene.add(createSkyDome(ctx, opts.sky || {}));
  const wedge = opts.wedge === false ? null : createWedge(ctx, opts.wedge || {});
  if (wedge) scene.add(wedge.group);
  const lights = createLights(ctx, scene, { radius: wedge?.radius, ...(opts.light || {}) });
  const post = opts.post === false ? null : createPost(ctx, scene, opts.post || {});
  return {
    scene, wedge, lights, post, tracker,
    /** 무대 전체 해제: scene 안 전부 + 후처리 */
    dispose() {
      tracker.track(scene);
      tracker.dispose();
      post?.dispose();
    },
  };
}
