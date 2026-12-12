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
//   skyColors(ctx, opts?)                        → { top, mid, horizon } THREE.Color — 그 달 하늘 3색 + 파스텔 분위기(mood.pastel)
//   createMood(ctx, opts?)                       → Group  (떠다니는 빛 입자 + 먼 하늘 떠 있는 바위 실루엣 — 기획서 v3 §10 결정 2)
//   buildStage(ctx, opts?)                       → { scene, land, lights, post, tracker, intro } — 위를 한 번에 (자리표시·달 무대 출발점)
//   opts.intro = { from?, dur?, delay?, tintFrom?, lights?, crowns? } | 없음 (crowns: true = 먼 나무 수관 색도 이전 달 → 이 달 · lights: true = 빛도 이전 달 → 이 달 — 무대가 빛을 직접 바꾸면 끔, 바꾼 뒤엔 intro.relight()) — 이전 달 → 이 달 (배치 6 피드백 2라운드, 사용자 2026-12-10)
//       착지 때는 이전 달 모습(땅색·먼 나무 수관 색·하늘·안개·빛 세기·색·해 위치 = from 달, 기본 = 8달 순서의 앞 달)이고 intro.start() 뒤 dur 초에 이 달로.
//       st.intro = { k, raw, done, start(), update(dt), skip()(빨리감기), finish()(바로), onDone(fn) } — k = 0 이전 달 → 1 이 달 (smoothstep).
//       무대는 onEnter에서 start(), update에서 update(dt)를 부르고, 자기 오브젝트 변화는 intro.k로 직접. 무대 load()가 돌려주는 객체에
//       intro: st.intro를 넣으면 tools/shot field 촬영이 변화가 끝난 뒤를 찍는다 (__yof.introK).
import * as THREE from 'three';
import { createLand } from './_land.js';
import { skyPalette } from '../src/stage-ctx.js';
import { indexOfMonth, monthOfIndex } from '../src/layout.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

/** 그 달 하늘 3색 (opts로 바꾼 색 우선) → 파스텔 쪽으로 mood.pastel.amount만큼. pastel = false면 그대로 */
export function skyColors(ctx, opts = {}, pastel = ctx.config.stage.mood.pastel) {
  const p = opts.palette ?? ctx.sky.palette;
  const out = {};
  for (const k of ['top', 'mid', 'horizon']) {
    out[k] = new THREE.Color(opts[k] ?? p[k]);
    if (pastel && pastel.amount > 0) out[k].lerp(new THREE.Color(pastel[k]), pastel.amount);
  }
  return out;
}

