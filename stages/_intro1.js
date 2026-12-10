// 이전 달 → 이 달 보조 (배치 6 피드백 2·3라운드, 사용자 2026-12-10 ★ 승인) — 4·5·6월 무대 전용 (wt-a 소유)
// 공용 intro(stages/_stage.js createIntro)는 땅 정점색·하늘·안개(+ 먼 나무 수관·빛 opt-in)를 공용 k로 섞는다. 땅 위 층은 무대가 자기 땅 재질에
// uniform 패치를 덧씌워 섞음 (공용 파일 수정 없음 — 3월이 풀 층을 숨기는 것과 같은 방식). SoT = design-works m04~m06.md §피드백 2·3라운드
//
//   ramp(k, [a, b])                      → 0..1  k가 a → b 사이에서 0 → 1 (밖은 0·1)
//   envIntro(intro)                      → { set(k) }   (3라운드) 공용 intro 섞기(땅색·하늘·안개·수관·빛)를 무대 단계 k로 다시 칠함
//       — 변화 중(intro.done 전)에만. 공용 intro.apply()를 k만 바꿔 부름 (계약 밖 내부 함수 — 없으면 공용 k 그대로)
//   landWave(THREE, land, { R1, width })  → 땅색 섞기를 밭 가운데에서 바깥으로 번지는 물결로 (6월 초록이 나무에서 퍼짐)
//   tuftIntro(THREE, scene, layer, { grow, from, wave })  → { mesh, set(k) } | null   땅 풀·작물 층 stage_tufts_<layer>
//       k = 0 이전 달 → 1 이 달. grow = true → 키 0 → 제 키 (이 달에 새로 돋는 층) · from = 색 (이전 달 그 자리 풀 색 → 이 달 색)
//       wave = { R1, width } → 포기마다 가운데에서의 거리로 물결 (가까운 것부터)
//   landCracks(THREE, land, K, { amount, open, wave })  → { set(a) }   땅 균열 세기 a (0..1)
//       땅에 이미 균열(CONFIG.land.months[m].cracks)이 있으면 그 uniform을 바꿔 끼우고, 없으면 K(다른 달 균열 수치)로 덧붙임
//       open = true (3라운드) → a = 균열 폭 비율 (0 = 닫힘 → 1 = 다 벌어짐 — 흐려지기 대신 갈라짐·닫힘) · wave → 가운데부터 닫힘(덧붙인 균열만)
//
// 물결 = yofWave(k, r, R1, w): k 0 → 1 동안 앞머리 반지름 R = R1 × k / (1 − k)가 가운데에서 바깥으로 (k 1 = 지평선 너머) → 1 안쪽 · 0 바깥
// 셰이더 패치 = 재질마다 onBeforeCompile (프로그램 캐시 이름이 다름). uniform 객체는 이 파일이 만들어 값만 바꿈

export const ramp = (k, [a, b]) => Math.min(1, Math.max(0, (k - a) / Math.max(b - a, 1e-6)));

const WAVE_FN = /* glsl */`
  float yofWave(float k, float r, float R1, float w) {
    if (k <= 0.0) return 0.0;
    if (k >= 1.0) return 1.0;
    float R = R1 * k / max(1.0 - k, 0.02);
    return 1.0 - smoothstep(R - w, R, r);
  }`;

/** 머리 주석 참고 */
export function envIntro(intro) {
  return {
    set(k) {
      if (!intro || intro.done || typeof intro.apply !== 'function') return;
      const k0 = intro.k;
      intro.k = k;
      intro.apply();
      intro.k = k0;
    },
  };
}

