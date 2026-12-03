// 하늘(그라디언트 돔)·안개·3점 조명 + 계절 태양. 방향(밭 인덱스, 소수) 보간.
// 날씨 파티클은 배치 1 (wt-b, 예정 src/weather.js).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, headingOfIndex, polar } from './layout.js';

const S = CONFIG.sky;
const TOP = S.colors.map((c) => new THREE.Color(c[0]));
const BOTTOM = S.colors.map((c) => new THREE.Color(c[1]));
const INTRO = new THREE.Color(S.introColor);

export function createSky(scene) {
  const uniforms = {
    topColor: { value: new THREE.Color() },
    bottomColor: { value: new THREE.Color() },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(CONFIG.camera.far * 0.9, 32, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vDir;
        void main() {
          float k = smoothstep(-0.05, 0.6, vDir.y);
          gl_FragColor = vec4(mix(bottomColor, topColor, k), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.name = 'sky_dome';
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  scene.add(dome);

  scene.fog = new THREE.Fog(0x000000, S.fogNear, S.fogFar);

  const LI = CONFIG.lights;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444033, LI.hemi);
  const key = new THREE.DirectionalLight(0xffffff, LI.key);     // = 계절 태양
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.05;
  const sc = key.shadow.camera;
  sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
  const fill = new THREE.DirectionalLight(0xffffff, LI.fill);
  const rim = new THREE.DirectionalLight(0xffffff, LI.rim);
  scene.add(hemi, key, key.target, fill, rim);

  let override = null;   // 작품이 ctx.sky.override로 거는 값
  const tmpTop = new THREE.Color();
  const tmpBottom = new THREE.Color();

  /**
   * @param f      밭 인덱스(소수, 순환) — 카메라 heading / 45°
   * @param intro  0..1 — 1이면 INTRO 중립 새벽색
   */
  function setBlend(f, intro = 0) {
    const n = SECTOR_COUNT;
    const i0 = ((Math.floor(f) % n) + n) % n;
    const i1 = (i0 + 1) % n;
    const k = f - Math.floor(f);
    tmpTop.copy(TOP[i0]).lerp(TOP[i1], k);
    tmpBottom.copy(BOTTOM[i0]).lerp(BOTTOM[i1], k);
    let elev = THREE.MathUtils.lerp(S.sunElev[i0], S.sunElev[i1], k);
    let inten = THREE.MathUtils.lerp(S.sunIntensity[i0], S.sunIntensity[i1], k);

    if (override) {
      const w = override.weight ?? 1;
      if (override.top) tmpTop.lerp(new THREE.Color(override.top), w);
      if (override.bottom) tmpBottom.lerp(new THREE.Color(override.bottom), w);
      if (override.sunElev !== undefined) elev = THREE.MathUtils.lerp(elev, override.sunElev, w);
      if (override.sunIntensity !== undefined) inten = THREE.MathUtils.lerp(inten, override.sunIntensity, w);
    }
    if (intro > 0) {
      tmpTop.lerp(INTRO, intro);
      tmpBottom.lerp(INTRO, intro);
    }
    uniforms.topColor.value.copy(tmpTop);
    uniforms.bottomColor.value.copy(tmpBottom);
    scene.fog.color.copy(tmpBottom);

    // 태양: 현재 바라보는 밭 쪽 하늘에서, 계절 고도로. 밤(고도<0)이면 달빛처럼 약하게.
    const h = headingOfIndex(f);
    const e = THREE.MathUtils.degToRad(Math.max(elev, 3));
    polar(h, Math.cos(e) * 200, Math.sin(e) * 200, key.position);
    key.color.copy(tmpBottom).lerp(new THREE.Color(0xffffff), 0.5);
    key.intensity = LI.key * Math.max(inten, 0.08);
    polar(h + Math.PI * 0.6, 120, 60, fill.position);
    fill.color.copy(tmpTop);
    polar(h + Math.PI, 150, 40, rim.position);
    hemi.color.copy(tmpTop);
    hemi.intensity = LI.hemi * (0.5 + 0.5 * Math.min(1, Math.max(inten, 0.2)));
  }

  /** 높이 올라갈수록 안개를 멀리 (INTRO 부감에서 원 그래프가 바래지 않게) */
  function setCameraHeight(y) {
    const extra = Math.max(0, y - CONFIG.camera.select.y) * 1.5;
    scene.fog.near = S.fogNear + extra;
    scene.fog.far = S.fogFar + extra;
  }

  return {
    setBlend,
    setCameraHeight,
    /** 작품용: { top?, bottom?, sunElev?, sunIntensity?, weight? } 또는 null */
    override(params) { override = params; },
  };
}
