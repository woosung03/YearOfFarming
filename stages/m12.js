// 12월 여명 — 겨울 새벽 무대 (배치 6 2단계 wt-c). SoT = design-works/m12.md §C안 무대 · §배치 6 구현
// 그 달 땅(눈 언덕·눈 덮임·눈 쌓인 침엽수) 가운데 눈 덮인 작은 새 밭(판자 틀) + 뒤에 작은 새 헛간(허브 헛간 glb를 작게 —
// 사용자 2026-12-10 ★) + −Z 지평선의 해. 주인공 = 작은 새 헛간과 작은 밭, 알고리즘 = Reaction-Diffusion(#11, Gray-Scott) 하나:
// 밭 = GPU 핑퐁 렌더 타깃 두 장(U·V·누적 녹음 M·녹은 시각 T) — 밭 가장자리 몇 곳에서 시작한 반응이 무늬로 번지며 눈을 녹인다.
// 마우스를 올릴수록 해가 뜸(하늘 남색 → 분홍 → 금빛) = 초당 반응 단계 수(실질 진행 속도)와 공급률 F ↑.
// 눈 덮개는 M을 읽어 낮아지고 뚫리며(경계 = 젖은 물기, 반응 앞 V = 새벽빛), 녹은 칸의 새싹(3월 새싹 모델)이 T부터 돋는다.
// 녹은 비율(작은 축소 타깃을 비동기로 읽음) ≥ done → 남은 눈이 걷히고 새싹 끝 빛 점이 모여 3월 씨앗(m03_seed) 모양으로
// 밭 가운데 심김(보조 Shape Morphing = 효과) → 도장. CPU = 유니폼·해·하늘 몇 줄 + 렌더 패스 제출 (ctx.perf 'rd'·'m12').
// 재사용 원천 = works/m12.js (Gray-Scott 식·씨앗 표면 점·빛 점 모임 셰이더 — 옮겨 씀, 원본은 그대로). 3월 씨앗 = stages/_tree.js loadSeed.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m12.js (ctx.config.stages[12])
import { buildStage } from './_stage.js';
import { loadSeed } from './_tree.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const month = 12;
export const assets = ['models/barn.glb', 'models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (arr, k) => (k < 0.5 ? lerp(arr[0], arr[1], k * 2) : lerp(arr[1], arr[2], k * 2 - 1));

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const PL = S.plot, RD = S.rd, SN = S.snow, SP = S.sprouts, GA = S.gather, SU = S.sun, BA = S.barn;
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
  const st = buildStage(ctx, {
    sky: { top: S.sky.night[0], mid: S.sky.night[1], horizon: S.sky.night[2] },
    fog: S.fog,
    mood: { pastel: { amount: S.sky.pastel } },
    light: S.light,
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
  const soilY = PL.raise;
  scene.traverse((o) => { if (o.name.startsWith('stage_tufts_')) o.visible = false; });   // 눈이 풀 무더기를 덮음
  st.lights.hemi.groundColor.set(S.sun.hemiGround);

  // ---------- 하늘·빛 손잡이 (해 진행 p → 하늘 3색·안개·키 빛) ----------
  const dome = scene.getObjectByName('stage_sky');
  const DU = dome.material.uniforms;
  const PA = ctx.config.stage.mood.pastel;
  const toC = (arr) => arr.map((h) => new THREE.Color(h));
  const skyStops = [S.sky.night, S.sky.dawn, S.sky.day].map(toC);   // [단계][top, mid, hor]
  const pastelC = [PA.top, PA.mid, PA.horizon].map((h) => new THREE.Color(h));
  const keyC = toC(SU.keyColor);
  const hemiC = toC(SU.hemiColor);
  const frontC = toC(S.snow.front);
  const { key, hemi, rim } = st.lights;
  const tmpC = new THREE.Color();
  const stop3 = (k, slot, out) => (k < 0.5
    ? out.copy(skyStops[0][slot]).lerp(skyStops[1][slot], k * 2)
    : out.copy(skyStops[1][slot]).lerp(skyStops[2][slot], k * 2 - 1)).lerp(pastelC[slot], S.sky.pastel);
  const keyDist = key.position.length();

  // ---------- 해: 원반 + 빛무리 + 빛살 (−Z 지평선, 화면 안) ----------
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

  let p = 0, pTarget = 0, pApplied = -1;
  function applySun() {
    const k = p;
    stop3(k, 0, DU.uTop.value);
    stop3(k, 1, DU.uMid.value);
    stop3(k, 2, DU.uHor.value);
    DU.uBelow.value.copy(DU.uHor.value);
    scene.fog.color.copy(DU.uHor.value);
    scene.background.copy(DU.uHor.value);
    const el = THREE.MathUtils.degToRad(lerp(SU.elev[0], SU.elev[1], k));
    sun.position.set(Math.sin(SU.az) * Math.cos(el), Math.sin(el), -Math.cos(SU.az) * Math.cos(el)).multiplyScalar(SU.dist);
    sunHalo.material.opacity = 0.25 + 0.55 * k;
    sunRays.material.opacity = smooth(0.25, 0.85, k) * 0.7;
    sunDisc.material.opacity = smooth(0.05, 0.35, k);
    const le = THREE.MathUtils.degToRad(lerp(SU.lightElev[0], SU.lightElev[1], k));
    key.position.set(Math.sin(SU.az) * Math.cos(le), Math.sin(le), -Math.cos(SU.az) * Math.cos(le)).multiplyScalar(keyDist);
    key.color.copy(k < 0.5 ? tmpC.copy(keyC[0]).lerp(keyC[1], k * 2) : tmpC.copy(keyC[1]).lerp(keyC[2], k * 2 - 1));
    key.intensity = lerp3(SU.key, k);
    hemi.intensity = lerp3(SU.hemi, k);
    hemi.color.copy(hemiC[0]).lerp(hemiC[1], smooth(0, 1, k));
    SNU.uFront.value.copy(frontC[0]).lerp(frontC[1], smooth(0.15, 0.6, k));
    rim.intensity = lerp3(SU.rim, k);
    for (const m of barnWindows) m.emissiveIntensity = lerp(BA.windowGlow[0], BA.windowGlow[1], smooth(0.1, 0.9, k));
    glitterU.uSun.value = k;
    snowMat.emissiveIntensity = SN.nightGlow * (1 - smooth(0, 0.6, k));
    pApplied = p;
  }

  // ---------- 판자 틀 (밭 둘레, 메시 1개 — 판자·말뚝 + 눈 모자) ----------
  scene.add(boardFrame(THREE, PL, X0, X1, Z0, Z1, land));

  // ---------- 작은 새 헛간 = 허브 헛간 glb를 작게 (재질은 복제 — 허브 헛간과 공유하지 않음) ----------
  const barn = await ctx.loadGLB('models/barn.glb');
  barn.name = 'm12_new_barn';
  for (const n of BA.hide) { const o = barn.getObjectByName(n); if (o) o.visible = false; }
  const barnWindows = [];
  const winColor = new THREE.Color(BA.window);
  barn.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    for (const m of [o.material].flat()) {
      if (m.name === 'barn_red') m.color.set(BA.red);
      if (m.emissive) { m.emissive.set(0x000000); m.emissiveIntensity = 0; }
    }
  });
  for (let n = 0; n < 8; n++) {
    barn.getObjectByName(`barn_window_${n}`)?.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [o.material].flat()) { m.emissive = winColor.clone(); barnWindows.push(m); }
    });
  }
  barn.scale.setScalar(BA.scale);
  barn.rotation.y = BA.yaw;
  barn.position.set(BA.x, land.heightAt(BA.x, BA.z) - 0.02, BA.z);
  scene.add(barn);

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

  // 처음 녹는 자리: 밭 둘레 띠 — 폭·끊김을 값 잡음으로 불규칙하게 (둥근 구멍이 고리로 늘어서지 않게). 가장자리부터 안쪽으로 번짐
  const rnd = mulberry32(1203);
  const quadVert = /* glsl */`void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const initMat = tracker.track(new THREE.ShaderMaterial({
    uniforms: { uRes: { value: new THREE.Vector2(NX, NZ) }, uSeed: { value: new THREE.Vector4(RD.seed.w[0], RD.seed.w[1], RD.seed.gap, RD.seed.scale) } },
    vertexShader: quadVert,
    fragmentShader: /* glsl */`
      uniform vec2 uRes; uniform vec4 uSeed;   // 띠 폭 최소·최대 (칸) · 끊김 문턱 · 잡음 크기 (칸)
      float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
      float vn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
      void main() {
        vec2 p = gl_FragCoord.xy;
        float dx = min(p.x, uRes.x - p.x), dy = min(p.y, uRes.y - p.y);
        float d = min(dx, dy);
        float t = dx < dy ? p.y + (p.x < uRes.x * 0.5 ? 1000.0 : 2000.0) : p.x + (p.y < uRes.y * 0.5 ? 3000.0 : 4000.0);   // 변을 따라가는 좌표
        float w = mix(uSeed.x, uSeed.y, vn(t / uSeed.w));
        bool on = d < w && vn(t / (uSeed.w * 2.3) + 50.0) > uSeed.z;
        gl_FragColor = on ? vec4(0.5, 1.0, 0.0, -1.0) : vec4(1.0, 0.0, 0.0, -1.0);
      }`,
    depthTest: false, depthWrite: false,
  }));
  const rdU = {
    uState: { value: null }, uRes: { value: RES },
    uFeed: { value: RD.feed[0] }, uKill: { value: RD.kill }, uDu: { value: RD.du }, uDv: { value: RD.dv },
    uVLo: { value: RD.vLo }, uVInv: { value: 1 / (RD.vHi - RD.vLo) }, uMelted: { value: RD.melted },
    uGain: { value: RD.gain }, uRefreeze: { value: RD.refreeze },
    uTime: { value: 0 }, uThaw: { value: 0 }, uForce: { value: 0 },
  };
  const rdMat = tracker.track(new THREE.ShaderMaterial({
    uniforms: rdU,
    vertexShader: quadVert,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform sampler2D uState; uniform vec2 uRes;
      uniform float uFeed, uKill, uDu, uDv, uVLo, uVInv, uMelted, uGain, uRefreeze, uTime, uThaw, uForce;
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
          if (uThaw > 0.5) m += 0.03 + 0.12 * n4.z;                          // 다 녹은 뒤: 남은 눈 줄이 녹은 이웃부터 줄어듦
          if (m >= uMelted) m = 1.0;
        }
        if (uForce > 0.5) m = 1.0;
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
  function rdSteps(n, feed, thaw = 0, force = 0) {
    const end = ctx.perf.time('rd');
    const prev = renderer.getRenderTarget();
    rdU.uFeed.value = feed;
    rdU.uThaw.value = thaw;
    for (let s = 0; s < n; s++) {
      rdU.uForce.value = force && s === n - 1 ? 1 : 0;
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
  // 상태 텍스처를 읽는 무대 셰이더 공용 유니폼 (눈 덮개 · 새싹 · 빛 점)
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

  // ---------- 눈 덮개: 밭 안 한 장 — M으로 낮아지고 뚫림 ----------
  const snowGeo = new THREE.PlaneGeometry(W, D, SN.seg[0], SN.seg[1]);
  snowGeo.rotateX(-Math.PI / 2);
  snowGeo.translate(PL.cx, soilY + SN.lift, PL.cz);
  const snowMat = snowMaterial(THREE, SN, stateU, RD);
  const snow = new THREE.Mesh(snowGeo, snowMat);
  snow.name = 'm12_snowcover';
  snow.receiveShadow = true;
  snow.frustumCulled = false;
  scene.add(snow);
  const SNU = snow.material.userData.u;

  // ---------- 3월 씨앗 (심길 것) + 새싹 모델 ----------
  const seed = await loadSeed(ctx);
  seed.name = 'm12_seed';
  const sproutSrc = seed.getObjectByName('m03_sprout');
  let seedMesh = null;
  seed.traverse((o) => {
    if (!o.isMesh || seedMesh || o === sproutSrc || (sproutSrc && isDescendant(o, sproutSrc))) return;
    seedMesh = o;
  });
  if (sproutSrc) sproutSrc.visible = false;
  seed.updateMatrixWorld(true);
  const seedBB = new THREE.Box3().setFromObject(seedMesh);
  const seedLocal = seedMesh.matrixWorld.clone();        // 씨앗 루트(원점·배율 1) 기준 메시 변환 — 표면 점용
  const SEED_H = seedBB.max.y - seedBB.min.y, SEED_MID = (seedBB.max.y + seedBB.min.y) / 2;
  const seedGlowMat = [seedMesh.material].flat().find((m) => m.name === 'm03_seed_glow') || [seedMesh.material].flat()[0];

  // ---------- 새싹 = 3월 새싹 모델을 다 자란 모양(떡잎 둘 + 본잎 눈)으로 굳혀 InstancedMesh — 녹은 시각 T부터 돋음 ----------
  const sprGeo = bakeSprout(THREE, sproutSrc);
  sprGeo.computeBoundingBox();
  const SPR_TOP = sprGeo.boundingBox.max.y;
  const spr = [];
  for (let z = Z0 + SP.inset; z <= Z1 - SP.inset + 1e-6; z += SP.dz) {
    for (let x = X0 + SP.inset; x <= X1 - SP.inset + 1e-6; x += SP.dx) {
      const sx = x + (rnd() * 2 - 1) * SP.jitter, sz = z + (rnd() * 2 - 1) * SP.jitter, ss = lerp(SP.scale[0], SP.scale[1], rnd()), yaw = rnd() * Math.PI * 2;
      if (Math.hypot(sx - PL.cx, sz - PL.cz) < SP.clear) continue;      // 씨앗 심을 자리는 비움
      spr.push({ x: sx, z: sz, s: ss, yaw });
    }
  }
  const NS = spr.length;
  const sprMat = sproutMaterial(THREE, [sproutSrc.material].flat()[0], SP, stateU, SPR_TOP);
  const sprouts = new THREE.InstancedMesh(sprGeo, sprMat, NS);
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

  // 심길 씨앗 (밭 가운데, 반쯤 묻힘) + 빛무리
  const PLANT = new THREE.Vector3(PL.cx, 0, PL.cz);
  seed.scale.setScalar(GA.plant);
  seed.position.set(PLANT.x, soilY - GA.bury * SEED_H * GA.plant - seedBB.min.y * GA.plant, PLANT.z);
  seed.rotation.set(0.15, 0.6, 0.08);
  seed.visible = false;
  seed.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  scene.add(seed);
  const seedHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: GA.haloColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  seedHalo.position.set(PLANT.x, soilY + SEED_H * GA.plant * (0.5 - GA.bury) + 0.2, PLANT.z);
  seedHalo.scale.setScalar(GA.halo);
  seedHalo.visible = false;
  scene.add(seedHalo);
  const gatherHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: GA.haloColor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  gatherHalo.scale.setScalar(GA.gatherHalo);
  gatherHalo.visible = false;
  scene.add(gatherHalo);

  // ---------- 보조 Shape Morphing (효과): 새싹 끝 빛 점 → 3월 씨앗 표면 점 모양 → 밭 가운데로 내려앉음 ----------
  const NP = NS * GA.perSprout;
  const surf = surfacePoints(seedMesh, seedLocal, NP, mulberry32(1207));
  const tipPos = new Float32Array(NP * 3), tipR = new Float32Array(NP);
  for (let k = 0; k < NP; k++) {
    const s = spr[k % NS];
    const hk = 1 - Math.floor(k / NS) / GA.perSprout * 0.6;           // 한 새싹에서 끝 → 줄기 아래로
    tipPos.set([s.x + (rnd() - 0.5) * 0.08, soilY + SPR_TOP * s.s * hk, s.z + (rnd() - 0.5) * 0.08], k * 3);
    tipR[k] = rnd();
    surf[k * 3 + 1] -= SEED_MID;          // 씨앗 가운데 기준
  }
  const MU = {
    uG: { value: -1 },
    uHover: { value: new THREE.Vector3(PLANT.x, GA.hoverY, PLANT.z) },
    uPlant: { value: new THREE.Vector3(PLANT.x, seed.position.y + SEED_MID * GA.plant, PLANT.z) },
    uGT: { value: new THREE.Vector4(GA.times[0], GA.times[1], GA.times[2], GA.stagger) },
    uBig: { value: GA.big }, uSmall: { value: GA.plant }, uArc: { value: GA.arc }, uGrow: { value: SP.grow },
    uScale: { value: 1 }, uSize: { value: GA.tipSize }, uColor: { value: new THREE.Color(GA.tipColor) }, uOpacity: { value: GA.tipOpacity },
  };
  const tipGeo = new THREE.BufferGeometry();
  tipGeo.setAttribute('position', new THREE.BufferAttribute(tipPos, 3));
  tipGeo.setAttribute('aSeedP', new THREE.BufferAttribute(surf, 3));
  tipGeo.setAttribute('aR', new THREE.BufferAttribute(tipR, 1));
  const tips = new THREE.Points(tipGeo, tipMaterial(THREE, stateU, MU));
  tips.name = 'm12_tips';
  tips.frustumCulled = false;
  tips.renderOrder = 3;
  scene.add(tips);

  // ---------- MAY 눈밭 반짝임 (둘레 눈, 해가 오르면 밝고 금빛으로) ----------
  const GL = S.glitter;
  const glitterU = { uSun: { value: 0 }, uTime: stateU.uTime, uScale: MU.uScale, uSize: { value: GL.size }, uOpacity: { value: GL.opacity },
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
      pos.push(lerp(X0 + 0.1, X1 - 0.1, rnd()), soilY + SN.lift + SN.thick + 0.02, lerp(Z0 + 0.1, Z1 - 0.1, rnd()));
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
          vI = (0.08 + 0.92 * tw) * (0.3 + 0.7 * uSun);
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

  // 무대 레이캐스트 끔: 이 무대는 클릭 판정이 없음 (마우스 높이만) — 이동마다 하는 큰 땅 레이캐스트 비용 제거
  scene.traverse((o) => { o.raycast = () => {}; });
  applySun();

  // ---------- 진행: melt → sweep(남은 눈 걷힘) → gather(빛 점 → 씨앗) → planted ----------
  let phase = 'melt', phaseT = 0, stepAcc = 0, clock = 0, entered = false, alive = true, hintKey = '';
  function setHint(key, text) {
    if (key === hintKey) return;
    hintKey = key;
    ctx.ui.setHint(text);
  }
  function refreshHint() {
    if (phase === 'planted') setHint('planted', '새싹의 빛을 모아 3월의 씨앗을 다시 심었습니다. (100 %)');
    else if (phase === 'sweep') setHint('melt100', '해가 높을수록 눈이 빨리 녹습니다. (녹은 눈 100 %)');
    else if (phase === 'gather') setHint('gather', '새싹의 빛이 모여 씨앗이 됩니다.');
    else if (p > 0.3 || coverage > 0.02) {
      const n = Math.min(99, Math.round((coverage / RD.done) * 100));
      setHint(`melt${n}`, `해가 높을수록 눈이 빨리 녹습니다. (녹은 눈 ${n} %)`);
    }
  }
  function plant() {
    phase = 'planted';
    MU.uG.value = 1e4;
    gatherHalo.visible = false;
    tips.visible = false;
    seed.visible = true;
    seed.scale.setScalar(GA.plant);
    seedHalo.visible = true;
    refreshHint();
    if (alive) ctx.ui.stamp();
  }

  const dbs = new THREE.Vector2();
  const C = S.camera;
  return {
    scene,
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    update(dt, t) {
      const end = ctx.perf.time('m12');
      clock += dt;
      stateU.uTime.value = clock;
      rdU.uTime.value = clock;
      ctx.renderer.getDrawingBufferSize(dbs);
      MU.uScale.value = dbs.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
      p += (pTarget - p) * (1 - Math.exp(-SU.follow * dt));
      if (Math.abs(p - pApplied) > 0.002) applySun();
      sunRays.material.rotation += dt * 0.03;
      if (entered) {
        if (phase === 'melt' || phase === 'sweep') {
          const rate = phase === 'sweep' ? RD.thawRate : lerp(RD.steps[0], RD.steps[1], p);
          stepAcc = Math.min(stepAcc + rate * dt, RD.maxPerFrame);
          const n = Math.floor(stepAcc);
          if (n > 0) { stepAcc -= n; rdSteps(n, lerp(RD.feed[0], RD.feed[1], p), phase === 'sweep' ? 1 : 0); }
          readT -= dt;
          if (phase === 'melt' && readT <= 0) { readT = RD.readEvery; readCoverage(); }
        }
        if (phase === 'melt' && coverage >= RD.done) { phase = 'sweep'; phaseT = 0; }
        else if (phase === 'sweep') {
          phaseT += dt;
          SNU.uAll.value = smooth(0.55, 1, phaseT / RD.sweep);
          if (phaseT >= RD.sweep) {
            rdSteps(1, RD.feed[1], 1, 1);          // 남은 칸 전부 녹음 (새싹이 다 돋게)
            phase = 'gather'; phaseT = 0;
          }
        } else if (phase === 'gather') {
          phaseT += dt;
          MU.uG.value = phaseT;
          const kh = smooth(GA.times[0] * 0.5, GA.times[0], phaseT) * (1 - smooth(GA.times[1], GA.times[2], phaseT));
          gatherHalo.visible = kh > 0.001;
          gatherHalo.material.opacity = GA.haloOpacity * kh;
          gatherHalo.position.lerpVectors(MU.uHover.value, MU.uPlant.value, smooth(GA.times[1], GA.times[2], phaseT) ** 2);
          const k = smooth(GA.times[2] - 0.45, GA.times[2], phaseT);
          seed.visible = k > 0;
          seed.scale.setScalar(GA.plant * Math.max(k, 1e-3));
          seedHalo.visible = k > 0;
          seedHalo.material.opacity = GA.haloOpacity * k;
          if (phaseT >= GA.times[2]) plant();
        }
        if (phase === 'planted') {
          const hb = 0.5 + 0.5 * Math.sin(t * 2.2);
          seedHalo.material.opacity = GA.haloOpacity * (0.8 + 0.2 * hb);
          if (seedGlowMat) seedGlowMat.emissiveIntensity = GA.seedGlow[0] + GA.seedGlow[1] * hb;
        }
        refreshHint();
      }
      end();
    },
    onEnter() { entered = true; },
    onExit() {
      alive = false;             // 이탈: 도장 무시 — 장면은 hide()에서 dispose, 다시 오면 밤·눈 덮인 밭부터
    },
    onPointer(ev) {
      if (ev.type !== 'up') pTarget = clamp01((ev.ndc.y - SU.ndc[0]) / (SU.ndc[1] - SU.ndc[0]));   // 마우스 높이 = 해 (터치는 누른 자리)
    },
    render: (r, camera) => st.post.render(r, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      st.dispose();              // 무대 scene + 위에서 track한 렌더 타깃 3장·패스 재질·사각형·텍스처
    },
  };
}

// =====================================================================================
// 부품
// =====================================================================================
function isDescendant(o, root) {
  for (let p = o.parent; p; p = p.parent) if (p === root) return true;
  return false;
}

/** 3월 새싹(m03_sprout, Shape Key)을 다 자란 모양으로 굳힌 새 지오메트리 (원본·캐시는 그대로) */
function bakeSprout(THREE, src) {
  const g = src.geometry.clone();
  const morph = g.morphAttributes.position;
  if (morph && morph.length) {
    const k = morph.length - 1;                      // 마지막 키 (stage3) = 떡잎 둘 + 본잎 눈
    const P = g.attributes.position, M = morph[k];
    for (let i = 0; i < P.count; i++) {
      if (g.morphTargetsRelative) P.setXYZ(i, P.getX(i) + M.getX(i), P.getY(i) + M.getY(i), P.getZ(i) + M.getZ(i));
      else P.setXYZ(i, M.getX(i), M.getY(i), M.getZ(i));
    }
    g.morphAttributes = {};
    g.computeVertexNormals();
  }
  src.updateMatrix();
  if (!src.matrix.equals(new THREE.Matrix4())) {      // 자식 메시 자체 변환(씨앗 기준 위치)은 빼고 모양만
    const s = new THREE.Vector3();
    src.matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    g.scale(s.x, s.y, s.z);
  }
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);           // 밑 = 0
  return g;
}

/** 메시 표면 위 점 n개 (삼각형 넓이 비례) — matrix = 메시의 씨앗 루트 기준 변환 */
function surfacePoints(mesh, matrix, n, rnd) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position, idx = geo.index;
  const tri = idx ? idx.count / 3 : pos.count / 3;
  const vi = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  const P = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  const cum = new Float64Array(tri);
  let sum = 0;
  for (let t = 0; t < tri; t++) {
    const [a, b, c] = [P(vi(t, 0)), P(vi(t, 1)), P(vi(t, 2))];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    sum += 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    cum[t] = sum;
  }
  const out = new Float32Array(n * 3);
  const m = matrix.elements;
  for (let i = 0; i < n; i++) {
    const r = rnd() * sum;
    let lo = 0, hi = tri - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
    const [a, b, c] = [P(vi(lo, 0)), P(vi(lo, 1)), P(vi(lo, 2))];
    let u = rnd(), v = rnd();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v;
    const y = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v;
    const z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v;
    out[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  return out;
}

/** 밭 둘레 판자 + 모서리 말뚝 + 그 위 눈 모자 — 메시 1개 (정점색) */
function boardFrame(THREE, PL, X0, X1, Z0, Z1, land) {
  const B = PL.board;
  const parts = [];
  const cBoard = new THREE.Color(B.color), cSnow = new THREE.Color(B.snow);
  const add = (w, h, d, x, y, z, col, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) { const s = 0.9 + 0.2 * Math.random(); c[i] = col.r * s; c[i + 1] = col.g * s; c[i + 2] = col.b * s; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  const y0 = Math.min(land.heightAt(X0, Z0), land.heightAt(X1, Z1), land.heightAt(X0, Z1), land.heightAt(X1, Z0)) - 0.06;
  const W = X1 - X0, D = Z1 - Z0, t = B.t, h = B.h + PL.raise;
  for (const [len, x, z, ry] of [[W + 2 * t, (X0 + X1) / 2, Z0 - t / 2, 0], [W + 2 * t, (X0 + X1) / 2, Z1 + t / 2, 0],
    [D, X0 - t / 2, (Z0 + Z1) / 2, Math.PI / 2], [D, X1 + t / 2, (Z0 + Z1) / 2, Math.PI / 2]]) {
    add(len, h, t, x, y0 + h / 2, z, cBoard, ry);
    add(len * 0.97, B.snowT, t + 0.05, x, y0 + h + B.snowT / 2 - 0.01, z, cSnow, ry);
  }
  for (const [x, z] of [[X0 - t / 2, Z0 - t / 2], [X1 + t / 2, Z0 - t / 2], [X0 - t / 2, Z1 + t / 2], [X1 + t / 2, Z1 + t / 2]]) {
    add(B.post, B.postH + PL.raise, B.post, x, y0 + (B.postH + PL.raise) / 2, z, cBoard);
    add(B.post + 0.06, B.snowT * 1.6, B.post + 0.06, x, y0 + B.postH + PL.raise + B.snowT * 0.7, z, cSnow);
  }
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
  mesh.name = 'm12_board_frame';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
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

/** 눈 덮개: 두께 = M으로 줄어듦(경계가 비탈), M ≥ 경계면 버림(흙), 경계 바로 앞 = 젖은 물기, 반응 앞(V) = 새벽빛 */
function snowMaterial(THREE, SN, stateU, RD) {
  const mat = new THREE.MeshStandardMaterial({ color: SN.color, roughness: SN.roughness, metalness: 0, emissive: SN.nightColor, emissiveIntensity: SN.nightGlow });
  const u = {
    uThick: { value: SN.thick }, uTh: { value: RD.melted }, uAll: { value: 0 }, uRim: { value: SN.rim },
    uWet: { value: new THREE.Color(SN.wet) }, uWetRough: { value: SN.wetRough },
    uFront: { value: new THREE.Color(SN.front[0]) }, uFrontAmt: { value: SN.frontAmt },
    uDrift: { value: SN.drift },
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, stateU, u);
    sh.vertexShader = STATE_GLSL + /* glsl */`
      uniform float uThick, uTh, uAll, uDrift;
      varying vec2 vRdUv;
      float m12h(vec2 uv) {                    // 눈 두께 (질척하면 얇아짐) + 바람에 쌓인 잔물결
        float th = mix(uTh, -0.02, uAll);
        vec2 q = vec2(uv.x / uBox.z, uv.y / uBox.w);
        float drift = uDrift * (sin(q.x * 2.3 + q.y * 1.1) * sin(q.y * 3.1 - q.x * 0.7) + 0.5 * sin(q.x * 5.3 - q.y * 4.1));
        return (uThick + drift) * (1.0 - smoothstep(th * 0.3, th, m12melt(uv)));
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
      uniform float uTh, uAll, uRim, uWetRough, uFrontAmt;
      uniform vec3 uWet, uFront;
      varying vec2 vRdUv;
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        float m12m = m12melt(vRdUv);
        float m12th = mix(uTh, -0.02, uAll);
        if (m12m >= m12th) discard;
        float m12rim = smoothstep(m12th - uRim, m12th, m12m);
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

/** 새싹: 그 칸이 녹은 시각 T부터 grow초 동안 easeOutBack으로 돋음, 갓 돋은 끝은 금빛 */
function sproutMaterial(THREE, src, SP, stateU, top) {
  const mat = src.clone();
  if (mat.emissive) { mat.emissive.copy(mat.color); mat.emissiveIntensity = SP.emissive; }
  const u = { uGrow: { value: SP.grow }, uTipCol: { value: new THREE.Color(SP.tip) }, uTipGlow: { value: SP.tipGlow }, uTop: { value: top } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, stateU, u);
    sh.vertexShader = STATE_GLSL + /* glsl */`
      uniform float uGrow, uTop;
      varying float vTipGlow;
    ` + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        vec3 m12ip = vec3(instanceMatrix[3]);
        float m12tb = m12at(m12uv(m12ip.xz)).w;
        float m12k = m12tb < 0.0 ? 0.0 : clamp((uTime - m12tb) / uGrow, 0.0, 1.0);
        float m12b = m12k - 1.0;
        float m12e = m12k <= 0.0 ? 0.0 : 1.0 + 2.70158 * m12b * m12b * m12b + 1.70158 * m12b * m12b;
        transformed *= max(m12e, 0.0001);
        transformed.x += sin(uTime * 1.1 + m12ip.x * 3.0 + m12ip.z * 2.0) * 0.06 * position.y * m12e;   // 새벽 바람
        float m12hy = clamp(position.y / uTop, 0.0, 1.0);
        vTipGlow = m12k > 0.0 ? m12hy * m12hy * exp(-max(uTime - m12tb, 0.0) * 1.2) : 0.0;`);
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

/**
 * 새싹 끝 빛 점 → 씨앗 (Shape Morphing, works/m12.js tipMaterial을 상태 텍스처로). position = 새싹 끝(다 자랐을 때),
 * aSeedP = 씨앗 표면 점(씨앗 가운데 기준), aR = 난수. uG = 모임 시작 뒤 시각(−1 = 아직):
 * 점마다 조금씩 늦게 호를 그리며 날아올라 → 큰 씨앗 모양(돌며) → 밭 가운데로 내려앉아 작아짐
 */
function tipMaterial(THREE, stateU, MU) {
  return new THREE.ShaderMaterial({
    uniforms: { ...stateU, ...MU },
    vertexShader: STATE_GLSL + /* glsl */`
      attribute vec3 aSeedP; attribute float aR;
      uniform float uG, uBig, uSmall, uArc, uGrow, uScale, uSize;
      uniform vec3 uHover, uPlant; uniform vec4 uGT;
      varying float vI;
      void main() {
        float tb = m12at(m12uv(position.xz)).w;
        float born = tb < 0.0 ? 0.0 : clamp((uTime - tb) / uGrow, 0.0, 1.0);
        vec3 p = position;
        float i = born * (0.22 + 0.15 * sin(uTime * 2.0 + aR * 50.0));
        float sz = 1.0;
        if (uG >= 0.0) {
          float kL = smoothstep(0.0, uGT.x - uGT.w, uG - aR * uGT.w);
          float kD = smoothstep(uGT.y, uGT.z, uG);
          float ang = uTime * 0.6;
          vec3 sp = vec3(cos(ang) * aSeedP.x + sin(ang) * aSeedP.z, aSeedP.y, -sin(ang) * aSeedP.x + cos(ang) * aSeedP.z);
          vec3 c = mix(uHover, uPlant, kD * kD);
          vec3 seedPos = c + sp * mix(uBig, uSmall, kD);
          float e = kL * kL * (3.0 - 2.0 * kL);
          p = mix(p, seedPos, e) + vec3(0.0, sin(3.14159 * kL) * uArc * (0.6 + 0.8 * aR), 0.0);
          i = mix(i, 1.0, smoothstep(0.0, 0.2, kL)) * (1.0 - smoothstep(uGT.z - 0.4, uGT.z, uG));
          sz = mix(1.0, 1.4, kL) * mix(1.0, 0.5, kD);
        }
        vI = i;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = vI > 0.002 ? min(uSize * sz * uScale / max(-mv.z, 0.3), 32.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vI;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a *= a;
        gl_FragColor = vec4(uColor, a * vI * uOpacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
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