/** 머리 주석 참고 — 공용 _land.js patchFrom의 정점색 섞기 줄을 바꿔 씀 (그 줄이 바뀌면 고르게 섞기로 그대로) */
export function landWave(THREE, land, { R1 = 17, width = 8 } = {}) {
  const mat = land.mesh.material;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uLWaveR1 = { value: R1 };
    sh.uniforms.uLWaveW = { value: width };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uLWaveR1, uLWaveW;\n${WAVE_FN}`)
      .replace('vColor.rgb = mix(vColor.rgb, colorFrom, uFromMix);',
        'vColor.rgb = mix(vColor.rgb, colorFrom, 1.0 - yofWave(1.0 - uFromMix, length((modelMatrix * vec4(position, 1.0)).xz), uLWaveR1, uLWaveW));');
  };
  mat.customProgramCacheKey = () => `${prevKey()}|yof_land_wave`;
}

/** 머리 주석 참고 */
export function tuftIntro(THREE, scene, layer, { grow = false, from = null, wave = null } = {}) {
  const im = scene.getObjectByName(`stage_tufts_${layer}`);
  if (!im?.isInstancedMesh) return null;
  const mat = im.material;
  const U = {
    uTuftH: { value: grow ? 0 : 1 },
    uTuftFrom: { value: new THREE.Color(from ?? '#FFFFFF') },
    uTuftMix: { value: from ? 0 : 1 },
    uTuftR1: { value: wave?.R1 ?? 17 }, uTuftW: { value: wave?.width ?? 8 },
  };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    const ir = '#ifdef USE_INSTANCING\nlength((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz)\n#else\n0.0\n#endif';
    const w = (u) => (wave ? `yofWave(${u}, tR, uTuftR1, uTuftW)` : u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTuftH, uTuftMix, uTuftR1, uTuftW; uniform vec3 uTuftFrom;\n${WAVE_FN}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        float tR =
        ${ir}
        ;
        #ifdef USE_COLOR
          vColor.rgb = mix(color.rgb * uTuftFrom, vColor.rgb, ${w('uTuftMix')});
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y *= ${w('uTuftH')};`);   // 바닥 y 0 · 높이 1 (인스턴스 전) — tR은 color_vertex(begin_vertex보다 앞)에서
  };
  mat.customProgramCacheKey = () => `yof_tuft_intro_${grow ? 'g' : ''}${from ? 'c' : ''}${wave ? 'w' : ''}`;
  return {
    mesh: im,
    set(k) {
      if (grow) U.uTuftH.value = k;
      if (from) U.uTuftMix.value = k;
      im.visible = !grow || k > 0.001;
    },
  };
}

// _land.js patchCracks와 같은 균열 (월드 xz Voronoi 경계) — 이름만 다르게 (같은 재질에 둘이 붙을 수 있음)
const CRACK_FN = /* glsl */`
  varying vec2 vInCrackXZ;
  uniform float uInCrackScale, uInCrackWidth, uInCrackAmt, uInCrackOpen, uInWave, uInWaveR1, uInWaveW; uniform vec3 uInCrackColor;
  vec2 inCrackHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  float inCrackEdge(vec2 x) {
    vec2 n = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j)); vec2 o = inCrackHash(n + g);
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return d2 - d1;
  }
  ${WAVE_FN}`;
const CRACK_BODY = /* glsl */`
  {
    float ca = uInCrackAmt;
    if (uInWave > 0.5) ca = 1.0 - yofWave(1.0 - uInCrackAmt, length(vInCrackXZ), uInWaveR1, uInWaveW);
    float cw = uInCrackWidth * mix(1.0, ca, uInCrackOpen), cm = mix(ca, 1.0, uInCrackOpen);
    if (ca > 0.001) {
      float ce = inCrackEdge(vInCrackXZ * uInCrackScale);
      float ce2 = inCrackEdge(vInCrackXZ * uInCrackScale * 2.7 + 7.0);
      float crack = max(1.0 - smoothstep(cw * 0.5, cw, ce), 0.6 * (1.0 - smoothstep(cw * 0.35, cw * 0.7, ce2)));
      crack *= cm * (1.0 - smoothstep(60.0, 140.0, length(vInCrackXZ)));
      diffuseColor.rgb = mix(diffuseColor.rgb, uInCrackColor, crack);
    }
  }`;

/** 머리 주석 참고. K = { scale, width, color } (CONFIG.land.months[m].cracks 꼴) */
export function landCracks(THREE, land, K, { amount = 0, open = false, wave = null } = {}) {
  const mat = land.mesh.material;
  const own = !!land.state.cracks?.amount;                   // 이 달 땅에 균열이 이미 있음 → uniform만 바꿔 끼움
  const amt = { value: amount };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    if (own) {
      const base = land.state.cracks.amount, bw = land.state.cracks.width;
      if (open) {                                            // 폭 0 → 제 폭 (갈라짐). 폭 0은 smoothstep(0, 0)이 정의 안 됨 → 2 % 아래는 세기로
        sh.uniforms.uCrackWidth = { get value() { return Math.max(amt.value, 0.02) * bw; } };
        sh.uniforms.uCrackAmt = { get value() { return Math.min(1, amt.value * 50) * base; } };
      } else sh.uniforms.uCrackAmt = { get value() { return amt.value * base; } };
      return;
    }
    sh.uniforms.uInCrackScale = { value: K.scale };
    sh.uniforms.uInCrackWidth = { value: K.width };
    sh.uniforms.uInCrackColor = { value: new THREE.Color(K.color) };
    sh.uniforms.uInCrackAmt = amt;
    sh.uniforms.uInCrackOpen = { value: open ? 1 : 0 };
    sh.uniforms.uInWave = { value: wave ? 1 : 0 };
    sh.uniforms.uInWaveR1 = { value: wave?.R1 ?? 17 };
    sh.uniforms.uInWaveW = { value: wave?.width ?? 8 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vInCrackXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInCrackXZ = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${CRACK_FN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${CRACK_BODY}`);
  };
  if (!own) mat.customProgramCacheKey = () => `${prevKey()}|yof_in_cracks`;
  return { set(a) { amt.value = a; } };
}