export function createSkyDome(ctx, opts = {}, pastel) {
  const S = { ...ctx.config.stage, ...opts };
  const C = skyColors(ctx, opts, pastel);
  const hor = C.horizon;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(S.skyRadius, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: C.top },
        uMid: { value: C.mid },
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

export function applyFog(ctx, scene, opts = {}, pastel) {
  const S = { ...ctx.config.stage, ...opts };
  const hor = skyColors(ctx, opts, pastel).horizon;
  scene.fog = new THREE.Fog(hor, S.fogNear, S.fogFar);
  scene.background = hor.clone();
}

// ---------- 분위기 (기획서 v3 §10 결정 2, 사용자 2026-12-10) ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const moteVertex = /* glsl */`
  uniform float uTime, uSize, uDrift, uSpeed, uMax;
  attribute vec4 aSeed;
  varying float vTw;
  void main() {
    vec3 p = position;
    float t = uTime * uSpeed + aSeed.w * 6.2831;
    p.x += sin(t * 0.9 + aSeed.x * 4.0) * uDrift;
    p.z += cos(t * 0.7 + aSeed.y * 4.0) * uDrift;
    p.y += sin(t * 0.5 + aSeed.z * 6.2831) * uDrift * 0.7;
    vTw = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed.x) + aSeed.y * 6.2831);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = min(uSize * 900.0 / max(-mv.z, 0.5), uMax);
    gl_Position = projectionMatrix * mv;
  }`;
const moteFragment = /* glsl */`
  uniform vec3 uColor; uniform float uOpacity;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d);
    a *= a;
    gl_FragColor = vec4(uColor, a * uOpacity * vTw);
    #include <colorspace_fragment>
  }`;

/** 떠다니는 빛 입자 + 먼 하늘 떠 있는 바위. opts = CONFIG.stage.mood 덮어쓰기 ({ motes: false } 등) */
export function createMood(ctx, opts = {}) {
  const D = ctx.config.stage.mood;
  const M = { motes: opts.motes === false ? null : { ...D.motes, ...(opts.motes || {}) },
    rocks: opts.rocks === false ? null : { ...D.rocks, ...(opts.rocks || {}) } };
  const group = new THREE.Group();
  group.name = 'stage_mood';
  const clock = { t0: performance.now() };

  if (M.motes && M.motes.count > 0) {
    const m = M.motes, r = rng(m.seed);
    const pos = new Float32Array(m.count * 3), seed = new Float32Array(m.count * 4);
    for (let i = 0; i < m.count; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * m.r;
      pos[i * 3] = Math.cos(a) * d;
      pos[i * 3 + 1] = m.y[0] + r() * (m.y[1] - m.y[0]);
      pos[i * 3 + 2] = Math.sin(a) * d;
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = r();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uSize: { value: m.size }, uDrift: { value: m.drift }, uSpeed: { value: m.speed }, uMax: { value: m.maxPx },
        uColor: { value: new THREE.Color(m.color) }, uOpacity: { value: m.opacity },
      },
      vertexShader: moteVertex, fragmentShader: moteFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.name = 'stage_mood_motes';
    pts.frustumCulled = false;
    pts.raycast = () => {};
    pts.onBeforeRender = () => { mat.uniforms.uTime.value = (performance.now() - clock.t0) / 1000; };
    group.add(pts);
  }

  if (M.rocks && M.rocks.count > 0) {
    const k = M.rocks, r = rng(k.seed);
    const parts = [];
    for (let i = 0; i < k.count; i++) {
      const s = k.size[0] + r() * (k.size[1] - k.size[0]);
      const g = new THREE.IcosahedronGeometry(1, 1);
      const p = g.attributes.position;
      for (let v = 0; v < p.count; v++) {
        let x = p.getX(v), y = p.getY(v), z = p.getZ(v);
        // 같은 꼭짓점(면마다 복사본)은 같은 값으로 흔들어야 틈이 안 생김 → 위치 해시
        const hsh = Math.abs(Math.sin(x * 12.99 + y * 78.23 + z * 37.71 + i * 1.7) * 43758.55) % 1;
        const j = 0.82 + 0.3 * hsh;
        if (y > 0.2) y = 0.25 + (y - 0.2) * 0.25;          // 윗면 = 평평한 땅
        else y = y * (2.0 + 0.8 * hsh);                       // 아래 = 뾰족하게 매달린 흙덩이
        p.setXYZ(v, x * j * 1.3, y, z * j * 1.3);
      }
      const a = (r() * 2 - 1) * k.arc;                       // −Z(관람자 앞) 기준
      const d = k.r[0] + r() * (k.r[1] - k.r[0]);
      const e = k.elev[0] + r() * (k.elev[1] - k.elev[0]);
      g.scale(s, s, s).rotateY(r() * Math.PI * 2)
        .translate(Math.sin(a) * d, Math.tan(e) * d, -Math.cos(a) * d);
      parts.push(g.index ? g.toNonIndexed() : g);
    }
    const geo = mergeGeometries(parts, false);
    parts.forEach((x) => x.dispose());
    geo.computeVertexNormals();
    const col = new THREE.Color(k.color).lerp(skyColors(ctx, opts.sky || {}, opts.pastel).horizon, k.mix);
    const rocks = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, fog: false }));
    rocks.name = 'stage_mood_rocks';
    rocks.raycast = () => {};
    rocks.onBeforeRender = () => {
      rocks.position.y = Math.sin((performance.now() - clock.t0) / 1000 * k.bobSpeed * Math.PI * 2) * k.bob;
      rocks.updateMatrixWorld();
    };
    group.add(rocks);
  }
  return group;
}

// ---------- 조명 ----------
export function createLights(ctx, scene, opts = {}) {
  const S = ctx.config.stage;
  const L = { ...S.light, ...(opts.light || {}) };
  const p = opts.palette ?? ctx.sky.palette;
  const radius = opts.radius ?? S.radius;
  const elev = THREE.MathUtils.degToRad(Math.max(opts.sunElev ?? p.sunElev, ctx.config.sky.lightMinElev));
  // 키 = 카메라 쪽 3/4 앞 (배치 7 A2 — 주인공 정면이 밝게, 그림자는 화면 안쪽으로). 림 = 뒤 (rimAz)
  const az = opts.sunAzimuth ?? L.keyAz ?? -0.7;
  const rimAz = opts.rimAzimuth ?? (opts.sunAzimuth != null ? opts.sunAzimuth : (L.rimAz ?? -0.7));   // 해 방위를 달이 정했으면 림은 예전처럼 그 반대편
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
  rim.position.set(-Math.sin(rimAz) * dist, dist * 0.4, Math.cos(rimAz) * dist * -1);
  if (opts.dry) return { hemi, key, rim };   // 값만 (intro가 이전 달 빛을 읽으려고 — scene에 안 넣음)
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
// 윤곽선 (배치 7 A5): 깊이 Sobel. 상대 깊이차가 크면 잉크색으로 (draw·tri 증가 0). 블룸 앞, 선형 공간
const OutlineDepth = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null },
    uTexel: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 },
    uNear: { value: 0.1 }, uFar: { value: 1000 },
    uInk: { value: new THREE.Color() }, uStrength: { value: 0.85 },
    uEdge: { value: new THREE.Vector2(0.06, 0.16) }, uFade: { value: new THREE.Vector2(30, 70) },
  },
  vertexShader: VignetteMul.vertexShader,
  fragmentShader: /* glsl */`
    #include <packing>
    uniform sampler2D tDiffuse; uniform sampler2D tDepth;
    uniform vec2 uTexel; uniform float uPx; uniform float uNear; uniform float uFar;
    uniform vec3 uInk; uniform float uStrength; uniform vec2 uEdge; uniform vec2 uFade;
    varying vec2 vUv;
    float viewD(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 o = uTexel * uPx;
      float d00 = viewD(vUv + vec2(-o.x, -o.y)), d10 = viewD(vUv + vec2(0.0, -o.y)), d20 = viewD(vUv + vec2(o.x, -o.y));
      float d01 = viewD(vUv + vec2(-o.x, 0.0)),  d11 = viewD(vUv),                    d21 = viewD(vUv + vec2(o.x, 0.0));
      float d02 = viewD(vUv + vec2(-o.x, o.y)),  d12 = viewD(vUv + vec2(0.0, o.y)),  d22 = viewD(vUv + vec2(o.x, o.y));
      float gx = (d20 + 2.0 * d21 + d22) - (d00 + 2.0 * d01 + d02);
      float gy = (d02 + 2.0 * d12 + d22) - (d00 + 2.0 * d10 + d20);
      float near = min(d11, min(min(d01, d21), min(d10, d12)));
      float e = smoothstep(uEdge.x, uEdge.y, length(vec2(gx, gy)) / max(near, 1e-3));
      e *= 1.0 - smoothstep(uFade.x, uFade.y, near);
      c.rgb = mix(c.rgb, uInk, e * uStrength);
      gl_FragColor = c;
    }`,
};
class OutlinePass extends ShaderPass {
  render(renderer, writeBuffer, readBuffer, dt, mask) {
    this.uniforms.tDepth.value = readBuffer.depthTexture;   // RenderPass가 막 그린 타깃의 깊이
    super.render(renderer, writeBuffer, readBuffer, dt, mask);
  }
}

// 색보정 (배치 7 A3): OutputPass 뒤 디스플레이(sRGB) 공간. gain·lift → 채도 → 대비 → split-tone. 기본값 = 항등
const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1 }, uCon: { value: 1 }, uLift: { value: 0 }, uGain: { value: 1 },
    uShadow: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uHigh: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uSplit: { value: 0 },
  },
  vertexShader: VignetteMul.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uSat; uniform float uCon; uniform float uLift; uniform float uGain;
    uniform vec3 uShadow; uniform vec3 uHigh; uniform float uSplit;
    varying vec2 vUv;
    void main() {
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = t.rgb * uGain + uLift;
      float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(L), c, uSat);
      c = (c - 0.5) * uCon + 0.5;
      L = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
      c += (uShadow - 0.5) * uSplit * (1.0 - L) + (uHigh - 0.5) * uSplit * L;
      // 밝은 곳 보호: 원래 0.85 넘던 픽셀은 원래 값 쪽으로 (gain·contrast가 안개·하늘을 흰색으로 날리지 않게, 2단계 PC 확인 6월)
      float pk = max(max(t.r, t.g), t.b);
      c = mix(c, t.rgb, smoothstep(0.85, 1.0, pk));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
    }`,
};
const _srgb = (hex, out) => { const c = new THREE.Color(hex); const o = {}; c.getRGB(o, THREE.SRGBColorSpace); return out.set(o.r, o.g, o.b); };
/** grade 값 → 패스 uniform (달 config grade가 공용 CONFIG.stage.grade를 덮음) */
export function setGrade(pass, g) {
  const U = pass.uniforms;
  U.uSat.value = g.sat ?? 1; U.uCon.value = g.con ?? 1; U.uLift.value = g.lift ?? 0; U.uGain.value = g.gain ?? 1;
  U.uSplit.value = g.split ?? 0;
  if (g.shadow) _srgb(g.shadow, U.uShadow.value);
  if (g.highlight) _srgb(g.highlight, U.uHigh.value);
}

