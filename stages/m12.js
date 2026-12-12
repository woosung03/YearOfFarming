// 12월 여명 — 폭설 속 작은 새 밭 무대 (배치 6 2단계 wt-c). SoT = design-works/m12.md §C안 무대 · §배치 6 구현 · §피드백 1라운드
// 피드백 1라운드 (사용자 2026-12-10, ★ 2A·3A·4A): 착지 = 폭설 — 어두운 하늘·짙은 안개, 굵고 빠르게 비스듬히 내리는 눈(GPU 눈발),
// 작은 밭의 눈이 점점 쌓임, 뒤의 작은 새 헛간(허브 헛간 glb를 작게)은 실루엣 → **눈 속 한 곳 클릭**(밭 밖이면 밭 안으로 당김) →
// 주인공 = 작은 새 헛간과 작은 밭, 알고리즘 = Reaction-Diffusion(#11, Gray-Scott) 하나: 밭 = GPU 핑퐁 렌더 타깃 두 장
// (U·V·누적 녹음 M·녹은 시각 T) — 클릭 자리에 놓인 V 얼룩에서 미로 무늬가 번지며 눈을 녹인다(반응이 머무는 줄만 녹고 스쳐 간 칸은 다시 얼음).
// 클릭 자리에서 3월 새싹(m03_sprout, 3월과 같은 Shape Key 자람)이 튀어나오고, 녹은 칸마다 같은 모델의 작은 새싹이 같은 곡선으로 돋음(GPU).
// 녹은 비율(작은 축소 타깃을 비동기로 읽음) ≥ done → 눈발·안개가 잦아들고 빛(하늘 폭설 → 분홍 새벽 → 빛, 헛간 창 불빛) → 도장.
// 밭은 다 녹이지 않음 = 눈 속에 녹은 한 뙈기. CPU = 유니폼·하늘 몇 줄 + 렌더 패스 제출 (ctx.perf 'rd'·'m12').
// 피드백 2라운드 (사용자 2026-12-10 ★ 3A·4A): 착지 = 11월 끝 모습(밤하늘·달·달빛·서리 낀 땅 + 11월 WFC 새 고랑 그대로 — m11.js
// furrowPlan·furrowTiles, 같은 시드라 같은 무늬) → onEnter 뒤 5 s(buildStage intro)에 폭설이 시작되고(눈발 0 → 전부·하늘·짙은 안개)
// 고랑 골부터 눈이 차고 능선이 묻히며 밭 눈 덮개가 올라옴 · 판자 틀·헛간이 눈발 속에서 디졸브로 나타나 실루엣 → 그다음 지금 그대로(쌓임·클릭).
// 피드백 3라운드 (사용자 2026-12-10 ★ 1A·2A·3A): 변화를 9 s 동안 단계로 하나씩 — ① 어두워지고 구름이 달을 덮음 ② 눈이 내리기 시작·안개
// ③ 눈이 쌓임(고랑 골부터 메워짐) → 판자 틀이 흙에서 올라오며 눈 모자로 둘레가 드러남 ④ 착지부터 서 있던 어두운 헛간 실루엣에 눈이 쌓여
// 흰 윤곽 = "모든 게 묻혀 끝날 것 같은 어둠 — 그 안에 아직 서 있는 것". 노이즈 디졸브·빨강 번쩍 없음. 변화 중 클릭 = 바로 이 달(skip).
// 재사용 원천 = works/m12.js (Gray-Scott 식 — 옮겨 씀, 원본은 그대로). 3월 새싹 = stages/_tree.js loadSeed(import만)의 자식 m03_sprout.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m12.js (ctx.config.stages[12])
import { buildStage } from './_stage.js';
import { createFieldMask } from './_land.js';
import { loadSeed } from './_tree.js';
import { furrowPlan, furrowTiles, oldFieldTint, lightState, lightsNow, lightsMix, skyMixer } from './m11.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';
import { soilSpray } from './m09/fx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const month = 12;
export const assets = ['models/barn.glb', 'models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (arr, k) => (k < 0.5 ? lerp(arr[0], arr[1], k * 2) : lerp(arr[1], arr[2], k * 2 - 1));
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const easeOutBack = (k, s) => { const b = k - 1; return 1 + (s + 1) * b * b * b + s * b * b; };

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const PW = S.powder;
  const PL = S.plot, RD = S.rd, SN = S.snow, SP = S.sprouts, HE = S.hero, SU = S.sun, BA = S.barn, SF = S.snowfall, PI = S.pile, CV = S.sproutCurve, IN = S.intro;
  const S11 = ctx.config.stages[IN.from], LC = ctx.config.land;
  const X0 = PL.cx - PL.hw, X1 = PL.cx + PL.hw, Z0 = PL.cz - PL.hd, Z1 = PL.cz + PL.hd;
  const W = 2 * PL.hw, D = 2 * PL.hd;
  const renderer = ctx.renderer;

  // ---------- 땅: 밭 바닥 = 평평한 흙(조금 돋움), 둘레는 펴서 판자 틀이 앉게, 헛간 자리 비움 ----------
  const N = createNoise(1212);
  const outD = (x, z) => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Z0 - z, 0, z - Z1));
  const cSoil = new THREE.Color(PL.soil);
  const clear = [];
  for (let z = Z0 - 0.6; z <= Z1 + 0.6; z += 0.9) for (let x = X0 - 0.6; x <= X1 + 0.6; x += 0.9) clear.push({ x, z, r: 0.9 });
  clear.push({ x: BA.x, z: BA.z, r: 3.6 });
  // 착지 땅색 = 11월 끝: 11월 땅(서리) + 밭 안 시든 옛 밭 색 (m11.js oldFieldTint — 밭 경계는 이 달 땅 것)
  const fieldK = createFieldMask(ctx), oldTint = oldFieldTint(THREE, S11);
  const st = buildStage(ctx, {
    sky: { top: S.sky.storm[0], mid: S.sky.storm[1], horizon: S.sky.storm[2] },
    fog: { fogNear: S.fog.storm[0], fogFar: S.fog.storm[1] },
    mood: { pastel: { amount: S.sky.pastel } },
    light: S.light,
    intro: { from: IN.from, dur: IN.dur, tintFrom: (x, z, c) => oldTint(x, z, c, fieldK(x, z)) },
    land: {
      height: (x, z, h) => {
        const k = 1 - smooth(0, PL.flatten, outD(x, z));
        const kb = 1 - smooth(2.6, 4.2, Math.hypot(x - BA.x, z - BA.z));
        const y = lerp(h, PL.raise + 0.015 * N.noise2(x * 1.3, z * 1.3), k);
        return lerp(y, 0, kb);
      },
      tint: (x, z, c) => {
        const d = outD(x, z);
        if (d > 0.3) return;
        c.lerp(cSoil, 1 - smooth(0, 0.3, d));
      },
      clear,
    },
  });
  const { scene, land, tracker } = st;
  const ST = IN.stages;
  // 하늘·안개 색 = 공용 intro가 k 하나로 섞음 → ① 어두워짐 단계 곡선으로 덮어씀, 땅색(land.setFrom)은 ③ 눈 쌓임으로 (피드백 3라운드)
  const skyMix = skyMixer(ctx, scene, { top: S.sky.storm[0], mid: S.sky.storm[1], horizon: S.sky.storm[2] }, { ...ctx.config.stage.mood.pastel, amount: S.sky.pastel });
  const soilY = PL.raise;
  scene.traverse((o) => { if (o.name.startsWith('stage_tufts_')) o.visible = false; });   // 눈이 풀 무더기를 덮음
  st.lights.hemi.groundColor.set(SU.hemiGround);
  // 분위기 빛 입자·먼 바위: 폭설 속엔 안 보이고 잦아들면 나타남 (공용 createMood 그대로, 이 무대의 것만 값 조정)
  const motes = scene.getObjectByName('stage_mood_motes');
  const motesOpacity = motes ? motes.material.uniforms.uOpacity.value : 0;
  const rocks = scene.getObjectByName('stage_mood_rocks');
  const rocksColor = rocks ? rocks.material.color.clone() : null;

  // ---------- 하늘·빛 손잡이 (잦아듦 진행 c → 하늘 3색·안개·키 빛·비네트) ----------
  const dome = scene.getObjectByName('stage_sky');
  const DU = dome.material.uniforms;
  const PA = ctx.config.stage.mood.pastel;
  const toC = (arr) => arr.map((h) => new THREE.Color(h));
  const skyStops = [S.sky.storm, S.sky.dawn, S.sky.light].map(toC);   // [단계][top, mid, hor]
  const pastelC = [PA.top, PA.mid, PA.horizon].map((h) => new THREE.Color(h));
  const keyC = toC(SU.keyColor);
  const hemiC = toC(SU.hemiColor);
  const frontC = toC(SN.front);
  const { key, hemi, rim } = st.lights;
  const tmpC = new THREE.Color();
  const stop3 = (k, slot, out) => (k < 0.5
    ? out.copy(skyStops[0][slot]).lerp(skyStops[1][slot], k * 2)
    : out.copy(skyStops[1][slot]).lerp(skyStops[2][slot], k * 2 - 1)).lerp(pastelC[slot], S.sky.pastel);
  const keyDist = key.position.length();

  // ---------- 해: 원반 + 빛무리 + 빛살 (−Z 지평선, 잦아든 뒤에만) ----------
  const glowTex = tracker.track(glowTexture(THREE));
  const raysTex = tracker.track(raysTexture(THREE));
  const sun = new THREE.Group();
  sun.name = 'm12_sun';
  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: SU.color, fog: false, toneMapped: false, transparent: true, depthWrite: false }));
  sunDisc.scale.setScalar(SU.size);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: SU.glow, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sunHalo.scale.setScalar(SU.halo);
  const sunRays = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTex, color: SU.glow, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  sunRays.scale.setScalar(SU.rays);
  sun.add(sunHalo, sunRays, sunDisc);
  sun.renderOrder = -0.5;
  scene.add(sun);

  let calmK = 0, calmApplied = -1;
  function applyCalm() {
    const k = calmK;
    if (st.intro.done) {                                  // 변화 중 하늘·안개 색 = 공용 intro (11월 → 폭설, 끝 = stop3(0)과 같은 색)
      stop3(k, 0, DU.uTop.value);
      stop3(k, 1, DU.uMid.value);
      stop3(k, 2, DU.uHor.value);
      DU.uBelow.value.copy(DU.uHor.value);
      scene.fog.color.copy(DU.uHor.value);
      scene.background.copy(DU.uHor.value);
    }
    const kf = k * k;                                     // 안개는 끝 무렵에 크게 걷힘 (헛간이 실루엣 → 또렷)
    scene.fog.near = lerp(S.fog.storm[0], S.fog.calm[0], kf);
    scene.fog.far = lerp(S.fog.storm[1], S.fog.calm[1], kf);
    const el = THREE.MathUtils.degToRad(lerp(SU.elev[0], SU.elev[1], k));
    sun.position.set(Math.sin(SU.az) * Math.cos(el), Math.sin(el), -Math.cos(SU.az) * Math.cos(el)).multiplyScalar(SU.dist);
    sun.visible = k > 0.001;
    sunHalo.material.opacity = 0.8 * smooth(0.1, 0.8, k);
    sunRays.material.opacity = smooth(0.45, 1, k) * 0.7;
    sunDisc.material.opacity = smooth(0.25, 0.7, k);
    const le = THREE.MathUtils.degToRad(lerp(SU.lightElev[0], SU.lightElev[1], k));
    key.position.set(Math.sin(SU.az) * Math.cos(le), Math.sin(le), -Math.cos(SU.az) * Math.cos(le)).multiplyScalar(keyDist);
    key.color.copy(k < 0.5 ? tmpC.copy(keyC[0]).lerp(keyC[1], k * 2) : tmpC.copy(keyC[1]).lerp(keyC[2], k * 2 - 1));
    key.intensity = lerp3(SU.key, k);
    hemi.intensity = lerp3(SU.hemi, k);
    hemi.color.copy(hemiC[0]).lerp(hemiC[1], smooth(0, 1, k));
    rim.intensity = lerp3(SU.rim, k);
    SNU.uFront.value.copy(frontC[0]).lerp(frontC[1], smooth(0.1, 0.6, k));
    snowMat.emissiveIntensity = SN.stormGlow * (1 - smooth(0, 0.7, k));
    for (const m of barnWindows) m.emissiveIntensity = lerp(BA.windowGlow[0], BA.windowGlow[1], smooth(0.15, 0.9, k));
    pool.U.uAmt.value = BA.pool.amt * smooth(0.15, 0.9, k);           // 창 불빛 웅덩이 (배치 8)
    powder.U.uLight.value = heroPuff.U.uLight.value = lerp(PW.light[0], PW.light[1], k);
    barnU.uDark.value = lerp(BA.dark, 1, smooth(0.1, 0.8, k));   // 실루엣 → 잦아들며 붉은 헛간 (눈 덮인 지붕은 그대로)
    glitterU.uSun.value = k;
    if (st.post) st.post.vignette.uniforms.uAmount.value = lerp(S.vignette[0], S.vignette[1], k);
    if (motes) motes.material.uniforms.uOpacity.value = motesOpacity * smooth(0.3, 1, k);
    if (rocks) rocks.material.color.copy(rocksColor).lerp(DU.uHor.value, 1 - smooth(0.4, 1, k));
    calmApplied = k;
  }

  // ---------- 판자 틀 (밭 둘레, 메시 1개 — 판자·말뚝 + 쌓여 가는 눈 모자) ----------
  const frame = boardFrame(THREE, PL, X0, X1, Z0, Z1, land);
  scene.add(frame);
  const capU = frame.material.userData.u;
  // 착지(11월 끝)엔 흙 속에 묻혀 있음 → ③ 눈이 쌓이는 동안 올라오며 눈 모자 → 흰 사각 둘레 (피드백 3라운드 ★ 2A). 묻혀 있는 동안 그림자 안 드리움
  frame.castShadow = false;

  // ---------- 작은 새 헛간 = 허브 헛간 glb를 작게 (재질은 복제 — 허브 헛간과 공유하지 않음). 폭설 속 실루엣 ----------
  //   피드백 3라운드 (★ 1A): 착지부터 어두운 실루엣으로 서 있음(밝기 × dark) → ④ 윗면부터 눈이 쌓여 흰 윤곽 → 잦아들 때 붉은 헛간
  const barnSrc = await ctx.loadGLB('models/barn.glb');
  for (const n of BA.hide) { const o = barnSrc.getObjectByName(n); if (o) o.visible = false; }
  const barnWindows = [];
  const winColor = new THREE.Color(BA.window);
  const barnU = {
    uDark: { value: BA.dark }, uHaze: { value: BA.haze }, uHazeShade: { value: BA.hazeShade }, uSnow: { value: 0 }, uSnowCol: { value: new THREE.Color(BA.snow) }, uSnowNoise: { value: BA.snowNoise },
  };
  barnSrc.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    for (const m of [o.material].flat()) {
      if (m.name === 'barn_red') m.color.set(BA.red);
      if (m.emissive) { m.emissive.set(0x000000); m.emissiveIntensity = 0; }
      patchBarnSnow(m, barnU, m.name === 'barn_roof');   // 지붕 = 앞 모서리(처마 띠)까지 덮음 → 흰 윤곽
    }
  });
  for (let n = 0; n < 8; n++) {
    barnSrc.getObjectByName(`barn_window_${n}`)?.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [o.material].flat()) m.emissive = winColor.clone();
    });
  }
  // 배치 7 b3: 재질별로 합침 (glb 29 재질·보이는 메시 21개 → 6 draw). 창 8개 = 같은 색 → 재질 하나 (창 불빛은 그 재질 하나로)
  const barn = mergeByMaterial(THREE, barnSrc, (o) => {
    for (let p = o; p && p !== barnSrc; p = p.parent) if (/^barn_window_\d+$/.test(p.name)) return 'window';
    return null;
  });
  barn.name = 'm12_new_barn';
  barn.traverse((o) => { if (o.isMesh && o.userData.mergeKey === 'window') barnWindows.push(o.material); });
  barn.scale.setScalar(BA.scale);
  barn.rotation.y = BA.yaw;
  barn.position.set(BA.x, land.heightAt(BA.x, BA.z) - 0.02, BA.z);
  scene.add(barn);
  // 배치 8: 창 불빛 웅덩이 (데칼 1장 — 창 불빛과 같은 곡선으로 켜짐, applyCalm)
  const pool = lightPool(THREE, barn, BA, land);
  scene.add(pool.mesh);

  // =====================================================================================
  // 주 Reaction-Diffusion: GPU 핑퐁 렌더 타깃 (RGBA = U · V · 누적 녹음 M · 녹은 시각 T(−1 = 아직))
  // =====================================================================================
  const NX = RD.nx, NZ = RD.nz;
  const floatRT = renderer.extensions.has('EXT_color_buffer_float');
  const mkRT = (w, h, type) => tracker.track(new THREE.WebGLRenderTarget(w, h, {
    type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  }));
  const rtType = floatRT ? THREE.FloatType : THREE.HalfFloatType;
  let rtA = mkRT(NX, NZ, rtType), rtB = mkRT(NX, NZ, rtType);
  const RW = Math.ceil(NX / RD.reduce), RH = Math.ceil(NZ / RD.reduce);
  const rtRed = mkRT(RW, RH, THREE.UnsignedByteType);
  const quadGeo = tracker.track(new THREE.PlaneGeometry(2, 2));
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(quadGeo);
  quad.frustumCulled = false;
  quadScene.add(quad);
  const RES = new THREE.Vector2(NX, NZ);
  const quadVert = /* glsl */`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // 처음 = 온통 눈 (U 1 · V 0 · 안 녹음) — 클릭 전엔 반응이 없음
  const initMat = tracker.track(new THREE.ShaderMaterial({
    vertexShader: quadVert,
    fragmentShader: /* glsl */`void main() { gl_FragColor = vec4(1.0, 0.0, 0.0, -1.0); }`,
    depthTest: false, depthWrite: false,
  }));
  // 클릭 자리: 들쭉날쭉한 V 얼룩(반응의 씨) + 그 안쪽은 바로 녹음(큰 새싹이 나올 구멍)
  const seedU = {
    uState: { value: null }, uRes: { value: RES }, uAt: { value: new THREE.Vector2() },
    uSeedR: { value: RD.seedR * NX / W }, uMeltR: { value: RD.meltR * NX / W }, uTime: { value: 0 },
  };
  const seedMat = tracker.track(new THREE.ShaderMaterial({
    uniforms: seedU,
    vertexShader: quadVert,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uState; uniform vec2 uRes, uAt; uniform float uSeedR, uMeltR, uTime;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec4 c = texelFetch(uState, ivec2(gl_FragCoord.xy), 0);
        vec2 d = gl_FragCoord.xy - uAt;
        float r = length(d), a = atan(d.y, d.x);
        float wob = 0.78 + 0.22 * sin(a * 5.0 + 1.3) * sin(a * 3.0 - 0.4) + 0.1 * sin(a * 11.0 + 2.1);
        if (r < uSeedR * wob) { c.x = 0.5; c.y = 0.25 + 0.25 * h2(gl_FragCoord.xy); }
        if (r < uMeltR * wob) { c.z = 1.0; if (c.w < 0.0) c.w = uTime; }
        gl_FragColor = c;
      }`,
    depthTest: false, depthWrite: false,
  }));
  const rdU = {
    uState: { value: null }, uRes: { value: RES },
    uFeed: { value: RD.feed }, uKill: { value: RD.kill }, uDu: { value: RD.du }, uDv: { value: RD.dv },
    uVLo: { value: RD.vLo }, uVInv: { value: 1 / (RD.vHi - RD.vLo) }, uMelted: { value: RD.melted },
    uGain: { value: RD.gain }, uRefreeze: { value: RD.refreeze }, uTime: { value: 0 },
  };
  const rdMat = tracker.track(new THREE.ShaderMaterial({
    uniforms: rdU,
    vertexShader: quadVert,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uState; uniform vec2 uRes;
      uniform float uFeed, uKill, uDu, uDv, uVLo, uVInv, uMelted, uGain, uRefreeze, uTime;
      vec4 S(ivec2 p) { return texelFetch(uState, clamp(p, ivec2(0), ivec2(uRes) - 1), 0); }   // 테두리 = 가장자리 값 (no-flux)
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        vec4 c = S(p);
        vec4 n4 = S(p + ivec2(1, 0)) + S(p + ivec2(-1, 0)) + S(p + ivec2(0, 1)) + S(p + ivec2(0, -1));
        vec4 d4 = S(p + ivec2(1, 1)) + S(p + ivec2(-1, 1)) + S(p + ivec2(1, -1)) + S(p + ivec2(-1, -1));
        vec2 lap = 0.2 * n4.xy + 0.05 * d4.xy - c.xy;                       // 9점 라플라시안
        float u = c.x, v = c.y, uvv = u * v * v;
        float u2 = u + uDu * lap.x - uvv + uFeed * (1.0 - u);
        float v2 = v + uDv * lap.y + uvv - (uFeed + uKill) * v;
        // 녹음 M: 반응(V)이 머무는 칸에서 쌓이고(질척), 반응이 지나가기만 한 칸은 다시 얼어 줄어듦 → 무늬(줄)대로 녹음.
        // M ≥ melted가 되면 녹은 칸으로 굳음(1, 다시 얼지 않음)
        float mv = clamp((v2 - uVLo) * uVInv, 0.0, 1.0);
        float m = c.z;
        if (m < uMelted) {
          m = clamp(m + uGain * mv - uRefreeze * (1.0 - mv), 0.0, 1.0);
          if (m >= uMelted) m = 1.0;
        }
        float t = c.w;
        if (t < 0.0 && m >= uMelted) t = uTime;                              // 녹은 시각 (새싹이 여기서부터 돋음)
        gl_FragColor = vec4(clamp(u2, 0.0, 1.0), clamp(v2, 0.0, 1.0), m, t);
      }`,
    depthTest: false, depthWrite: false,
  }));
  const redMat = tracker.track(new THREE.ShaderMaterial({
    uniforms: { uState: { value: null }, uRes: { value: RES }, uMelted: { value: RD.melted } },
    vertexShader: quadVert,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uState; uniform vec2 uRes; uniform float uMelted;
      void main() {
        ivec2 o = ivec2(gl_FragCoord.xy) * ${RD.reduce};
        float n = 0.0, m = 0.0;
        for (int y = 0; y < ${RD.reduce}; y++) for (int x = 0; x < ${RD.reduce}; x++) {
          ivec2 q = o + ivec2(x, y);
          if (q.x >= int(uRes.x) || q.y >= int(uRes.y)) continue;
          n += 1.0;
          m += step(uMelted, texelFetch(uState, q, 0).z);
        }
        gl_FragColor = vec4(m / ${(RD.reduce * RD.reduce).toFixed(1)}, n / ${(RD.reduce * RD.reduce).toFixed(1)}, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  }));
  function pass(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }
  function swapTo(mat) {                     // 상태 A를 읽어 B에 쓰고 바꿈
    const prev = renderer.getRenderTarget();
    mat.uniforms.uState.value = rtA.texture;
    pass(mat, rtB);
    const t = rtA; rtA = rtB; rtB = t;
    renderer.setRenderTarget(prev);
    stateU.uState.value = rtA.texture;
  }
  function rdSteps(n) {
    const end = ctx.perf.time('rd');
    const prev = renderer.getRenderTarget();
    for (let s = 0; s < n; s++) {
      rdU.uState.value = rtA.texture;
      pass(rdMat, rtB);
      const t = rtA; rtA = rtB; rtB = t;
    }
    renderer.setRenderTarget(prev);
    stateU.uState.value = rtA.texture;
    end();
  }
  {
    const prev = renderer.getRenderTarget();
    pass(initMat, rtA);
    renderer.setRenderTarget(prev);
  }
  /**
   * 배치 8 §2 (act 57 ms): RD 패스 재질은 무대 장면 밖(quadScene)이라 호스트 예열에 안 잡혀 클릭 프레임에 셋이 한꺼번에
   * 컴파일됐다(씨 → 반응 → 축소). 렌더 타깃을 건 채(선형·톤매핑 없음 = 실제 패스와 같은 프로그램) 미리 컴파일 → 링크를 기다림.
   */
  function warmPasses(r) {
    if (!r.compileAsync) return null;
    const prev = r.getRenderTarget();
    const jobs = [];
    for (const [m, target] of [[seedMat, rtB], [rdMat, rtB], [redMat, rtRed]]) {
      quad.material = m;
      m.uniforms.uState.value = rtA.texture;
      r.setRenderTarget(target);
      jobs.push(r.compileAsync(quadScene, quadCam));
    }
    r.setRenderTarget(prev);
    return Promise.all(jobs);
  }
  // 상태 텍스처를 읽는 무대 셰이더 공용 유니폼 (눈 덮개 · 새싹 · 반짝임)
  const stateU = {
    uState: { value: rtA.texture }, uRes: { value: RES },
    uBox: { value: new THREE.Vector4(X0, Z0, 1 / W, 1 / D) },
    uTime: { value: 0 },
  };

  // 녹은 비율 = 축소 타깃(블록마다 녹은 칸 수)을 비동기로 읽음 (멈춤 없이, readEvery마다)
  const redBuf = new Uint8Array(RW * RH * 4);
  let coverage = 0, reading = false, readT = 0;
  function readCoverage() {
    if (reading) return;
    const prev = renderer.getRenderTarget();
    redMat.uniforms.uState.value = rtA.texture;
    pass(redMat, rtRed);
    renderer.setRenderTarget(prev);
    const done = () => {
      reading = false;
      if (!alive) return;
      let m = 0, n = 0;
      for (let i = 0; i < RW * RH; i++) { m += redBuf[i * 4]; n += redBuf[i * 4 + 1]; }
      coverage = n ? m / n : 0;
    };
    reading = true;
    if (renderer.readRenderTargetPixelsAsync) {
      renderer.readRenderTargetPixelsAsync(rtRed, 0, 0, RW, RH, redBuf).then(done, () => { reading = false; });
    } else {
      renderer.readRenderTargetPixels(rtRed, 0, 0, RW, RH, redBuf);
      done();
    }
  }

  // ---------- 눈 덮개: 밭 안 한 장 — 점점 쌓이고(두께), M으로 낮아지고 뚫림 ----------
  const snowGeo = new THREE.PlaneGeometry(W, D, SN.seg[0], SN.seg[1]);
  snowGeo.rotateX(-Math.PI / 2);
  snowGeo.translate(PL.cx, soilY + SN.lift, PL.cz);
  const snowMat = snowMaterial(THREE, SN, PI, stateU, RD);
  const snow = new THREE.Mesh(snowGeo, snowMat);
  snow.name = 'm12_snowcover';
  snow.receiveShadow = true;
  snow.frustumCulled = false;
  scene.add(snow);
  const SNU = snow.material.userData.u;

  // ---------- 3월 새싹 모델 (m03_seed의 자식 m03_sprout — Shape Key 3개, 씨앗은 쓰지 않음) ----------
  const seed = await loadSeed(ctx);
  const sproutSrc = seed.getObjectByName('m03_sprout');
  sproutSrc.removeFromParent();
  tracker.track(seed);                        // 쓰지 않는 씨앗의 복제 재질도 dispose 대상으로
  const sproutMat = [sproutSrc.material].flat()[0];
  if (sproutMat.emissive) { sproutMat.emissive.copy(sproutMat.color); sproutMat.emissiveIntensity = HE.emissive; }
  const morph = sproutMorphGeometry(THREE, sproutSrc);   // 작은 새싹용: 세 모양을 정점 속성으로 (GPU에서 섞음)

  // 3월과 같은 자람 곡선: 진행 p 0..grow[1] → [크기(닫힌 눈이 자람), stage1, stage2]
  function sproutPose(p, out) {
    out[0] = 1 - (1 - clamp01(p / CV.open[0])) ** 3;
    if (p <= CV.grow[0]) { out[1] = easeInOut(clamp01((p - CV.open[0]) / (CV.open[1] - CV.open[0]))); out[2] = 0; }
    else { const k = easeInOut(clamp01((p - CV.grow[0]) / (CV.grow[1] - CV.grow[0]))); out[1] = 1 - k; out[2] = k; }
    return out;
  }

  // ---------- 큰 새싹: 클릭 자리에서 눈을 뚫고 튀어나옴 (3월 새싹 그대로 — Shape Key) ----------
  const hero = new THREE.Group();
  hero.name = 'm12_hero_sprout';
  hero.visible = false;
  sproutSrc.position.set(0, 0, 0);
  sproutSrc.castShadow = true;
  sproutSrc.receiveShadow = true;
  sproutSrc.frustumCulled = false;
  hero.add(sproutSrc);
  scene.add(hero);
  {
    const P = sproutSrc.geometry.attributes.position;       // 닫힌 눈(기본 모양) 밑을 그룹 원점에 (Box3는 모양 키까지 넣어 잡음)
    let minY = Infinity;
    for (let i = 0; i < P.count; i++) minY = Math.min(minY, P.getY(i));
    sproutSrc.position.y = -minY * sproutSrc.scale.y;
  }
  const heroKeys = sproutSrc.morphTargetInfluences || [];
  const heroHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: HE.haloColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  heroHalo.scale.setScalar(HE.halo);
  heroHalo.visible = false;
  scene.add(heroHalo);
  const pose = [0, 0, 0];
  let heroT = -1;
  function applyHero() {
    const p = clamp01((heroT - HE.delay) / HE.dur) * CV.grow[1];
    sproutPose(p, pose);
    const s0 = p <= 0 ? 0 : easeOutBack(clamp01(p / CV.open[0]), HE.pop);
    hero.scale.setScalar(Math.max(HE.scale * (0.3 + 0.7 * s0) * (p > 0 ? 1 : 0), 1e-3));
    hero.position.y = soilY - HE.sink * (1 - clamp01(s0));
    if (heroKeys.length) { heroKeys[0] = pose[1]; heroKeys[1] = pose[2]; for (let i = 2; i < heroKeys.length; i++) heroKeys[i] = 0; }
    const since = heroT - HE.delay;
    heroHalo.visible = since > 0;
    heroHalo.material.opacity = since > 0 ? lerp(HE.haloOpacity[1], HE.haloOpacity[0], Math.exp(-since * 1.6)) * smooth(0, 0.25, since) : 0;
    heroHalo.position.set(hero.position.x, soilY + 0.25 + 0.5 * HE.scale * morph.top * s0 * 0.5, hero.position.z);
  }

  // ---------- 작은 새싹: 녹은 칸마다 같은 모델·같은 자람 곡선 (InstancedMesh 하나, 녹은 시각 T부터 GPU에서) ----------
  const rnd = mulberry32(1203);
  const spr = [];
  for (let z = Z0 + SP.inset; z <= Z1 - SP.inset + 1e-6; z += SP.dz) {
    for (let x = X0 + SP.inset; x <= X1 - SP.inset + 1e-6; x += SP.dx) {
      spr.push({ x: x + (rnd() * 2 - 1) * SP.jitter, z: z + (rnd() * 2 - 1) * SP.jitter, s: lerp(SP.scale[0], SP.scale[1], rnd()), yaw: rnd() * Math.PI * 2 });
    }
  }
  const NS = spr.length;
  const sprMat = sproutMaterial(THREE, sproutMat, SP, CV, HE, stateU, morph.top);
  const sprouts = new THREE.InstancedMesh(morph.geo, sprMat, NS);
  sprouts.name = 'm12_sprouts';
  sprouts.castShadow = false;            // 정점 변형이 그림자 패스에 없음
  sprouts.receiveShadow = true;
  sprouts.frustumCulled = false;
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    spr.forEach((s, i) => sprouts.setMatrixAt(i, m4.compose(v.set(s.x, soilY - 0.01, s.z), q.setFromAxisAngle(up, s.yaw), s3.setScalar(s.s))));
    sprouts.instanceMatrix.needsUpdate = true;
  }
  scene.add(sprouts);
  const SPU = sprMat.userData.u;

  // ---------- 폭설: GPU 눈발 (카메라 앞 상자 안에서 감싸 돎) ----------
  const fall = createSnowfall(THREE, SF, mulberry32(1229));
  scene.add(fall.points);

  // ---------- 배치 8: 새싹이 솟을 때 눈 가루 튐 — 작은 새싹 = GPU (녹은 시각 T를 읽음), 큰 새싹 = 클릭 뒤 한 번 크게 ----------
  const powder = snowPowder(THREE, spr, soilY, PW, stateU, SPU, fall.U.uScale);
  scene.add(powder.points);
  const heroPuff = soilSpray(THREE, PW.hero, 'm12_hero_powder');
  heroPuff.U.uLight.value = PW.light[0];
  scene.add(heroPuff.points);
  let heroPuffed = false;
  const puffP = new THREE.Vector3();

  // ---------- MAY 눈밭 반짝임 (둘레 눈 — 잦아든 뒤에만, 금빛으로) ----------
  const GL = S.glitter;
  const glitterU = { uSun: { value: 0 }, uTime: stateU.uTime, uScale: fall.U.uScale, uSize: { value: GL.size }, uOpacity: { value: GL.opacity },
    uNight: { value: new THREE.Color(GL.night) }, uDay: { value: new THREE.Color(GL.day) } };
  {
    const pos = [], ph = [];
    for (let i = 0; i < GL.count; i++) {
      const a = rnd() * Math.PI * 2, r = 1.5 + Math.sqrt(rnd()) * GL.r;
      const x = Math.cos(a) * r + PL.cx, z = Math.sin(a) * r + PL.cz;
      if (outD(x, z) < 0.4 || Math.hypot(x - BA.x, z - BA.z) < 3) continue;
      pos.push(x, land.heightAt(x, z) + 0.04, z);
      ph.push(rnd() * 60);
    }
    for (let i = 0; i < GL.plot; i++) {        // 밭 눈 위 (녹으면 꺼짐)
      pos.push(lerp(X0 + 0.1, X1 - 0.1, rnd()), soilY + SN.lift + PI.thick[1] + 0.02, lerp(Z0 + 0.1, Z1 - 0.1, rnd()));
      ph.push(rnd() * 60);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
    const glitter = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...glitterU, uState: stateU.uState, uRes: stateU.uRes, uBox: stateU.uBox },
      vertexShader: STATE_GLSL + /* glsl */`
        attribute float aPh;
        uniform float uSun, uScale, uSize;
        varying float vI;
        void main() {
          float tw = pow(0.5 + 0.5 * sin(uTime * (1.1 + fract(aPh * 7.3) * 2.2) + aPh), 12.0);
          vI = (0.08 + 0.92 * tw) * smoothstep(0.2, 0.9, uSun);
          vec2 uv = m12uv(position.xz);
          if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) vI *= 1.0 - smoothstep(0.1, 0.3, m12melt(uv));
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = vI > 0.01 ? min(uSize * (0.6 + 0.9 * tw) * uScale / max(-mv.z, 0.3), 24.0) : 0.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uNight, uDay; uniform float uSun, uOpacity;
        varying float vI;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.0, d); a *= a;
          gl_FragColor = vec4(mix(uNight, uDay, uSun), a * vI * uOpacity);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    glitter.name = 'm12_glitter';
    glitter.frustumCulled = false;
    scene.add(glitter);
  }

  // =====================================================================================
  // 착지 = 11월 끝 모습 (피드백 2라운드, 사용자 2026-12-10 ★) — 고랑·달·빛·안개·먼 나무를 intro.k로 폭설까지
  // =====================================================================================
  // 11월 새 고랑 = 11월 무대와 같은 WFC 풀이·타일 (시드 고정 → 11월 끝과 같은 무늬), 다 솟은 뒤 모습 → 골부터 눈, 능선이 묻힘
  const tiles = furrowTiles(THREE, S11, land, furrowPlan(S11));
  st.tracker.track(tiles.customDepthMaterial);     // 11월 고랑 그림자 깊이 재질 (배치 7 b2 — 장면 추적기가 못 봄)
  const TU = tiles.material.userData.u;
  TU.uTau.value = 1e4;
  TU.uSnowCol.value.set(SN.color);
  // 배치 8 확인 과제: 11월 칸이 20×15로 넓어져 헛간 발자국이 고랑 타일 한가운데 → 벽 안 타일은 숨기고 벽 둘레 능선은 낮춤 (m11 동결 — 정점 속성만)
  apronTiles(THREE, tiles, barn, BA.apron, BA.scale);
  scene.add(tiles);
  // 11월 달 → ① 어두운 구름 띠가 바람 쪽에서 와 덮음 (MAY — 흐려지는 페이드 대신)
  const MO = S11.moon;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: MO.color, fog: false, depthWrite: false, transparent: true, toneMapped: false }));
  moon.scale.setScalar(MO.size);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: MO.haloColor, fog: false, depthWrite: false, transparent: true, opacity: MO.haloOpacity, blending: THREE.AdditiveBlending,
  }));
  moonHalo.scale.setScalar(MO.halo);
  for (const sp of [moonHalo, moon]) {
    sp.name = 'm12_nov_moon';
    sp.position.set(...MO.dir).normalize().multiplyScalar(MO.dist);
    sp.renderOrder = -0.5;
    scene.add(sp);
  }
  const ICL = IN.cloud;
  const cloudTex = tracker.track(cloudTexture(THREE));
  const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true }));
  cloud.name = 'm12_storm_cloud';
  cloud.scale.set(ICL.size[0], ICL.size[1], 1);
  cloud.renderOrder = -0.4;                 // 달 뒤에 그려 덮음
  cloud.frustumCulled = false;              // 화면 밖에서 들어옴 → 첫 프레임에 셰이더 컴파일 (들어오는 순간 멈칫 방지)
  scene.add(cloud);
  const moonDir = new THREE.Vector3(...MO.dir).normalize();
  const cloudSide = new THREE.Vector3().crossVectors(moonDir, new THREE.Vector3(0, 1, 0)).normalize();   // 화면 오른쪽 (바람 +X 쪽)
  // 먼 침엽수 (이 달 땅 나무): 11월 끝엔 어두운 실루엣 → 눈이 덮어 하얗게 (인스턴스 색)
  const crowns = land.group.getObjectByName('stage_tree_crowns');
  const crownCols = [];
  if (crowns?.instanceColor) for (let i = 0; i < crowns.count; i++) crownCols.push(crowns.getColorAt(i, new THREE.Color()));
  const treeDark = new THREE.Color(IN.trees.dark);
  // 빛·안개·비네트: 11월 무대 값 → 폭설 (applyCalm(0) 값)
  const lightFrom = lightState(ctx, IN.from, S11.light, LC.months[IN.from].grass);
  lightFrom.keyColor.set(S11.keyColor);
  const vigFrom = ctx.config.stage.post.vignette.amount;

  // 무대 레이캐스트 끔: 클릭은 광선 ↔ 눈 높이 평면으로 직접 — 이동마다 하는 큰 땅 레이캐스트 비용 제거
  scene.traverse((o) => { o.raycast = () => {}; });
  applyCalm();
  const lightStorm = lightsNow(st.lights);

  // ---------- 진행: storm(쌓임) → 클릭 → melt(무늬 번짐·새싹) → calm(잦아듦·빛) → done(도장, runAfter초 더 번지다 멈춤) ----------
  let phase = 'storm', clock = 0, pileT = 0, calmT = 0, doneT = 0, stepAcc = 0, rdOn = false, entered = false, alive = true, hintKey = '';
  let thick = PI.thick[0];
  let fallAmt = 0, introApplied = -1;
  const sk = (w, raw) => smooth(w[0], w[1], raw);
  const frameY0 = frame.position.y;
  function applyIntro() {
    const I = st.intro, raw = I.raw;
    if (raw === introApplied) return;
    introApplied = raw;
    // ① 어두워짐: 하늘·안개 색(공용 값을 덮어씀)·빛·비네트 11월 밤 → 폭설, 먼 바위가 지평선색에 묻힘 · 구름 띠가 와서 달을 덮음
    const dk = sk(ST.dark, raw);
    skyMix(dk);
    lightsMix(st.lights, lightFrom, lightStorm, dk);
    if (st.post) st.post.vignette.uniforms.uAmount.value = lerp(vigFrom, S.vignette[0], dk);
    if (rocks) rocks.material.color.copy(rocksColor).lerp(DU.uHor.value, dk);
    const ck = sk(ST.cloud, raw);
    cloud.position.copy(moonDir).multiplyScalar(ICL.dist).addScaledVector(cloudSide, -(1 - ck) * ICL.travel);
    cloud.material.color.copy(DU.uHor.value).lerp(DU.uMid.value, ICL.mix).multiplyScalar(ICL.shade);
    cloud.visible = !I.done;
    moon.visible = moonHalo.visible = ck < 1;          // 다 덮인 뒤 숨김 (구름 뒤라 안 보임)
    // ② 눈이 내리기 시작해 굵고 빨라짐 · 안개가 짙어짐 (분위기 빛 입자는 눈·안개에 묻힘)
    const sn = sk(ST.snow, raw);
    fallAmt = sn;
    scene.fog.near = lerp(S11.fog.fogNear, S.fog.storm[0], sn);
    scene.fog.far = lerp(S11.fog.fogFar, S.fog.storm[1], sn);
    if (motes) motes.material.uniforms.uOpacity.value = motesOpacity * (1 - sn);
    // 헛간 실루엣을 밤 어둠에 묻어 둔 만큼 → 짙어지는 안개가 이어받음 (헛간 자리의 실제 안개 비율만큼 덜어 냄 — 중간에 검게 튀지 않게)
    const fb = clamp01((ctx.camera.position.distanceTo(barn.position) - scene.fog.near) / Math.max(scene.fog.far - scene.fog.near, 1e-3));
    barnU.uHaze.value = BA.haze * (1 - sn) * (1 - fb);
    // ③ 눈이 쌓임: 고랑 골부터 메워지고 능선이 묻힘 · 땅색(공용 값을 덮어씀)·먼 침엽수가 하얘짐 · 밭 눈 덮개가 흙 아래에서 올라옴
    //    (덮개는 고랑 능선이 낮아지는 때(uSnow 0.35~)에 맞춰 — 맨흙 밭이 검은 판으로 드러나지 않게)
    const pk = sk(ST.pile, raw);
    thick = lerp(IN.coverFrom, PI.thick[0], smooth(IN.coverAt[0], IN.coverAt[1], pk));
    SNU.uThick.value = thick;
    snowMat.emissiveIntensity = SN.stormGlow * pk;
    land.setFrom(1 - pk);
    TU.uSnow.value = pk;
    TU.uSnowGlow.value.set(SN.stormColor).multiplyScalar(SN.stormGlow * pk);
    tiles.visible = !I.done;
    if (crownCols.length) {
      crownCols.forEach((c, i) => crowns.setColorAt(i, tmpC.copy(treeDark).lerp(c, pk)));
      crowns.instanceColor.needsUpdate = true;
    }
    //    판자 틀이 흙에서 올라오며 눈 모자 → 흰 사각 둘레 (★ 2A)
    const fk = sk(ST.frame, raw);
    frame.position.y = frameY0 - (1 - fk) * IN.frameDepth;
    capU.uCap.value = lerp(IN.capFrom, PI.cap[0], fk);
    frame.castShadow = fk > 0.5;             // 묻혀 있어도 그림 (땅이 가림) — 올라오는 순간 셰이더 컴파일 멈칫 방지
    // ④ 헛간 윗면에 눈이 쌓여 흰 윤곽 → 폭설 속 실루엣 (★ 1A)
    barnU.uSnow.value = sk(ST.barn, raw);
  }
  applyIntro();                              // 착지 모습 (k 0 = 11월 끝) — DROP으로 내려오는 동안에도
  function setHint(k, text) {
    if (k === hintKey) return;
    hintKey = k;
    ctx.ui.setHint(text);
  }
  function refreshHint() {
    if (phase === 'storm') setHint('storm', '눈 속 한 곳을 클릭해 보세요.');
    else if (phase === 'melt') {
      const n = Math.min(99, Math.round((coverage / RD.done) * 100));
      setHint(`melt${n}`, `녹은 자리에서 무늬가 번지고 새싹이 올라옵니다. (녹은 눈 ${n} %)`);
    } else if (phase === 'calm') setHint('calm', '눈이 잦아들고 빛이 듭니다. (녹은 눈 100 %)');
    else setHint('done', '눈 속에서 3월의 새싹이 다시 올라왔습니다. (100 %)');
  }
  function start(x, z) {
    phase = 'melt';
    rdOn = true;
    heroT = 0;
    readT = RD.readEvery;
    hero.position.set(x, soilY - HE.sink, z);
    hero.rotation.y = rnd() * Math.PI * 2;
    hero.visible = true;
    applyHero();
    SPU.uHero.value.set(x, 0, z);
    seedU.uAt.value.set(((x - X0) / W) * NX, ((z - Z0) / D) * NZ);
    // 배치 10 (사용자 2026-12-12 "한번에 바꾸지 말고 서서히"): 녹는 구멍을 한 번에 뚫지 않고 seedGrow s 동안 0 → meltR로 넓힘 (V 얼룩은 첫 패스만)
    seedK = 0;
    seedPass(0);
    refreshHint();
  }
  let seedK = -1;
  function seedPass(dt) {
    const first = seedK === 0 && dt === 0;
    seedK = Math.min(1, seedK + dt / RD.seedGrow);
    const e = 1 - (1 - seedK) * (1 - seedK);
    seedU.uSeedR.value = first ? RD.seedR * NX / W : 0;
    seedU.uMeltR.value = RD.meltR * NX / W * Math.max(e, 0.12);
    seedU.uTime.value = clock;
    swapTo(seedMat);
    if (seedK >= 1) seedK = -1;
  }

  const dbs = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  let down = null;
  const C = S.camera;
  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { phase, coverage, heroT, rdOn, calmT }; },
    warm: warmPasses,
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    update(dt, t) {
      const end = ctx.perf.time('m12');
      clock += dt;
      stateU.uTime.value = clock;
      rdU.uTime.value = clock;
      ctx.renderer.getDrawingBufferSize(dbs);
      fall.U.uScale.value = dbs.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
      fall.U.uViewport.value.copy(dbs);
      st.intro.update(dt);
      applyIntro();
      fall.update(dt, t, ctx.camera, calmK, scene.fog, fallAmt);
      sunRays.material.rotation += dt * 0.03;
      if (st.intro.done && phase === 'storm') {     // 눈이 쌓여 감 (변화가 끝난 뒤부터, 클릭하면 멈춤)
        pileT += dt;
        const k = smooth(0, PI.dur, pileT);
        thick = lerp(PI.thick[0], PI.thick[1], k);
        SNU.uThick.value = thick;
        capU.uCap.value = lerp(PI.cap[0], PI.cap[1], k);
      }
      if (seedK >= 0) seedPass(dt);
      if (rdOn) {
        stepAcc = Math.min(stepAcc + RD.steps * dt, RD.maxPerFrame);
        const n = Math.floor(stepAcc);
        if (n > 0) { stepAcc -= n; rdSteps(n); }
      }
      powder.U.uFogCol.value.copy(scene.fog.color); powder.U.uFogNear.value = scene.fog.near; powder.U.uFogFar.value = scene.fog.far;
      pool.U.uFogNear.value = scene.fog.near; pool.U.uFogFar.value = scene.fog.far;
      heroPuff.update(clock, fall.U.uScale.value, scene.fog);
      if (phase !== 'storm') {
        heroT += dt;
        applyHero();
        if (!heroPuffed && heroT >= HE.delay + PW.delay) {        // 큰 새싹 닫힌 눈이 눈을 뚫는 순간 (배치 8)
          heroPuffed = true;
          heroPuff.fire(puffP.set(hero.position.x, soilY + SN.lift, hero.position.z), clock);
        }
        readT -= dt;
        if (phase === 'melt' && readT <= 0) { readT = RD.readEvery; readCoverage(); }
        if (phase === 'melt' && coverage >= RD.done && heroT >= HE.delay + HE.dur * 0.6) { phase = 'calm'; calmT = 0; }
        if (phase === 'calm') {
          calmT += dt;
          calmK = smooth(0, 1, calmT / S.calm.dur);
          if (calmT >= S.calm.dur) {
            phase = 'done';
            calmK = 1;
            // 도장 = 'yof:stamp' → 공용 stampBeat. 이미 도장 있는 재방문이면 이벤트가 안 나가니 장면 보상만 직접
            if (alive && !ctx.ui.stamp()) st.post?.beat();
          }
        } else if (phase === 'done') {
          doneT += dt;
          if (doneT > RD.runAfter) rdOn = false;       // 무늬가 밭을 다 채울 즈음 멈춤 (GPU 패스 0)
        }
        if (calmK !== calmApplied) applyCalm();
      }
      if (entered && st.intro.done) refreshHint();
      end();
    },
    intro: st.intro,
    onEnter() {
      entered = true;
      st.intro.start();                       // 착지 = 11월 끝 → 9 s에 단계로 폭설 (변화 중 클릭 = skip, 안내 = 변화 문구 → 끝나면 눈 속 클릭 안내)
      setHint('intro', IN.hint);
    },
    onExit() {
      alive = false;             // 이탈: 도장·비동기 읽기 무시 — 장면은 hide()에서 dispose, 다시 오면 폭설부터
      down = null;
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') { down = { x: ev.native.clientX, y: ev.native.clientY, t: performance.now() }; return; }
      if (ev.type !== 'up' || !down) return;
      const moved = Math.hypot(ev.native.clientX - down.x, ev.native.clientY - down.y);
      const quick = performance.now() - down.t < 600;
      down = null;
      if (moved > 6 || !quick) return;                 // 드래그(궤도 카메라) 제외
      if (!st.intro.done) { st.intro.skip(); return; } // 11월 → 폭설 변화 중 클릭 (★ 3A): 남은 변화를 빨리 감기만 (배치 10) — 녹음 시작으로 세지 않음
      if (phase !== 'storm') return;                   // 이미 시작함
      ground.constant = -(soilY + SN.lift + thick);
      if (!ev.ray.intersectPlane(ground, hitP) || Math.hypot(hitP.x - PL.cx, hitP.z - PL.cz) > 40) return;
      // 눈 어디를 눌러도 그 점을 작은 밭 안으로 당김 (사용자 2026-12-10 ★ 2A)
      start(Math.min(Math.max(hitP.x, X0 + PL.inset), X1 - PL.inset), Math.min(Math.max(hitP.z, Z0 + PL.inset), Z1 - PL.inset));
    },
    render: (r, camera) => st.post.render(r, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      st.dispose();              // 무대 scene + 위에서 track한 렌더 타깃 3장·패스 재질·사각형·텍스처·씨앗
    },
  };
}

