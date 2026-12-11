// 하늘(방향 파노라마 돔)·안개·3점 조명 + 계절 태양 + 공용 날씨 (design-sky-season).
// 돔: 밭 i 쪽 하늘(heading i×45°)에 그 달의 [천정·가운데·지평선] 3색 — 회전하면 하늘이 같이 돈다.
// 조명·안개·태양: 카메라가 바라보는 방향 f(연속 밭 인덱스)로 같은 smoothstep 보간.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, SECTOR_RAD, MID_R, headingOfIndex, polar } from './layout.js';
import { createWeather } from './weather.js';
import { BACKDROP } from './world.js';

const S = CONFIG.sky;
const LI = CONFIG.lights;
const TOP = S.colors.map((c) => new THREE.Color(c[0]));
const MID = S.colors.map((c) => new THREE.Color(c[1]));
const HOR = S.colors.map((c) => new THREE.Color(c[2]));
const INTRO = new THREE.Color(S.introColor);
const INTRO_LIGHT = new THREE.Color(S.introLight);
const WHITE = new THREE.Color(0xffffff);
const HEMI_GROUND = new THREE.Color(CONFIG.ground.yard).multiplyScalar(0.6);

/** 셰이더와 같은 보간: 연속 인덱스 f → (i0, i1, k) */
function keyframe(f) {
  const n = SECTOR_COUNT;
  const fl = Math.floor(f);
  const i0 = ((fl % n) + n) % n;
  const x = f - fl;
  return { i0, i1: (i0 + 1) % n, k: x * x * (3 - 2 * x) };
}