const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

/** (배치 8) 진단용 끄기 스위치: ?off=heatpass,warm,stepped,lod,warmdraw (쉼표로 여럿) — tools/shot --ab가 씀. 기본 = 아무것도 안 끔 */
export function offFlag(name) { return (QS.get('off') || '').split(',').includes(name); }

export function createPost(ctx, scene, opts = {}) {
  const P = { ...ctx.config.stage.post, ...opts };
  const M = ctx.config.stages?.[ctx.month] || {};
  const renderer = ctx.renderer;
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  // A1: 무대 MSAA (HalfFloat + samples) — 기본 EffectComposer 타깃은 samples 0이라 가지·덩굴이 계단졌다
  const msaa = QS.has('msaa') ? Number(QS.get('msaa')) : (P.msaa ?? 0);
  const OL = M.outline === false || QS.get('outline') === 'off' ? null : (ctx.config.stage.outline ? { ...ctx.config.stage.outline, ...(M.outline || {}) } : null);
  const target = new THREE.WebGLRenderTarget(Math.max(1, size.x * pr), Math.max(1, size.y * pr), {
    type: THREE.HalfFloatType, samples: msaa,
    depthTexture: OL ? new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) : null,
  });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  const renderPass = new RenderPass(scene, ctx.camera);
  composer.addPass(renderPass);
  let outline = null;
  if (OL) {
    outline = new OutlinePass(OutlineDepth);
    outline.uniforms.uPx.value = OL.px ?? 1;
    outline.uniforms.uInk.value.set(OL.ink ?? '#2a1e16');
    outline.uniforms.uStrength.value = OL.strength ?? 0.85;
    outline.uniforms.uEdge.value.fromArray(OL.edge ?? [0.06, 0.16]);
    outline.uniforms.uFade.value.fromArray(OL.fade ?? [30, 70]);
    composer.addPass(outline);
  }
  const bloom = new UnrealBloomPass(size.clone(), P.bloom.strength, P.bloom.radius, P.bloom.threshold);
  composer.addPass(bloom);
  const vignette = new ShaderPass(VignetteMul);
  vignette.uniforms.uAmount.value = P.vignette.amount;
  vignette.uniforms.uStart.value = P.vignette.start;
  composer.addPass(vignette);
  composer.addPass(new OutputPass());
  let grade = null;
  if (QS.get('grade') !== 'off' && (ctx.config.stage.grade || M.grade)) {
    grade = new ShaderPass(Grade);
    setGrade(grade, { ...(ctx.config.stage.grade || {}), ...(M.grade || {}) });
    composer.addPass(grade);
  }
  const setTexel = () => {
    if (!outline) return;
    outline.uniforms.uTexel.value.set(1 / composer.renderTarget1.width, 1 / composer.renderTarget1.height);
  };
  setTexel();

  // A7: 도장 보상 — 블룸 strength 0.55 → beat.peak → 0.55 (beat.dur s) + 비네트 살짝 풀림. 'yof:stamp'(그 달)이면 저절로
  const B = { peak: 1.2, dur: 1.2, vignette: 0.6, ...(P.beat || {}) };
  let beatT0 = -1;
  const baseBloom = P.bloom.strength;
  const onStamp = (e) => { if (e.detail?.month === ctx.month) beat(); };
  function beat() { beatT0 = performance.now(); }
  document.addEventListener('yof:stamp', onStamp);
  let vigBase = null;

  return {
    composer, bloom, vignette, outline, grade, beat,
    render(_renderer, camera) {
      renderPass.camera = camera;
      if (outline) { outline.uniforms.uNear.value = camera.near; outline.uniforms.uFar.value = camera.far; }
      if (beatT0 >= 0) {
        const k = (performance.now() - beatT0) / 1000 / B.dur;
        if (vigBase === null) vigBase = vignette.uniforms.uAmount.value;
        if (k >= 1) {
          beatT0 = -1; bloom.strength = baseBloom; vignette.uniforms.uAmount.value = vigBase; vigBase = null;
        } else {
          const w = Math.sin(Math.PI * k);   // 0 → 1 → 0
          bloom.strength = baseBloom + (B.peak - baseBloom) * w;
          vignette.uniforms.uAmount.value = vigBase * (1 - (1 - B.vignette) * w);
        }
      }
      composer.render();
    },
    resize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      setTexel();
    },
    dispose() {
      document.removeEventListener('yof:stamp', onStamp);
      composer.passes.forEach((p) => p.dispose?.());
      composer.renderTarget1.depthTexture?.dispose();
      composer.renderTarget2.depthTexture?.dispose();
      composer.dispose();
    },
  };
}