// =====================================================================================
// 부품
// =====================================================================================
/**
 * 3월 새싹(m03_sprout)의 세 모양(기본 = 닫힌 눈 · Shape Key stage1 · stage2)을 정점 속성으로 담은 새 지오메트리 (원본·캐시는 그대로).
 * 자식 메시 자체 배율은 넣고, 닫힌 눈의 밑 = y 0. top = 다 자란(stage2) 높이
 */
function sproutMorphGeometry(THREE, src) {
  const g = src.geometry.clone();
  const P = g.attributes.position, Nm = g.attributes.normal;
  const mp = g.morphAttributes.position || [], mn = g.morphAttributes.normal || [];
  const rel = g.morphTargetsRelative;
  const shape = (base, list, k) => {
    const out = new Float32Array(base.count * 3), M = list[k];
    for (let i = 0; i < base.count; i++) {
      for (let c = 0; c < 3; c++) {
        const b = base.getComponent(i, c);
        out[i * 3 + c] = M ? (rel ? b + M.getComponent(i, c) : M.getComponent(i, c)) : b;
      }
    }
    return out;
  };
  const p1 = shape(P, mp, 0), p2 = shape(P, mp, 1), n1 = shape(Nm, mn, 0), n2 = shape(Nm, mn, 1);
  g.morphAttributes = {};
  src.updateMatrix();
  const s = new THREE.Vector3();
  src.matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
  let minY = Infinity, top = -Infinity;
  for (let i = 0; i < P.count; i++) {
    P.setXYZ(i, P.getX(i) * s.x, P.getY(i) * s.y, P.getZ(i) * s.z);
    minY = Math.min(minY, P.getY(i));
  }
  for (const arr of [p1, p2]) for (let i = 0; i < P.count; i++) { arr[i * 3] *= s.x; arr[i * 3 + 1] *= s.y; arr[i * 3 + 2] *= s.z; }
  for (let i = 0; i < P.count; i++) {
    P.setY(i, P.getY(i) - minY);
    p1[i * 3 + 1] -= minY;
    p2[i * 3 + 1] -= minY;
    top = Math.max(top, p2[i * 3 + 1]);
  }
  P.needsUpdate = true;
  g.setAttribute('aP1', new THREE.BufferAttribute(p1, 3));
  g.setAttribute('aP2', new THREE.BufferAttribute(p2, 3));
  g.setAttribute('aN1', new THREE.BufferAttribute(n1, 3));
  g.setAttribute('aN2', new THREE.BufferAttribute(n2, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { geo: g, top };
}

/**
 * 작은 헛간 재질 덧붙임 (피드백 3라운드 ★ 1A): 밝기 × uDark(착지·폭설 = 어두운 실루엣 → 잦아들 때 1) · 안개색 uHaze만큼(착지 = 밤 어둠에 반쯤 묻힘) + 윗면(월드 법선 y)부터 uSnow만큼
 * 눈이 쌓여 흰 윤곽 (월드 좌표 값 노이즈로 가장자리 들쭉날쭉 — roof = 지붕 재질은 앞을 향한 처마 띠까지 덮어 박공 윤곽이 하얗게). 앞 onBeforeCompile이 있으면 이어 붙임
 */
function patchBarnSnow(mat, U, roof = false) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  const own = { uRoof: { value: roof ? 1 : 0 } };
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = 'varying vec3 vBsW;\nvarying float vBsUp;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvBsUp = normalize(mat3(modelMatrix) * objectNormal).y;')
      .replace('#include <project_vertex>', 'vBsW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
    sh.fragmentShader = /* glsl */`
      uniform float uDark, uHaze, uHazeShade, uSnow, uSnowNoise, uRoof; uniform vec3 uSnowCol;
      varying vec3 vBsW; varying float vBsUp;
      float m12bh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float m12bn(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(m12bh(i), m12bh(i + vec3(1, 0, 0)), f.x), mix(m12bh(i + vec3(0, 1, 0)), m12bh(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(m12bh(i + vec3(0, 0, 1)), m12bh(i + vec3(1, 0, 1)), f.x), mix(m12bh(i + vec3(0, 1, 1)), m12bh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
    ` + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      diffuseColor.rgb *= uDark;
      float m12bv = 0.65 * m12bn(vBsW * uSnowNoise) + 0.35 * m12bn(vBsW * uSnowNoise * 3.1 + 5.0);
      float m12bt = mix(1.15, mix(0.38, -0.3, uRoof), uSnow);                 // 눈이 덮는 기울기 문턱: 평평한 윗면 → 지붕 비탈 (지붕은 처마 앞 띠까지)
      diffuseColor.rgb = mix(diffuseColor.rgb, uSnowCol, step(0.001, uSnow) * smoothstep(m12bt - 0.1, m12bt + 0.1, vBsUp + 0.35 * (m12bv - 0.5)));`)
      .replace('#include <fog_fragment>', /* glsl */`
      #include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * uHazeShade, uHaze);   // 착지(11월 밤): 검은 판이 아니라 밤 어둠색 실루엣
      #endif`);
  };
  mat.customProgramCacheKey = () => prevKey() + '|m12-barn-snow';
}

