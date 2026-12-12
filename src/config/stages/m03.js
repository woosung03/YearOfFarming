// 3월 무대 수치 (stages/m03.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[3]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[3] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m03.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽.
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 1.05, con: 1.02, lift: 0.01, gain: 1.02, shadow: '#B8C8E0', highlight: '#FFE1C8', split: 0.1 },
  // 대표 구도 (착지) — 무대 구도 기준 첫 구현 (design-overview §2-0). 카메라 x = 시선 x (정면 +Z) → ctx.view가 벽을 똑바로 봄
  camera: {
    position: [0.9, 4.6, 14.2], target: [0.9, 0.7, -0.6],
    orbit: { minDistance: 8, maxDistance: 22, minPolar: 0.95, maxPolar: 1.42, azimuth: 0.55 },
  },
  // 구덩이(도랑): 밭 한쪽을 판 직사각 구덩이. 벽 단면 = z = zWall 세로 면(앞 = +Z), 관람자 쪽으로 경사로가 올라옴.
  //   zWall은 땅 격자(0.25 m)의 배수 — 땅 높이 줄 zWall은 파이고 zWall − 0.25는 안 파여서 계단이 벽 판 뒤에 숨음
  pit: {
    zWall: -1.0,
    halfW: 3.5,             // 입구 반폭 (x, m)
    depth: 3.3,             // 벽 앞 바닥 깊이 (m)
    flat: 1.6,              // 벽 앞 평평한 바닥 길이 (z, m)
    length: 7.5,            // 경사로가 지면에 닿는 곳 (벽에서 z, m)
    sideK: 2.4,             // 옆 벽 기울기 (깊이 / 수평)
    floorShade: 0.72,       // 바닥(젖은 흙) 어둡게
    clearR: 1.4,            // 풀·새싹 비우는 원 반지름 (구덩이를 덮게 깔음)
  },
  // 벽 단면 셰이더 + 구덩이 옆 벽·바닥 tint (같은 층 경계)
  face: {
    strata: ['#33241A', '#563D2A', '#755B43', '#5A534B'],   // 겉흙 · 흙 · 밑흙 · 자갈층
    bands: [0.36, 1.25, 2.5], soft: 0.1,                     // 층 경계 깊이 (m) · 경계 번짐
    stone: '#6E665C', stoneCell: 0.36, wet: 0.72,
    light: 1.0, topLight: 0.35,                               // 가짜 빛 밝기 · 위쪽 더 밝음
    glowColor: '#FFC98A', glowR: 0.85, glow: 0.32,             // 씨앗 빛이 흙에 번짐 (반지름 m · 세기)
    pulseW: 0.35, pulseR: 4.5, pulseDur: 2.4,                 // 씨앗이 묻힐 때 퍼지는 빛 고리
  },
  // 씨앗 (stages/_tree.js loadSeed = m03_seed, 이름 유지 — 12월이 "3월 씨앗 모양"으로 씀)
  seed: {
    // (배치 7 a1 — 착지 포스터) 공중 씨앗 ×3.2 → ×9: 대표 구도에서 화면 높이 ≈ 0.35 (상자 기준) (예전 0.11). 바닥이 벽 윗선 바로 위·구덩이 앞쪽 공중
    //   → 씨앗 아래로 벽 안 유령 뿌리가 이어짐 (씨앗 + 유령 뿌리 ≈ 0.55). 카메라·심기 자리는 그대로
    hover: [0, 0.6, 0.4], hoverScale: 9, hoverBob: 0.14,  // 심기 전: 구덩이 입구 위 공중에서 맥동
    scale: 1.3, y: -0.72, zOut: 0.03,                        // 묻힌 씨앗: 배율 · 바닥 높이 · 벽 앞으로 (반쯤 흙 밖)
    ridges: [-1, 0, 1],                                      // 심을 수 있는 이랑 x (클릭 x에 가장 가까운 것)
    fallDur: 1.6, arc: 1.2,                                  // 떨어지는 시간 (s) · 포물선 높이 (m)
    fallSpin: 1.6, settle: 0.7,                              // 배치 10: 떨어지며 도는 양 (rad, 닿을 때 0) · 닿은 뒤 묻힌 빛·새싹·벽 빛이 바뀌는 시간 (s)
    pulsePeriod: 1.3, glowBase: 0.15, glowAmp: 0.5,          // 심장 박동 (공중) — 배치 7 a1: 커진 씨앗이 앞 키광 + 블룸에 하얗게 타지 않게 0.45 + 1.3 → 0.15 + 0.5
    plantedGlow: [0.1, 0.3],                                // 묻힌 뒤 emissive (흙 속에서 하얗게 타지 않게)
    halo: { color: '#FFD9A0', size: 5.9, opacity: 0.28, pulse: 0.25, planted: 1.4, plantedOpacity: 0.22 },   // 빛 스프라이트 (공중 크기 = 씨앗 ×9에 맞춤 · 묻힌 뒤 크기·세기)
  },
  // (배치 7 a1) 유령 뿌리: 심기 전 벽 단면 안 희미한 빛 줄 = 뿌리 문법 첫 세대(gens)를 다 자란 크기로 (마디 × 2^(roots.gens − gens)).
  //   x = 씨앗이 떠 있는 이랑 · opacity ≤ 0.25 (가산, 단면 셰이더 안 — draw 0) · width = 빛 줄 반폭 (m) · wave·flow = 아래로 흐르는 물결 (rad/m · rad/s) · pulse = 박동 몫
  ghost: { gens: 1, x: 0, opacity: 0.22, width: 0.035, color: '#FFC98A', wave: 5, flow: 2.2, pulse: 0.3 },
  // L-System (#09) 뿌리 — m03.md §배치 3 결정의 문법 + 배치 12 3D 기울기 (4세대 깊이 ≈ 2.1 m · 폭 ≈ 3 m · 벽 앞 ≈ 1.4 m, 1,045마디)
  roots: {
    // 배치 12 (사용자 2026-12-12 "3월 L 시스템 뿌리 2D에서 3D로"): & = 관람자 쪽(+Z)으로 기울기 · ^ = 벽 쪽으로 기울기.
    //   공리 다섯 줄기는 모두 &(앞으로 30°) · 곁가지는 앞(&)·뒤(^) 번갈아 → 위아래·앞뒤로 갈라지는 3D 뿌리 (예전: & ^ 없이 단면 평면 z = 0)
    axiom: '[--&F][-&F][&F][+&F][++&F]', rule: 'F[-&F]F[+^F]', angle: 30, seg: 0.085,   // 피드백 2라운드(사용자 2026-12-10 "선이 짧아 빽빽"): 마디 0.066 → 0.085, 곧은 곁가지 [F] 뺌
    jitter: 10, tropism: 0.03,
    wobble: 12,                              // 배치 12: 마디마다 평면 밖(앞뒤) 흔들림 (°, 거북이 상태 해시 — 세대가 늘어도 같은 모양)
    // 배치 12: 벽 앞 반공간에만 — 거북이 z(벽 뒤로 간 것은 앞으로 접어 |z|) → knee m까지 그대로, 그 뒤는 max m로 부드럽게 눌러 담음.
    //   최종 z (벽에서) = zLift + zAmp·노이즈 + 접은 z ≈ 0.04 … 1.45 m (벽 판 뒤로 안 감, 구덩이 평평한 바닥 1.6 m 안)
    depth: { knee: 1.0, max: 1.35 },
    gens: 4, genDur: [3.0, 4.0, 5.5, 7.5],   // 세대마다 걸리는 시간 (s) — 뒤 세대일수록 새 마디가 많아 길게
    startDelay: 0.4,                         // 단면 앞에 도착하고 자라기 시작할 때까지 (s)
    tipR: 0.0055, exp: 2.4, maxR: 0.045, minR: 0.005,   // 파이프 모델 굵기 (끝 · 지수 · 상한 · 최소, m)
    zLift: 0.04, zAmp: 0.06,                 // 단면 앞 최소 거리 + 노이즈 (m) — 물기 입자 평면(zLift + zAmp + 0.02)도 이 값
    color: '#E9D8BC', oldColor: '#B89470',   // 끝(가는 뿌리) · 굵은 뿌리
    emissive: '#FFC98A', emissiveIntensity: 0.12, doneEmissive: 0.3, doneDur: 1.6,   // 다 자란 순간 빛이 따뜻해짐
  },
  // 자라는 뿌리 끝 빛 (분위기)
  tips: { size: 0.045, color: '#FFE0A8', opacity: 0.45, fade: 0.12 },   // 자라는 끝만 · fade = 끝이 멈춘 뒤 빛이 줄어드는 경로 거리 (m)
  // 단면 시점 (ctx.view): 벽 앞 수평 거리 dist m, 눈 높이 eyeY(지면 기준), 시선 lookY → 구덩이 가장자리 ≈ 화면 아래에서 62~65 %.
  //   세대 1·2 = near(가까이, 씨앗이 트는 것) → 진행 stepAt을 넘으면 한 번 stepDur 동안 물러남 (이동 중에도 Esc·← → 이탈 가능 — design-camera)
  // autoRise = 다 자라 도장 뒤 단면에 있으면 이만큼 (s) 뒤 저절로 밭 위로 → 밭 새싹 물결이 끝 장면 (사용자 2026-12-10 ★ 승인)
  //   offX = 시선 x (이랑 기준) — 배치 12: 3D 뿌리는 좌우가 고르게 퍼져(예전 2D는 오른쪽으로 쏠림) 0.55 → 0.2로 뿌리 덩이를 화면 가운데에
  //   orbit = 단면 시점에서 돌려 보기 한계 (사용자 2026-12-12 "뿌리가 성장하는 도중에 카메라 고정 말고 회전 가능하게").
  //     기본 단면 극각 ≈ 1.29(멀리)·1.25(가까이) rad. maxPolar 1.32 = 카메라가 땅(밭 쪽 바깥 지면 y 0)보다 0.6 m 넘게 위에 머묾,
  //     azimuth = 정면(+Z) 기준 ±rad — 벽 뒤로는 못 돌아감. 거리 4 ~ 11 m
  view: { dist: 7.4, eyeY: 0.9, lookY: -1.25, near: { dist: 4.4, lookY: -0.55 }, stepAt: 2, stepDur: 2.4, offX: 0.2, dur: 2.8, autoRise: 1.5,
    orbit: { minPolar: 0.9, maxPolar: 1.32, azimuth: 0.6, minDistance: 4, maxDistance: 11 } },
  // 밭 새싹 (사용자 지시 2026-12-10): 처음엔 맨 이랑 → 심은 뒤 처음 밭 위로 올라갈 때 씨앗 자리에서 바깥으로 물결처럼,
  //   심은 새싹과 같은 모델·같은 자람 곡선(sprout)으로 서서히 돋음 ("내가 심은 씨앗처럼 위로 서서히")
  //   layer = 자리를 빌릴 땅 풀 무리 층(src/config.js land.months[3].tufts[0] = 이랑 새싹, 메시 stage_tufts_0 — 숨김)
  //   delay = 올라가기 시작 뒤 (s) · speed = 물결 속도 (m/s) · jitter = 포기마다 늦음 (s) · dur = 한 포기가 닫힌 눈 → 떡잎 둘까지 (s)
  //   scale = 포기 크기(모델 그대로 = 1, 심은 새싹 = 1.3) · sink = 눈이 처음 묻힌 깊이 (m) · emissive = 떡잎 빛(심은 새싹 0.12보다 약하게) · tint = 포기마다 어두워짐
  fieldSprouts: { layer: 0, delay: 0.8, speed: 3.0, jitter: 0.8, dur: 6.0, scale: [0.55, 0.8], sink: 0.08, emissive: 0.06, tint: 0.12 },
  // 새싹 Shape Key (m03_sprout): 진행 0..gens → 닫힌 눈 → stage1(떡잎 펼침) → stage2(떡잎 둘 + 본잎 눈)
  sprout: { open: [1.2, 2.6], grow: [2.6, 4.0], emissive: 0.12 },
  // 물기 (분위기): 단면 앞 평면 입자가 컬 노이즈를 따라 흐르다 가까운 뿌리 끝으로 끌려가 스며듦
  water: {
    counts: [12, 28, 48, 72, 96], size: 0.045, color: '#BFDCFF', opacity: 0.4,
    appear: 0.8,                            // 배치 10: 새로 보이는 물 알갱이가 서서히 (s)
    curlScale: 0.9, curlTime: 0.12, curlAmp: 0.2,
    reach: 1.4, pull: [0, 0.18, 0.26, 0.34, 0.42], absorb: 0.06,
    box: [-2.6, 2.6, -2.9, -0.25], life: [5, 11], cell: 0.25,   // x0 x1 y0 y1 (씨앗 기준) · 수명 (s) · 끝 찾기 격자 (m)
  },
  // (배치 8) 물기 번짐 (분위기 — 카드에 안 씀): 뿌리가 자랄 때 흙 단면이 뿌리 끝 둘레부터 젖어 듦 (단면 셰이더 uniform 배열 ≤ 16점).
  //   n = 젖은 점 수 (≤ 16) · r = 점 반지름 [처음, 다 번진] (m) · grow = 처음 → 다 번질 때까지 (s) · follow = 자라는 끝을 따라가는 빠르기 (1/s)
  //   every = 점마다 가까운 끝을 다시 고르는 간격 (s) · jump = 이보다 먼 끝으로는 따라가지 않고 그 자리에 남겨 둠 (m) · fadeIn = 세기 0 → 1 (s)
  //   seedR = 씨앗 둘레 젖은 자국 반지름 [심을 때, 다 자랐을 때] (m) · dark = 젖은 흙 밝기 배 · tint = 젖은 흙 색 배 (푸르게) ·
  //   noise = 가장자리 들쭉날쭉 · edge = 번짐 경계가 시작하는 비율 (0..1, 작을수록 부드러움) · rim = 젖은 앞머리 더 어둡게
  wet: {
    n: 16, r: [0.1, 0.3], grow: 2.2, follow: 5, every: 0.3, jump: 0.35, fadeIn: 0.8,
    seedR: [0.35, 1.25], dark: 0.58, tint: [0.92, 0.97, 1.08], noise: 0.32, edge: 0.45, rim: 0.12,
  },
  // 봄비 (분위기, GPU)
  rain: { count: 1600, center: [0.5, 4, 3], box: [26, 15, 24], speed: 8, len: 0.55, slant: [0.06, 0.1], color: '#E4ECF2', opacity: 0.28 },
};