const domeVertex = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const domeFragment = /* glsl */`
  #define N ${SECTOR_COUNT}
  uniform vec3 uTop[N];
  uniform vec3 uMid[N];
  uniform vec3 uHor[N];
  uniform float uStars[N];
  uniform float uSpan;
  uniform float uTime;
  uniform vec3 uBack;         // 지평선 아래 = 바깥 땅이 번지는 배경색 (world.js BACKDROP) → 이음매 숨김
  uniform vec3 uIntro;
  uniform float uIntroMix;
  uniform vec3 uOvTop;
  uniform vec3 uOvBot;
  uniform float uOvTopW;
  uniform float uOvBotW;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = atan(d.x, -d.z);
    if (h < 0.0) h += 6.2831853;
    float f = h / uSpan;
    float fl = floor(f);
    int i0 = int(mod(fl, float(N)));
    int i1 = int(mod(fl + 1.0, float(N)));
    float x = f - fl;
    float k = x * x * (3.0 - 2.0 * x);
    vec3 top = mix(uTop[i0], uTop[i1], k);
    vec3 mid = mix(uMid[i0], uMid[i1], k);
    vec3 hor = mix(uHor[i0], uHor[i1], k);
    float stars = mix(uStars[i0], uStars[i1], k) * (1.0 - max(uOvTopW, uOvBotW)) * (1.0 - uIntroMix);
    top = mix(top, uOvTop, uOvTopW);
    hor = mix(hor, uOvBot, uOvBotW);
    mid = mix(mid, mix(uOvBot, uOvTop, 0.4), max(uOvTopW, uOvBotW) * (uOvTopW > 0.0 && uOvBotW > 0.0 ? 1.0 : 0.5));

    float y = d.y;
    vec3 col = mix(hor, mid, smoothstep(0.0, 0.24, y));
    col = mix(col, top, smoothstep(0.2, 0.8, y));

    // 별 (밤 쪽 하늘)
    if (stars > 0.001 && y > 0.06) {
      vec3 sp = d * 90.0;
      float r = hash(floor(sp));
      float star = step(0.975, r) * smoothstep(0.16, 0.02, length(fract(sp) - 0.5));
      star *= 0.6 + 0.4 * sin(uTime * (1.0 + 2.0 * r) + r * 90.0);
      col += vec3(0.85, 0.9, 1.0) * star * stars * smoothstep(0.06, 0.3, y);
    }

    col = mix(uBack, col, smoothstep(-0.02, 0.09, y));
    col = mix(col, uIntro, uIntroMix);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function createSky(scene) {
  const uniforms = {
    uTop: { value: TOP.map((c) => c.clone()) },
    uMid: { value: MID.map((c) => c.clone()) },
    uHor: { value: HOR.map((c) => c.clone()) },
    uStars: { value: [...S.stars] },
    uSpan: { value: SECTOR_RAD },
    uTime: { value: 0 },
    uBack: BACKDROP.color,
    uIntro: { value: INTRO.clone() },
    uIntroMix: { value: 1 },
    uOvTop: { value: new THREE.Color() },
    uOvBot: { value: new THREE.Color() },
    uOvTopW: { value: 0 },
    uOvBotW: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(CONFIG.camera.far * 0.9, 48, 24),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: domeVertex,
      fragmentShader: domeFragment,
    }),
  );
  dome.name = 'sky_dome';
  dome.renderOrder = 1;   // 불투명 물체 뒤에 그림 → 가려진 픽셀은 셰이딩 안 함 (깊이 테스트, 돔 반지름 < far)
  dome.frustumCulled = false;
  // 돔은 카메라를 따라다닌다: 원점 고정이면 SELECT(마당 중심에서 ~250 m)에서 반대쪽 돔이 camera.far 밖 → 검게 잘림
  dome.onBeforeRender = (_r, _s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  scene.add(dome);

  scene.fog = new THREE.Fog(0x000000, S.fogNear, S.fogFar);

  const hemi = new THREE.HemisphereLight(0xffffff, HEMI_GROUND, LI.hemi);
  const key = new THREE.DirectionalLight(0xffffff, LI.key);     // = 계절 태양
  const SH = S.shadow;
  key.castShadow = true;
  key.shadow.mapSize.set(SH.mapSize, SH.mapSize);
  key.shadow.bias = SH.bias;
  key.shadow.normalBias = SH.normalBias;
  const sc = key.shadow.camera;
  sc.left = -SH.extent; sc.right = SH.extent; sc.top = SH.extent; sc.bottom = -SH.extent;
  sc.near = SH.dist - SH.depth; sc.far = SH.dist + SH.depth;
  sc.updateProjectionMatrix();
  const shadowAt = new THREE.Vector3();   // 그림자 카메라 중심 (follow면 바라보는 밭 쪽으로)
  const texel = (SH.extent * 2) / SH.mapSize;
  const fill = new THREE.DirectionalLight(0xffffff, LI.fill);
  const rim = new THREE.DirectionalLight(0xffffff, LI.rim);
  scene.add(hemi, key, key.target, fill, rim);

  const weather = createWeather(scene);

  let override = null;   // 작품이 ctx.sky.override로 거는 값
  let camY = CONFIG.camera.select.y;
  const ovTop = new THREE.Color();
  const ovBot = new THREE.Color();
  const cTop = new THREE.Color();
  const cMid = new THREE.Color();
  const cHor = new THREE.Color();
  const tmp = new THREE.Color();
  // 배치 7 d4: 이번 프레임 허브 하늘이 실제로 쓴 지평선·가운데색 (INTRO 중립색·엔딩 override 반영) → 구름 바다(island.update)
  const hubHor = new THREE.Color();
  const hubMid = new THREE.Color();

  /**
   * @param f      밭 인덱스(소수, 순환) — 카메라 heading / 45°
   * @param intro  0..1 — 1이면 INTRO 중립 새벽색
   */
  function setBlend(f, intro = 0) {
    const { i0, i1, k } = keyframe(f);
    cTop.copy(TOP[i0]).lerp(TOP[i1], k);
    cMid.copy(MID[i0]).lerp(MID[i1], k);
    cHor.copy(HOR[i0]).lerp(HOR[i1], k);
    let elev = THREE.MathUtils.lerp(S.sunElev[i0], S.sunElev[i1], k);
    let inten = THREE.MathUtils.lerp(S.sunIntensity[i0], S.sunIntensity[i1], k);
    const fogScale = THREE.MathUtils.lerp(S.fogScale[i0], S.fogScale[i1], k);

    let ovTopW = 0;
    let ovBotW = 0;
    let weatherMult = 1;
    if (override) {
      const w = override.weight ?? 1;
      if (override.top) { ovTop.set(override.top); ovTopW = w; cTop.lerp(ovTop, w); }
      if (override.bottom) { ovBot.set(override.bottom); ovBotW = w; cHor.lerp(ovBot, w); cMid.lerp(ovBot, w * 0.6); }
      if (override.sunElev !== undefined) elev = THREE.MathUtils.lerp(elev, override.sunElev, w);
      if (override.sunIntensity !== undefined) inten = THREE.MathUtils.lerp(inten, override.sunIntensity, w);
      if (override.weather !== undefined) weatherMult = override.weather;
    }
    uniforms.uOvTop.value.copy(ovTop);
    uniforms.uOvBot.value.copy(ovBot);
    uniforms.uOvTopW.value = ovTopW;
    uniforms.uOvBotW.value = ovBotW;
    uniforms.uIntroMix.value = intro;
    uniforms.uTime.value = performance.now() / 1000;

    hubHor.copy(cHor).lerp(INTRO, intro);
    hubMid.copy(cMid).lerp(INTRO, intro);
    // 안개 = 바라보는 쪽 지평선색
    scene.fog.color.copy(cHor).lerp(INTRO, intro);
    // 배경색: 낮은 카메라(FIELD) = 지평선색, 높은 카메라(SELECT) = 하늘 가운데색 (화면 위쪽 띠가 하늘 그라디언트처럼)
    const high = THREE.MathUtils.smoothstep(camY, S.backdropY[0], S.backdropY[1]);
    BACKDROP.color.value.copy(cHor).lerp(cMid, high).lerp(INTRO, intro);
    const extra = Math.max(0, camY - CONFIG.camera.select.y) * S.fogHeightGain;
    scene.fog.near = S.fogNear * fogScale + extra;
    scene.fog.far = S.fogFar * fogScale + extra;

    // 태양: 바라보는 밭 쪽 하늘에서, 계절 고도로(그림자용 최소 고도). 밤(고도<0)이면 달빛처럼 약하게.
    elev = THREE.MathUtils.lerp(elev, S.introSunElev, intro);
    inten = THREE.MathUtils.lerp(inten, S.introSunIntensity, intro);
    const h = headingOfIndex(f);
    const e = THREE.MathUtils.degToRad(Math.max(elev, S.lightMinElev));
    // 그림자 카메라 중심: follow = 바라보는 밭 쪽(마당 중심에서 MID_R × follow), 아니면 원점. 텍셀 단위로 맞춰 회전 중 반짝임 줄임
    polar(h, MID_R * SH.follow, 0, shadowAt);
    shadowAt.x = Math.round(shadowAt.x / texel) * texel;
    shadowAt.z = Math.round(shadowAt.z / texel) * texel;
    key.target.position.copy(shadowAt);
    polar(h, Math.cos(e) * SH.dist, Math.sin(e) * SH.dist, key.position).add(shadowAt);
    const warm = 1 - THREE.MathUtils.clamp(elev / 50, 0, 1);   // 낮은 해일수록 지평선색
    key.color.copy(WHITE).lerp(cHor, 0.15 + 0.55 * warm).lerp(INTRO_LIGHT, intro);
    key.intensity = LI.key * Math.max(inten, 0.08);

    tmp.copy(cTop).lerp(cMid, 0.5);
    polar(h + Math.PI * 0.6, 120, 60, fill.position);
    fill.color.copy(tmp).lerp(INTRO_LIGHT, intro);
    polar(h + Math.PI, 150, 40, rim.position);
    rim.color.copy(cHor).lerp(WHITE, 0.3).lerp(INTRO_LIGHT, intro);
    hemi.color.copy(tmp).lerp(WHITE, 0.25).lerp(INTRO_LIGHT, intro);
    hemi.intensity = LI.hemi * (0.55 + 0.45 * Math.min(1, Math.max(inten, 0.25)));

    weather.update(f, intro, camY, weatherMult);
  }

  /** 높이 올라갈수록 안개를 멀리 (INTRO 부감에서 원 그래프가 바래지 않게) — 적용은 setBlend */
  function setCameraHeight(y) {
    camY = y;
  }

  return {
    setBlend,
    setCameraHeight,
    /** 마지막 setBlend의 { hor, mid } (THREE.Color, 읽기 전용) — 구름 바다가 하늘을 따라가게 */
    colors: Object.freeze({ hor: hubHor, mid: hubMid }),
    /** 작품용: { top?, bottom?, sunElev?, sunIntensity?, weather?(0..1 공용 날씨 배율), weight? } 또는 null */
    override(params) { override = params; },
  };
}