/**
 * 재질별로 합친 새 Group (배치 7 b3 — draw 줄이기): root 아래 보이는 메시를 root 좌표로 굳혀 같은 재질(또는 keyOf(o)가 준 열쇠)끼리
 * mergeGeometries. 재질 = 그 무리 첫 메시 재질 (이미 복제·고리 달린 것). 그림자 설정도 첫 메시 것. 원본 지오메트리는 건드리지 않음 (glb 캐시 공유 가능)
 * 속성이 다르면 공통 속성만 남기고, 색인 유무가 섞이면 모두 색인 없이
 */
function mergeByMaterial(THREE, root, keyOf = () => null) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const shown = (o) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return root.visible; };
  const groups = new Map();
  const out = new THREE.Group();
  root.traverse((o) => {
    if (!o.isMesh || !shown(o)) return;
    if (Array.isArray(o.material)) {                    // 여러 재질 메시는 그대로 (glb는 프리미티브마다 메시라 보통 없음)
      const c = o.clone();
      c.matrix.multiplyMatrices(inv, o.matrixWorld).decompose(c.position, c.quaternion, c.scale);
      out.add(c);
      return;
    }
    const key = keyOf(o) ?? o.material.name ?? o.material.uuid;
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    groups.get(key).geos.push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  for (const [key, g] of groups) {
    let geos = g.geos;
    const names = Object.keys(geos[0].attributes).filter((n) => geos.every((x) => x.attributes[n] && x.attributes[n].itemSize === geos[0].attributes[n].itemSize));
    for (const x of geos) for (const n of Object.keys(x.attributes)) if (!names.includes(n)) x.deleteAttribute(n);
    for (const x of geos) x.morphAttributes = {};
    if (geos.some((x) => x.index) && geos.some((x) => !x.index)) geos = geos.map((x) => (x.index ? x.toNonIndexed() : x));
    const merged = geos.length > 1 ? mergeGeometries(geos) : geos[0];
    if (!merged) throw new Error(`m12 barn merge failed: ${key}`);
    if (merged !== geos[0]) geos.forEach((x) => x.dispose());
    const m = new THREE.Mesh(merged, g.mat);
    m.name = `m12_barn_${key}`;
    m.userData.mergeKey = key;
    m.castShadow = g.cast;
    m.receiveShadow = g.recv;
    out.add(m);
  }
  return out;
}

/** 밭 둘레 판자 + 모서리 말뚝 + 그 위 눈 모자 — 메시 1개 (정점색). 눈 모자는 밑(aBot)에서 위로 uCap배 두꺼워짐 (쌓임) */
function boardFrame(THREE, PL, X0, X1, Z0, Z1, land) {
  const B = PL.board;
  const parts = [];
  const cBoard = new THREE.Color(B.color), cSnow = new THREE.Color(B.snow);
  const add = (w, h, d, x, y, z, col, ry, cap) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.deleteAttribute('uv');
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    // 면마다 밝기 = 고정 해시 (배치 7 b3: Math.random → 늘 같은 판자 — 정점 6개 = 면 하나, 판자 번호 + 면 번호로)
    const pid = parts.length;
    for (let i = 0; i < c.length; i += 3) {
      const hx = Math.sin((pid * 7 + Math.floor(i / 18)) * 12.9898 + 4.1414) * 43758.5453;
      const s = 0.9 + 0.2 * (hx - Math.floor(hx));
      c[i] = col.r * s; c[i + 1] = col.g * s; c[i + 2] = col.b * s;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aBot', new THREE.BufferAttribute(new Float32Array(n).fill(cap ? y - h / 2 : 0), 1));
    g.setAttribute('aCap', new THREE.BufferAttribute(new Float32Array(n).fill(cap ? 1 : 0), 1));
    parts.push(g);
  };
  const y0 = Math.min(land.heightAt(X0, Z0), land.heightAt(X1, Z1), land.heightAt(X0, Z1), land.heightAt(X1, Z0)) - 0.06;
  const W = X1 - X0, D = Z1 - Z0, t = B.t, h = B.h + PL.raise;
  for (const [len, x, z, ry] of [[W + 2 * t, (X0 + X1) / 2, Z0 - t / 2, 0], [W + 2 * t, (X0 + X1) / 2, Z1 + t / 2, 0],
    [D, X0 - t / 2, (Z0 + Z1) / 2, Math.PI / 2], [D, X1 + t / 2, (Z0 + Z1) / 2, Math.PI / 2]]) {
    add(len, h, t, x, y0 + h / 2, z, cBoard, ry, false);
    add(len * 0.97, B.snowT, t + 0.05, x, y0 + h + B.snowT / 2 - 0.01, z, cSnow, ry, true);
  }
  for (const [x, z] of [[X0 - t / 2, Z0 - t / 2], [X1 + t / 2, Z0 - t / 2], [X0 - t / 2, Z1 + t / 2], [X1 + t / 2, Z1 + t / 2]]) {
    add(B.post, B.postH + PL.raise, B.post, x, y0 + (B.postH + PL.raise) / 2, z, cBoard, 0, false);
    add(B.post + 0.06, B.snowT * 1.6, B.post + 0.06, x, y0 + B.postH + PL.raise + B.snowT * 0.7, z, cSnow, 0, true);
  }
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const u = { uCap: { value: 1 } };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float aBot; attribute float aCap; uniform float uCap;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      if (aCap > 0.5) transformed.y = aBot + (transformed.y - aBot) * uCap;`);
  };
  mat.customProgramCacheKey = () => 'm12-frame';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'm12_board_frame';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * 폭설 눈발 (Points 하나): 점마다 상자 안 자리 + (빠르기 배율·크기·흔들림 위상·순번) — 누적 이동 uFall × 빠르기 배율을 더한 뒤
 * 카메라 앞 상자(uCenter, uBox)로 감싸 돎(mod). 점 하나 = 화면에서 움직이는 방향으로 늘어난 줄기(노출 uBlur초). 안개만큼 흐려지고
 * 카메라 바로 앞은 숨김. 잦아들면 순번 uKeep 위만 남고 느려짐
 */
function createSnowfall(THREE, SF, rnd) {
  const n = SF.count;
  const pos = new Float32Array(n * 3), r4 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rnd(); pos[i * 3 + 1] = rnd(); pos[i * 3 + 2] = rnd();
    r4[i * 4] = 0.75 + 0.5 * rnd(); r4[i * 4 + 1] = rnd(); r4[i * 4 + 2] = rnd(); r4[i * 4 + 3] = (i + 0.5) / n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(r4, 4));
  const U = {
    uBox: { value: new THREE.Vector3(...SF.box) }, uCenter: { value: new THREE.Vector3() }, uFall: { value: new THREE.Vector3() },
    uTime: { value: 0 }, uKeep: { value: 1 }, uSize: { value: new THREE.Vector2(...SF.size) }, uScale: { value: 1 },
    uNear: { value: SF.near }, uFogNear: { value: 2 }, uFogFar: { value: 30 },
    uVel: { value: new THREE.Vector3() }, uViewport: { value: new THREE.Vector2(1, 1) }, uBlur: { value: SF.blur },
    uSwirl: { value: SF.swirl }, uSwirlT: { value: 0 }, uSwirlK: { value: 1 },
    uColor: { value: new THREE.Color(SF.color) }, uOpacity: { value: SF.opacity },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute vec4 aR;
      uniform vec3 uBox, uCenter, uFall, uVel; uniform vec2 uSize, uViewport;
      uniform float uTime, uKeep, uScale, uNear, uFogNear, uFogFar, uBlur, uSwirl, uSwirlT, uSwirlK;
      varying float vA; varying vec2 vDir; varying float vL; varying float vR;
      void main() {
        float ang = aR.z * 6.2831;
        vec3 own = vec3(cos(ang), 0.35 * sin(ang * 1.7), sin(ang)) * uSwirl;   // 눈송이마다 조금씩 다른 흩날림 (비처럼 나란한 줄이 되지 않게)
        vec3 w = position * uBox + uFall * aR.x + own * uSwirlT;
        w.x += sin(uTime * 1.7 + aR.z * 6.2831) * 0.22;           // 눈송이 나풀거림
        w.z += cos(uTime * 1.3 + aR.z * 4.0) * 0.18;
        vec3 wp = uCenter + mod(w - uCenter, uBox) - 0.5 * uBox;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        float depth = -mv.z;
        vA = step(aR.w, uKeep) * (1.0 - smoothstep(uFogNear, uFogFar, depth)) * smoothstep(uNear, uNear + 1.2, depth);
        gl_Position = projectionMatrix * mv;
        // 빠르게 떨어지는 눈 = 화면에서 움직이는 방향으로 늘어난 줄기 (짧은 노출 시간 uBlur 동안 지나간 거리)
        vec4 c1 = projectionMatrix * viewMatrix * vec4(wp - (uVel * aR.x + own * uSwirlK) * uBlur, 1.0);
        vec2 dpx = c1.w > 0.01 && gl_Position.w > 0.01 ? (gl_Position.xy / gl_Position.w - c1.xy / c1.w) * 0.5 * uViewport : vec2(0.0);
        float L = length(dpx);
        float sz = mix(uSize.x, uSize.y, aR.y * aR.y) * uScale / max(depth, 0.1);
        float ps = max(sz + L, 1.0);
        float k = min(1.0, 44.0 / ps);
        vDir = L > 0.001 ? dpx / L : vec2(0.0, 1.0);
        vL = L / ps;
        vR = 0.5 * sz / ps;
        vA *= mix(1.0, 0.55, clamp(vL, 0.0, 1.0));
        gl_PointSize = vA > 0.01 ? ps * k : 0.0;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vA; varying vec2 vDir; varying float vL; varying float vR;
      void main() {
        vec2 q = gl_PointCoord - 0.5; q.y = -q.y;
        float t = clamp(dot(q, vDir), -0.5 * vL, 0.5 * vL);
        float d = length(q - vDir * t);
        float a = 1.0 - smoothstep(vR * 0.35, vR, d);
        if (a <= 0.0) discard;
        gl_FragColor = vec4(uColor, a * vA * uOpacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'm12_snowfall';
  points.frustumCulled = false;
  points.renderOrder = 4;
  const dir = new THREE.Vector3();
  return {
    points, U,
    /** amount = 착지 변화 중 눈발 0 → 1 (눈송이 수 · 처음엔 느리게) */
    update(dt, t, camera, calm, fog, amount = 1) {
      const gust = 1 + SF.gust * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1.3);
      const sp = lerp(1, SF.calmSpeed, calm) * lerp(SF.startSpeed, 1, amount);
      U.uVel.value.set(SF.wind[0] * gust * sp, -SF.fall * sp, SF.wind[1] * gust * sp);
      U.uFall.value.addScaledVector(U.uVel.value, dt);
      U.uSwirlT.value += sp * dt;
      U.uSwirlK.value = sp;
      U.uTime.value = t;
      U.uKeep.value = lerp(1, SF.calmKeep, calm) * amount;
      camera.getWorldDirection(dir);
      U.uCenter.value.copy(camera.position).addScaledVector(dir, SF.ahead);
      U.uFogNear.value = fog.near;
      U.uFogFar.value = Math.max(fog.far, 30);
    },
  };
}

// =====================================================================================
// 셰이더 (내장 재질 + onBeforeCompile — 조명·안개·그림자 받기는 Three 그대로)
// =====================================================================================
const STATE_GLSL = /* glsl */`
  uniform sampler2D uState; uniform vec2 uRes; uniform vec4 uBox; uniform float uTime;
  vec2 m12uv(vec2 xz) { return vec2((xz.x - uBox.x) * uBox.z, (xz.y - uBox.y) * uBox.w); }
  vec4 m12at(vec2 uv) { return texelFetch(uState, clamp(ivec2(uv * uRes), ivec2(0), ivec2(uRes) - 1), 0); }
  float m12melt(vec2 uv) {                     // 누적 녹음 M — 손 쌍선형 (부동소수 텍스처는 선형 필터가 없을 수 있음)
    vec2 q = uv * uRes - 0.5; vec2 f = fract(q); ivec2 i = ivec2(floor(q)); ivec2 mx = ivec2(uRes) - 1;
    float a = texelFetch(uState, clamp(i, ivec2(0), mx), 0).z;
    float b = texelFetch(uState, clamp(i + ivec2(1, 0), ivec2(0), mx), 0).z;
    float c = texelFetch(uState, clamp(i + ivec2(0, 1), ivec2(0), mx), 0).z;
    float d = texelFetch(uState, clamp(i + ivec2(1, 1), ivec2(0), mx), 0).z;
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }`;

/** 눈 덮개: 두께 uThick(쌓임) = M으로 줄어듦(경계가 비탈), M ≥ 경계면 버림(흙), 경계 바로 앞 = 젖은 물기, 반응 앞(V) = 물듦 */
function snowMaterial(THREE, SN, PI, stateU, RD) {
  const mat = new THREE.MeshStandardMaterial({ color: SN.color, roughness: SN.roughness, metalness: 0, emissive: SN.stormColor, emissiveIntensity: SN.stormGlow });
  const u = {
    uThick: { value: PI.thick[0] }, uTh: { value: RD.melted }, uRim: { value: SN.rim },
    uWet: { value: new THREE.Color(SN.wet) }, uWetRough: { value: SN.wetRough },
    uFront: { value: new THREE.Color(SN.front[0]) }, uFrontAmt: { value: SN.frontAmt },
    uDrift: { value: SN.drift },
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, stateU, u);
    sh.vertexShader = STATE_GLSL + /* glsl */`
      uniform float uThick, uTh, uDrift;
      varying vec2 vRdUv;
      float m12h(vec2 uv) {                    // 눈 두께 (질척하면 얇아짐) + 바람에 쌓인 잔물결
        vec2 q = vec2(uv.x / uBox.z, uv.y / uBox.w);
        float drift = uDrift * (sin(q.x * 2.3 + q.y * 1.1) * sin(q.y * 3.1 - q.x * 0.7) + 0.5 * sin(q.x * 5.3 - q.y * 4.1));
        return (uThick + drift) * (1.0 - smoothstep(uTh * 0.3, uTh, m12melt(uv)));
      }
    ` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vRdUv = m12uv(position.xz);
        vec2 m12e = 1.5 / uRes;
        float m12h0 = m12h(vRdUv);
        float m12dx = (m12h(vRdUv + vec2(m12e.x, 0.0)) - m12h(vRdUv - vec2(m12e.x, 0.0))) / (2.0 * m12e.x / uBox.z);
        float m12dz = (m12h(vRdUv + vec2(0.0, m12e.y)) - m12h(vRdUv - vec2(0.0, m12e.y))) / (2.0 * m12e.y / uBox.w);
        vec3 objectNormal = normalize(vec3(-m12dx, 1.0, -m12dz));`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = vec3(position);
        transformed.y += m12h0;`);
    sh.fragmentShader = STATE_GLSL + /* glsl */`
      uniform float uTh, uRim, uWetRough, uFrontAmt;
      uniform vec3 uWet, uFront;
      varying vec2 vRdUv;
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        float m12m = m12melt(vRdUv);
        if (m12m >= uTh) discard;
        float m12rim = smoothstep(uTh - uRim, uTh, m12m);
        float m12v = m12at(vRdUv).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, uFront, clamp(m12v * 2.4, 0.0, 1.0) * uFrontAmt * (1.0 - m12rim));
        diffuseColor.rgb = mix(diffuseColor.rgb, uWet, m12rim * 0.85);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, uWetRough, m12rim);`);
  };
  mat.customProgramCacheKey = () => 'm12-snow';
  return mat;
}

/**
 * 작은 새싹: 그 칸이 녹은 시각 T부터 grow초 동안 3월과 같은 자람(닫힌 눈이 흙을 밀고 올라옴 → 떡잎 펼침 → 떡잎 둘 + 본잎 눈) —
 * 세 모양을 정점 속성으로 섞음(GPU, CPU 0). 갓 돋은 끝은 금빛, 큰 새싹 둘레(uHero, clear)는 비움
 */
function sproutMaterial(THREE, src, SP, CV, HE, stateU, top) {
  const mat = src.clone();
  if (mat.emissive) { mat.emissive.copy(mat.color); mat.emissiveIntensity = SP.emissive; }
  const u = {
    uGrow: { value: SP.grow }, uSink: { value: SP.sink }, uTipCol: { value: new THREE.Color(SP.tip) }, uTipGlow: { value: SP.tipGlow }, uTop: { value: top },
    uCurve: { value: new THREE.Vector4(CV.open[0], CV.open[1], CV.grow[0], CV.grow[1]) },
    uHero: { value: new THREE.Vector3(1e4, 0, 1e4) }, uHeroClear: { value: HE.clear },
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, stateU, u);
    sh.vertexShader = STATE_GLSL + /* glsl */`
      attribute vec3 aP1; attribute vec3 aP2; attribute vec3 aN1; attribute vec3 aN2;
      uniform float uGrow, uSink, uTop, uHeroClear; uniform vec4 uCurve; uniform vec3 uHero;
      varying float vTipGlow;
      float m12io(float k) { return k < 0.5 ? 2.0 * k * k : 1.0 - pow(-2.0 * k + 2.0, 2.0) / 2.0; }
    ` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vec3 m12ip = vec3(instanceMatrix[3]);
        float m12tb = m12at(m12uv(m12ip.xz)).w;
        float m12p = m12tb < 0.0 ? 0.0 : clamp((uTime - m12tb) / uGrow, 0.0, 1.0) * uCurve.w;   // 3월 진행 0..grow[1]
        float m12s0 = 1.0 - pow(1.0 - clamp(m12p / uCurve.x, 0.0, 1.0), 3.0);
        float m12w1, m12w2;
        if (m12p <= uCurve.z) { m12w1 = m12io(clamp((m12p - uCurve.x) / (uCurve.y - uCurve.x), 0.0, 1.0)); m12w2 = 0.0; }
        else { float m12k = m12io(clamp((m12p - uCurve.z) / (uCurve.w - uCurve.z), 0.0, 1.0)); m12w1 = 1.0 - m12k; m12w2 = m12k; }
        float m12w0 = 1.0 - m12w1 - m12w2;
        float m12on = (m12tb < 0.0 || distance(m12ip.xz, uHero.xz) < uHeroClear) ? 0.0 : 1.0;
        vec3 objectNormal = normalize(normal * m12w0 + aN1 * m12w1 + aN2 * m12w2);`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed = (position * m12w0 + aP1 * m12w1 + aP2 * m12w2) * max((0.3 + 0.7 * m12s0) * m12on, 0.0001);
        transformed.y -= uSink * (1.0 - m12s0);
        transformed.x += sin(uTime * 1.1 + m12ip.x * 3.0 + m12ip.z * 2.0) * 0.05 * transformed.y;   // 바람
        float m12hy = clamp(transformed.y / uTop, 0.0, 1.0);
        vTipGlow = m12tb < 0.0 ? 0.0 : m12hy * m12hy * exp(-max(uTime - m12tb, 0.0) * 1.0);`);
    sh.fragmentShader = /* glsl */`
      uniform vec3 uTipCol; uniform float uTipGlow;
      varying float vTipGlow;
    ` + sh.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += uTipCol * vTipGlow * uTipGlow;`);
  };
  mat.customProgramCacheKey = () => 'm12-sprout';
  return mat;
}

