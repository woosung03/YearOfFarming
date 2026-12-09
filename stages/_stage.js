// 무대 공용 프리셋 (배치 5 계약 — design-overview §2-0·2-6, 기획서 v3 §2-2·§3).
// 그 달 땅(stages/_land.js — 쐐기 디오라마 대체, 사용자 2026-12-09) · 그 달 하늘 돔 + 안개 · 키/림/하늘 반사광 + 그림자 1장 ·
// 후처리(블룸 — 빛나는 것만 + 비네트) · 해제 추적기. 수치 기본값 = CONFIG.stage (달마다 opts로 바꿔 씀).
//
//   createTracker()                              → { track(obj|geo|mat|tex|rt), dispose() }
//   createLand(ctx, opts?)  (stages/_land.js)    → { group, mesh, fieldR, state, heightAt(x, z), fieldMask(x, z), contains(x, z) }
//       가운데 가꾸는 밭 + 그 달 둘레 땅(높낮이·풀·나무·눈·서리·균열) → 안개. 원점 = 밭 가운데 지면, +Z = 관람자 쪽
//   createSkyDome(ctx, opts?)                    → Mesh  (그 달 3색 그라디언트, 카메라를 따라감) — scene.fog도 함께 설정하려면 applyFog
//   applyFog(ctx, scene, opts?)                  → scene.fog = Fog(지평선색, fogNear, fogFar), scene.background = 지평선색
//   createLights(ctx, scene, { radius, sunElev?, sunAzimuth?, intensity? })
//       → { hemi, key, rim }  키 = 그 달 태양(고도 = CONFIG.sky.sunElev, 최소 lightMinElev), 그림자 맵 1장을 무대 크기에 맞춤
//   createPost(ctx, scene, opts?)                → { render(renderer, camera), resize(w, h), dispose() }
//   buildStage(ctx, opts?)                       → { scene, land, lights, post, tracker } — 위를 한 번에 (자리표시·달 무대 출발점)
import * as THREE from 'three';
import { createLand } from './_land.js';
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

  const hemi = new THREE.HemisphereLight(topC.clone().lerp(new THREE.Color(0xffffff), 0.25), new THREE.Color(opts.ground ?? '#6A5A44').multiplyScalar(0.5), L.hemi);
  const key = new THREE.DirectionalLight(new THREE.Color(0xffffff).lerp(horC, 0.3), L.key * inten);
  const dist = radius * 3;
  key.position.set(Math.sin(az) * Math.cos(elev) * dist, Math.sin(elev) * dist, -Math.cos(az) * Math.cos(elev) * dist);
  key.target.position.set(0, 0, 0);
  const SH = S.shadow;
  key.castShadow = true;
  key.shadow.mapSize.set(SH.mapSize, SH.mapSize);
  key.shadow.bias = SH.bias;
  key.shadow.normalBias = SH.normalBias;
  const ext = radius * SH.margin;                  // 밭(반지름 radius, 원점 = 가운데)을 덮는 반폭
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
 * opts = { land?: createLand opts | false, sky?: {top,mid,horizon} , fog?: {fogNear,fogFar}, light?: createLights opts, post?: false | createPost opts }
 */
export function buildStage(ctx, opts = {}) {
  const tracker = createTracker();
  const scene = new THREE.Scene();
  scene.name = `stage_m${String(ctx.month).padStart(2, '0')}`;
  applyFog(ctx, scene, { ...(opts.sky || {}), ...(opts.fog || {}) });
  scene.add(createSkyDome(ctx, opts.sky || {}));
  const land = opts.land === false ? null : createLand(ctx, opts.land || {});
  if (land) scene.add(land.group);
  const lights = createLights(ctx, scene, { radius: land?.fieldR, ground: land?.state.grass, ...(opts.light || {}) });
  const post = opts.post === false ? null : createPost(ctx, scene, opts.post || {});
  return {
    scene, land, lights, post, tracker,
    /** 무대 전체 해제: scene 안 전부 + 후처리 */
    dispose() {
      tracker.track(scene);
      tracker.dispose();
      post?.dispose();
    },
  };
}