// ---------- 한 번에 ----------
/**
 * opts = { land?: createLand opts | false, sky?: {top,mid,horizon} , fog?: {fogNear,fogFar}, light?: createLights opts, post?: false | createPost opts,
 *         mood?: false | { pastel?: false | {amount,top,mid,horizon}, motes?: false | {...}, rocks?: false | {...} } }
 */
export function buildStage(ctx, opts = {}) {
  const tracker = createTracker();
  const scene = new THREE.Scene();
  scene.name = `stage_m${String(ctx.month).padStart(2, '0')}`;
  const mood = opts.mood === false ? { pastel: false, motes: false, rocks: false } : (opts.mood || {});
  const pastel = mood.pastel === false ? false : { ...ctx.config.stage.mood.pastel, ...(mood.pastel || {}) };
  applyFog(ctx, scene, { ...(opts.sky || {}), ...(opts.fog || {}) }, pastel);
  scene.add(createSkyDome(ctx, opts.sky || {}, pastel));
  scene.add(createMood(ctx, { ...mood, pastel, sky: opts.sky }));
  const introFrom = opts.intro ? (opts.intro.from ?? monthOfIndex(indexOfMonth(ctx.month) - 1)) : null;
  const land = opts.land === false ? null : createLand(ctx, {
    ...(opts.land || {}),
    ...(introFrom != null ? { from: introFrom, tintFrom: opts.intro.tintFrom, fromCrowns: !!opts.intro.crowns } : {}),
  });
  if (land) scene.add(land.group);
  const lights = createLights(ctx, scene, { radius: land?.fieldR, ground: land?.state.grass, ...(opts.light || {}) });
  const post = opts.post === false ? null : createPost(ctx, scene, opts.post || {});
  const intro = opts.intro ? createIntro(ctx, scene, land, { ...opts.intro, sky: opts.sky, fog: opts.fog, pastel, lights: opts.intro.lights ? lights : null, lightOpts: { radius: land?.fieldR, ground: land?.state.grass, ...(opts.light || {}) } }) : null;
  return {
    scene, land, lights, post, tracker, intro,
    /** 무대 전체 해제: scene 안 전부 + 후처리 */
    dispose() {
      tracker.track(scene);
      tracker.dispose();
      post?.dispose();
    },
  };
}