// =====================================================================================
// 배치 8
// =====================================================================================
/**
 * 확인 과제: 11월 칸(20×15)이 헛간 발자국 밑까지 깔림 → 헛간 벽 안 타일 정점은 숨기고(결정 시각 ∞ → 11월 재질이 버림),
 * 벽 밖 pad..pad+fade m 동안 능선·흙덩이를 0 → 1로 (헛간 둘레 다진 흙). m11.js는 그대로 — 12월이 받은 메시의 정점 속성만 고침
 */
function apronTiles(THREE, tiles, barn, AP, scale) {
  barn.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(barn.matrixWorld).invert();
  const g = tiles.geometry;
  const P = g.getAttribute('position'), R = g.getAttribute('aRidge'), Cl = g.getAttribute('aClod'), Ce = g.getAttribute('aCell');
  const v = new THREE.Vector3();
  let hidden = 0, eased = 0;
  for (let i = 0; i < P.count; i++) {
    v.set(P.getX(i), 0, P.getZ(i)).applyMatrix4(inv);
    const sd = rectSd(v.x, v.z, AP.wall[0], AP.wall[1]) * scale;      // 벽까지 거리 (m, 안 = 음수)
    if (sd < 0) { Ce.array[i * 2] = 1e9; hidden++; continue; }
    const k = smooth(AP.pad, AP.pad + AP.fade, sd);
    if (k >= 1) continue;
    R.array[i] *= k;
    Cl.array[i] *= lerp(AP.clod, 1, k);
    eased++;
  }
  for (const a of [R, Cl, Ce]) { a.clearUpdateRanges?.(); a.needsUpdate = true; }
  return { hidden, eased };
}

