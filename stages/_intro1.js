// 이전 달 → 이 달 보조 (배치 6 피드백 2라운드, 사용자 2026-12-10 ★ 승인) — 4·5·6월 무대 전용 (wt-a 소유)
// 공용 intro(stages/_stage.js createIntro)는 땅 정점색·하늘·안개만 섞는다. 땅 위 층은 무대가 자기 땅 재질에 uniform 패치를 덧씌워 섞음
// (공용 파일 수정 없음 — 3월이 풀 층을 숨기는 것과 같은 방식). SoT = design-works m04~m06.md §피드백 2라운드
//
//   ramp(k, [a, b])                      → 0..1  k가 a → b 사이에서 0 → 1 (밖은 0·1)
//   tuftIntro(THREE, scene, layer, { grow, from })  → { mesh, set(k) } | null   땅 풀·작물 층 stage_tufts_<layer>
//       k = 0 이전 달 → 1 이 달. grow = true → 키 0 → 제 키 (이 달에 새로 돋는 층) · from = 색 (이전 달 그 자리 풀 색 → 이 달 색)
//   landCracks(THREE, land, K, { amount })  → { set(a) }   땅 균열 세기 a (0..1)
//       땅에 이미 균열(CONFIG.land.months[m].cracks)이 있으면 그 uniform을 바꿔 끼우고, 없으면 K(다른 달 균열 수치)로 덧붙임
//
// 셰이더 패치 = 재질마다 onBeforeCompile (프로그램 캐시 이름이 다름). uniform 객체는 이 파일이 만들어 값만 바꿈

export const ramp = (k, [a, b]) => Math.min(1, Math.max(0, (k - a) / Math.max(b - a, 1e-6)));

/** 머리 주석 참고 */
export function tuftIntro(THREE, scene, layer, { grow = false, from = null } = {}) {
  const im = scene.getObjectByName(`stage_tufts_${layer}`);
  if (!im?.isInstancedMesh) return null;
  const mat = im.material;
  const U = {
    uTuftH: { value: grow ? 0 : 1 },
    uTuftFrom: { value: new THREE.Color(from ?? '#FFFFFF') },
    uTuftMix: { value: from ? 0 : 1 },
  };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTuftH, uTuftMix; uniform vec3 uTuftFrom;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y *= uTuftH;')   // 바닥 y 0 · 높이 1 (인스턴스 전)
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_COLOR
          vColor.rgb = mix(color.rgb * uTuftFrom, vColor.rgb, uTuftMix);
        #endif`);
  };
  mat.customProgramCacheKey = () => `yof_tuft_intro_${grow ? 'g' : ''}${from ? 'c' : ''}`;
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
  uniform float uInCrackScale, uInCrackWidth, uInCrackAmt; uniform vec3 uInCrackColor;
  vec2 inCrackHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  float inCrackEdge(vec2 x) {
    vec2 n = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j)); vec2 o = inCrackHash(n + g);
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return d2 - d1;
  }`;
const CRACK_BODY = /* glsl */`
  if (uInCrackAmt > 0.001) {
    float ce = inCrackEdge(vInCrackXZ * uInCrackScale);
    float ce2 = inCrackEdge(vInCrackXZ * uInCrackScale * 2.7 + 7.0);
    float crack = max(1.0 - smoothstep(uInCrackWidth * 0.5, uInCrackWidth, ce), 0.6 * (1.0 - smoothstep(uInCrackWidth * 0.35, uInCrackWidth * 0.7, ce2)));
    crack *= uInCrackAmt * (1.0 - smoothstep(60.0, 140.0, length(vInCrackXZ)));
    diffuseColor.rgb = mix(diffuseColor.rgb, uInCrackColor, crack);
  }`;

/** 머리 주석 참고. K = { scale, width, color } (CONFIG.land.months[m].cracks 꼴) */
export function landCracks(THREE, land, K, { amount = 0 } = {}) {
  const mat = land.mesh.material;
  const own = !!land.state.cracks?.amount;                   // 이 달 땅에 균열이 이미 있음 → uniform만 바꿔 끼움
  const amt = { value: amount };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    if (own) {
      const base = land.state.cracks.amount;
      sh.uniforms.uCrackAmt = { get value() { return amt.value * base; } };
      return;
    }
    sh.uniforms.uInCrackScale = { value: K.scale };
    sh.uniforms.uInCrackWidth = { value: K.width };
    sh.uniforms.uInCrackColor = { value: new THREE.Color(K.color) };
    sh.uniforms.uInCrackAmt = amt;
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