// ---------- 이전 달 → 이 달 (배치 6 피드백 2라운드, 사용자 2026-12-10 ★ 승인) ----------
function createIntro(ctx, scene, land, o) {
  const D = ctx.config.stage.intro;
  const dur = o.dur ?? D.dur, delay = o.delay ?? D.delay;
  const from = o.from ?? monthOfIndex(indexOfMonth(ctx.month) - 1);
  const fromSky = ctx.config.stages?.[from]?.sky || {};
  const C0 = skyColors(ctx, { ...fromSky, palette: skyPalette(from) }, o.pastel);
  const C1 = skyColors(ctx, o.sky || {}, o.pastel);
  const dome = scene.getObjectByName('stage_sky');
  const U = dome?.material.uniforms;
  const hor = new THREE.Color();
  // 빛: 이전 달 팔레트로 같은 식을 한 번 더 (scene에 안 넣고 값만) — 키 세기·색·해 위치·하늘 반사광·림
  const LT = o.lights;
  let L0 = null, L1 = null, snapNow = null;
  if (LT) {
    const fromLight = ctx.config.stages?.[from]?.light;
    const d = createLights(ctx, scene, { ...o.lightOpts, ...(fromLight?.sunElev != null ? { sunElev: fromLight.sunElev } : {}), palette: skyPalette(from), dry: true });
    const snap = (l) => ({
      hs: l.hemi.color.clone(), hg: l.hemi.groundColor.clone(), hi: l.hemi.intensity,
      kc: l.key.color.clone(), ki: l.key.intensity, kp: l.key.position.clone(), rc: l.rim.color.clone(), ri: l.rim.intensity,
    });
    L0 = snap(d); L1 = snap(LT); snapNow = () => snap(LT);
    for (const l of [d.hemi, d.key, d.rim]) l.dispose?.();
  }
  const done = [];
  let t = -delay, started = false;
  // (배치 10, 사용자 2026-12-12 "어떤 상호작용을 하던 한번에 바꾸지 말고 서서히") skip = 빨리감기:
  //   남은 변화를 D.rush초 안에 끝냄. 시간 t를 에르미트 곡선으로 당겨 속도가 지금 속도에서 이어져 빨라짐 (점프 없음)
  let rush = null;   // { t0, e, R, m0 }
  const I = {
    k: 0, raw: 0, done: false, from,
    apply() {
      const k = I.k;
      if (U) {
        U.uTop.value.copy(C0.top).lerp(C1.top, k);
        U.uMid.value.copy(C0.mid).lerp(C1.mid, k);
        U.uHor.value.copy(C0.horizon).lerp(C1.horizon, k);
        U.uBelow.value.copy(U.uHor.value);
      }
      hor.copy(C0.horizon).lerp(C1.horizon, k);
      scene.fog?.color.copy(hor);
      if (scene.background?.isColor) scene.background.copy(hor);
      land?.setFrom?.(1 - k);
      if (L0) {
        LT.hemi.color.copy(L0.hs).lerp(L1.hs, k); LT.hemi.groundColor.copy(L0.hg).lerp(L1.hg, k);
        LT.hemi.intensity = L0.hi + (L1.hi - L0.hi) * k;
        LT.key.color.copy(L0.kc).lerp(L1.kc, k); LT.key.intensity = L0.ki + (L1.ki - L0.ki) * k;
        LT.key.position.copy(L0.kp).lerp(L1.kp, k);
        LT.rim.color.copy(L0.rc).lerp(L1.rc, k); LT.rim.intensity = L0.ri + (L1.ri - L0.ri) * k;
      }
    },
    /** 무대가 build 뒤 빛을 바꿨으면 그 값을 '이 달' 목표로 다시 잡음 */
    relight() { if (L1) { L1 = snapNow(); I.apply(); } },
    start() {
      started = true;
      // 배치 7 A8: 도장 있는 달에 다시 오면 변화를 바로 끝냄 (재방문 8~10 s 기다림 없앰)
      if ((o.skipIfStamped ?? D.skipIfStamped) && ctx.ui?.hasStamp?.()) I.finish();   // 덮개 아래 착지 = 바로 (인터랙션 아님)
    },
    update(dt) {
      if (!started || I.done) return;
      if (rush) {
        rush.e = Math.min(rush.R, rush.e + dt);
        const u = rush.e / rush.R, u2 = u * u, u3 = u2 * u;
        // f(0)=0 f(1)=1 f'(0)=m0(=지금 속도에서 이어짐) f'(1)=0(부드럽게 멈춤) — m0 ≤ 1이면 단조
        const f = (u3 - 2 * u2 + u) * rush.m0 + (-2 * u3 + 3 * u2);
        t = rush.t0 + (dur - rush.t0) * f;
      } else t += dt;
      I.raw = Math.min(Math.max(t / dur, 0), 1);
      I.k = I.raw * I.raw * (3 - 2 * I.raw);
      I.apply();
      if (I.raw >= 1) { I.done = true; for (const f of done.splice(0)) f(); }
    },
    /** 변화 중 인터랙션 = 빨리감기 (D.rush초, 서서히). 여러 번 불러도 한 번만 */
    skip() {
      if (I.done || rush || !(D.rush > 0)) return;   // 배치 10b: rush 0 = 아무것도 안 함 (변화는 제 속도 그대로)
      started = true;
      const t0 = Math.max(t, 0), rem = dur - t0;
      const R = Math.min(D.rush, rem);
      if (R <= 0) { I.finish(); return; }
      rush = { t0, e: 0, R, m0: R / rem };
    },
    /** 바로 끝 모습 (도장 있는 달 재방문 — 덮개 아래에서만) */
    finish() { started = true; rush = null; t = dur; I.update(0); },
    onDone(f) { if (I.done) f(); else done.push(f); },
  };
  I.apply();
  return I;
}