/** 사각형(반폭 hx·hz, 가운데 0)까지 부호 거리 — 안 = 음수 */
function rectSd(x, z, hx, hz) {
  const qx = Math.abs(x) - hx, qz = Math.abs(z) - hz;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

/**
 * 작은 새싹이 솟을 때 눈 가루 (Points 하나, 새싹마다 per알) — 그 칸이 녹은 시각 T(상태 텍스처 w)부터 delay 뒤 튐.
 * 위치 = 새싹 자리(정점 속성), 시각 = GPU → CPU 0. 큰 새싹 둘레(uHero, clear)는 새싹처럼 비움
 */
function snowPowder(THREE, spr, soilY, PW, stateU, SPU, scaleU) {
  const n = spr.length * PW.per;
  const pos = new Float32Array(n * 3), aR = new Float32Array(n * 4);
  const r = mulberry32(1231);
  spr.forEach((s, i) => {
    for (let k = 0; k < PW.per; k++) {
      const j = i * PW.per + k;
      pos.set([s.x, soilY, s.z], j * 3);
      aR.set([(k + r() * 0.8) / PW.per, r(), r(), r()], j * 4);    // 둘레 각 (고르게 + 흔들림) · 빠르기 · 크기 · 늦음
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
  const U = {
    ...stateU, uHero: SPU.uHero, uHeroClear: SPU.uHeroClear, uScale: scaleU,
    uLight: { value: PW.light[0] }, uColor: { value: new THREE.Color(PW.color) },
    uFogCol: { value: new THREE.Color() }, uFogNear: { value: 10 }, uFogFar: { value: 100 },
  };
  const f = (x) => Number(x).toFixed(4);
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: STATE_GLSL + /* glsl */`
      attribute vec4 aR;
      uniform vec3 uHero; uniform float uHeroClear, uScale, uFogNear, uFogFar;
      varying float vA; varying float vFog; varying float vC;
      void main() {
        float tb = m12at(m12uv(position.xz)).w;
        float t = uTime - tb - ${f(PW.delay)} - aR.w * 0.25;
        float on = (tb < 0.0 || distance(position.xz, uHero.xz) < uHeroClear) ? 0.0 : 1.0;
        float tc = max(t, 0.0);
        float ang = aR.x * 6.2832;
        float sp = mix(${f(PW.speed[0])}, ${f(PW.speed[1])}, aR.y);
        float vu = mix(${f(PW.up[0])}, ${f(PW.up[1])}, fract(aR.y * 5.17 + aR.z));
        float e = (1.0 - exp(-${f(PW.drag)} * tc)) / ${f(PW.drag)};     // 공기 저항: 지나간 거리 = v0 · e
        float g = ${f(PW.grav / PW.drag)};
        float y = max((vu + g) * e - g * tc, 0.0);
        vec3 p = position + vec3(cos(ang) * sp * e, y + 0.02, sin(ang) * sp * e);
        vA = on * step(0.0, t) * (1.0 - smoothstep(${f(PW.life * 0.45)}, ${f(PW.life)}, t));
        vC = aR.z;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float depth = -mv.z;
        vFog = smoothstep(uFogNear, uFogFar, depth);
        float sz = mix(${f(PW.size[0])}, ${f(PW.size[1])}, aR.z);
        gl_PointSize = vA > 0.003 ? clamp(sz * uScale / max(depth, 0.3), 0.0, 32.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uFogCol; uniform float uLight;
      varying float vA; varying float vFog; varying float vC;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        vec3 c = mix(uColor * uLight, uFogCol, vFog * ${f(PW.fogK)});
        gl_FragColor = vec4(c, vA * ${f(PW.opacity)} * (1.0 - smoothstep(0.4, 1.0, d)));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'm12_sprout_powder';
  points.frustumCulled = false;
  points.renderOrder = 3;
  return { points, U };
}

/**
 * 창 불빛 웅덩이 (데칼 1장): 헛간 옆벽 밖 땅 위 격자 메시 — 창 셋 아래로 퍼지는 빛 자국 + 벽 가 은은한 빛, 가산.
 * 세기 uAmt = 창 불빛과 같은 곡선 (applyCalm). 항상 보임(uAmt 0 = 0 기여) → 착지 때 컴파일
 */
function lightPool(THREE, barn, BA, land) {
  const PO = BA.pool, AP = BA.apron;
  barn.updateMatrixWorld(true);
  const o = barn.localToWorld(new THREE.Vector3(PO.side * AP.wall[0], 0, 0));
  const c = barn.localToWorld(new THREE.Vector3(0, 0, 0));
  const nrm = o.clone().sub(c).setY(0).normalize();                         // 벽에서 밖으로
  const along = barn.localToWorld(new THREE.Vector3(0, 0, 1)).sub(c).setY(0).normalize();   // glb +z 쪽
  const [sa, so] = PO.seg;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= so; j++) {
    for (let i = 0; i <= sa; i++) {
      const a = (i / sa - 0.5) * PO.len, b = (j / so) * PO.out;
      const x = o.x + along.x * a + nrm.x * b, z = o.z + along.z * a + nrm.z * b;
      pos.push(x, land.heightAt(x, z) + PO.lift, z);
      uv.push(a, b);
    }
  }
  for (let j = 0; j < so; j++) {
    for (let i = 0; i < sa; i++) {
      const p = j * (sa + 1) + i;
      idx.push(p, p + sa + 1, p + 1, p + 1, p + sa + 1, p + sa + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aAO', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const W = PO.win.length;
  const U = {
    uAmt: { value: 0 }, uColor: { value: new THREE.Color(PO.color) },
    uWin: { value: PO.win.map((z) => z * BA.scale) },
    uFogNear: { value: 10 }, uFogFar: { value: 100 },
  };
  const f = (x) => Number(x).toFixed(4);
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      attribute vec2 aAO;
      varying vec2 vAO; varying float vDepth;
      void main() {
        vAO = aAO;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAmt, uWin[${W}], uFogNear, uFogFar; uniform vec3 uColor;
      varying vec2 vAO; varying float vDepth;
      void main() {
        float u = vAO.y / ${f(PO.out)};                                  // 벽 0 → 끝 1
        float hw = ${f(PO.winHalf)} * (1.0 + ${f(PO.spread)} * u);       // 멀어질수록 넓게 퍼지는 창 빛
        float pr = smoothstep(0.0, ${f(PO.peak[0])}, u) * (1.0 - smoothstep(${f(PO.peak[1])}, 1.0, u));
        float I = 0.0;
        for (int i = 0; i < ${W}; i++) {
          float d = abs(vAO.x - uWin[i]);
          I += (1.0 - smoothstep(hw * 0.55, hw * 1.35, d)) * pr / (1.0 + 0.6 * ${f(PO.spread)} * u);
        }
        I += ${f(PO.wall)} * exp(-vAO.y / 0.35) * (1.0 - smoothstep(${f(PO.len * 0.3)}, ${f(PO.len * 0.5)}, abs(vAO.x)));
        I *= 1.0 - smoothstep(${f(PO.len * 0.42)}, ${f(PO.len * 0.5)}, abs(vAO.x));
        float fog = 1.0 - ${f(PO.fogK)} * smoothstep(uFogNear, uFogFar, vDepth);
        float a = I * uAmt * fog;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor * a, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'm12_window_pool';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 1;
  return { mesh, U };
}

function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 해 빛살: 가운데서 뻗는 가는 빛살 12개 (works/m12.js raysTexture) */
function raysTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let k = 0; k < 12; k++) {
    g.rotate((Math.PI * 2) / 12);
    const len = k % 2 ? 100 : 124;
    const grad = g.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -5);
    g.lineTo(len, 0);
    g.lineTo(0, 5);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 구름 띠 (MAY — 12월 착지 ① 달을 덮음): 가로로 긴 뭉게 덩어리 여러 개, 가운데 짙고 가장자리 부드럽게 (흰색 — 색은 재질 color) */
function cloudTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 224;
  const g = c.getContext('2d');
  const r = mulberry32(1231);
  for (let k = 0; k < 26; k++) {
    const x = 70 + r() * 372, y = 112 + (r() - 0.5) * 70 * Math.sin(((x - 70) / 372) * Math.PI);
    const rad = 46 + r() * 56;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.85)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
