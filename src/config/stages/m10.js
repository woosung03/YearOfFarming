// 10월 무대 수치 (stages/m10.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[10]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[10] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m10.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽.
// 재사용 원천 = works/m10.js (config.w10) — Boids 격자 버킷·Easing·낙엽 셰이더. 와이어 상자 → 단단한 나무 상자 + 빈 캔버스 면.
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 0.92, con: 1.04, lift: 0.01, gain: 1.02, shadow: '#4A3A6E', highlight: '#F0A878', split: 0.14 },
  // 대표 구도 (착지) — 구도 기준(design-overview §2-0)에서 출발: 작업대 + 상자 탑 ≈ 화면 높이 1/2, 가운데~왼쪽
  camera: {
    position: [1.0, 3.9, 12.2], target: [1.0, 2.5, -1.2],
    orbit: { minDistance: 7, maxDistance: 22, minPolar: 0.95, maxPolar: 1.45, azimuth: 0.55 },
  },
  // 멈춘 작업대 (models/m10_workbench.glb — 500 tris, 2.35 × 1.24 × 1.63 m, Origin = 바닥 중심, 앞 = +Z, 빈 노드 m10_light)
  bench: { at: [0, 0.4], scale: 1.25, clearR: 2.3 },
  // 해 방위 (createLights sunAzimuth, 공용 −0.7 = 왼쪽 뒤) → 왼쪽 앞에서 낮게: 상자 캔버스 면·작업대 앞면이 노을빛을 받음
  //   (역광이면 캔버스 면이 회색 덩어리로 보임 — 첫 스크린샷 진단). 그림자는 탑 뒤 오른쪽으로
  sun: { sunAzimuth: -2.25 },
  // 그려지지 않은 에셋 상자 탑 (작업대 뒤) — 기둥 [dx, dz, 무게]: 무게가 큰 기둥일수록 높이 쌓임 (가운데가 솟은 탑)
  tower: {
    at: [0.15, -2.5], clearR: 3.0,
    columns: [
      [0, 0, 1.0], [-0.95, 0.15, 0.72], [0.9, -0.1, 0.78], [0.1, -0.95, 0.7],
      [-0.75, -0.85, 0.5], [0.85, 0.85, 0.42], [-0.35, 0.95, 0.38], [1.55, -0.9, 0.3], [-1.6, -0.6, 0.28],
    ],
    size: [0.58, 0.86],     // 상자 한 변 (m)
    flat: 0.82,             // 키 = 한 변 × 이 값
    jitter: 0.1, yaw: 0.35, // 쌓일 때 어긋남 (m, rad)
    start: 46, max: 76,     // 처음 상자 수 · 최대 (그 뒤로는 안 늘어남 — 탑 꼭대기가 화면 위를 넘지 않게)
    addEvery: 3.0,          // 이 초마다 하나 위에 내려앉음 (늘어나는 에셋 — 관람 중, 90 s 뒤 최대)
    dropH: 1.6, dropDur: 0.9,
    tremble: 0.05,          // 게이지 가득일 때 떨림 (m)
    trembleHz: 7,           // 떨림 빠르기 (Hz, 상자마다 위상 다른 사인 — 배치 7 b4: 무작위 → 사인)
  },
  // 이랑마다 작은 상자 더미 (피드백 1라운드, 사용자 2026-12-10 — 3월 "밭 새싹"처럼 밭 이랑에도 그 달 주인공): 이랑 꼭대기에 1~3개씩,
  //   같은 상자 InstancedMesh에 탑 앞 번호로 들어감(draw +0). 놓아줄 때 탑에서 바깥으로 물결처럼 떠올라 무리에 합류. 그루터기 층은 그대로
  piles: {
    count: 70, seed: 1017,
    boxes: [1, 3],          // 더미 하나에 상자 수
    size: [0.3, 0.46],      // 맨 아래 상자 한 변 (m) — 위로 갈수록 0.8배쯤
    minDist: 1.7,           // 더미 사이 최소 간격 (m)
    avoidCam: 4.5,          // 대표 구도 카메라에서 이 반지름(m, 수평) 안에는 두지 않음
    lane: [-1.6, 2.8, -1.0],   // 카메라 → 작업대 시선 길 (x0, x1, z 이상)에는 두지 않음 — 작업대를 가리지 않게
  },
  // 상자 모양 (Three.js 도형 — 나무 테두리 12개 + 빈 캔버스 면 상자 1개, 정점색): 한 변 1 기준
  crate: {
    frame: 0.11,            // 테두리 각재 굵기 (한 변 비율)
    wood: '#7A5232', canvas: '#F6F0E2',   // 배치 7 b4: 캔버스 #ECE4D2 → 더 밝게 (빈 면이 읽히게)
    tint: 0.08,             // 상자마다 밝기 흔들림
    edge: 0.6,              // 캔버스 면 가장자리(각재 옆) 밝기 배 — 면 테두리가 어두워 상자 모양이 읽힘
    edgeW: 0.12,            // 그 어두운 띠 폭 (한 변 비율)
    faceTint: 0.05,         // 면·각재마다 밝기 흔들림 (고정 해시)
    woodAO: 0.7,            // 아래 각재 밝기 배 (세로 각재 = 반쯤)
    glow: '#FFD98A', glowMax: 0.45,   // 게이지가 찰수록 emissive (블룸 문턱 아래)
    // 누르는 동안 진행 (배치 7 b4): 금빛이 땅 → 탑 꼭대기로 차오름. band = 차오르는 선 부드러움 (m) · rim = 선 바로 아래 더 밝게 · floor = 처음 세기 배
    fill: { band: 0.45, rim: 0.9, floor: 0.45 },
  },
  release: {
    hold: 3.0,              // [초안] 게이지가 차는 시간 (s)
    drain: 2.0,             // 손을 떼면 차오른 속도의 이 배로 빠짐
    stagger: 2.4,           // 위 상자부터 차례로 떠남 (아래일수록 늦게, s)
    launchUp: 4.5, launchOut: 1.6,    // 떠날 때 처음 속도 (m/s)
    pileAt: 0.8,            // 이랑 상자 더미가 떠나기 시작 (s, 놓아준 뒤)
    ripple: 6,              // 탑에서 바깥으로 번지는 빠르기 (m/s) — 17 m 끝 더미 ≈ 3.5 s 뒤
  },
  // Boids (#28 — 카드 알고리즘): 분리·정렬·응집 + 밭 위 한 바퀴(목표점) + 위쪽 힘. 이웃 = 격자 버킷(칸 = viewR)
  boids: {
    sep: 1.6, ali: 1.0, coh: 1.0, seek: 1.0, up: 0.02,
    sepR: 1.9, viewR: 5,    // 분리 반경, 이웃 반경 (m)
    maxSpeed: 9, maxForce: 12,        // m/s, m/s²
    floor: 1.8,             // 이 높이 아래로 내려가지 않게 (작업대 위)
    turn: 4,                // 나는 방향으로 도는 빠르기 (1/s)
    lap: { center: [-3, 7, -5], rx: 6.5, rz: 6, rise: 4, start: 0.6, dur: 11 },   // 한 바퀴 (easeInOutCubic, s) — 카드(오른쪽)를 피해 왼쪽으로
    scatter: { ease: 2.5, up: 0.9, sepMul: 2.2, spread: 1.6, fade: 3.5 },        // 한 바퀴 뒤 하늘로 흩어지며 작아짐
    ceiling: 26,            // 이 높이를 넘은 상자는 하늘로 떠난 것 (화면 위로 사라짐 — 빈 하늘을 오래 보지 않게)
  },
  // 놓아줄 때 하늘을 올려다보는 시점 (ctx.view) → 다 흩어진 뒤 작업대 빛으로 다가감
  view: {
    sky: { target: [-1.5, 8, -4], distance: 19, height: -1.2, dur: 2.6 },
    light: { distance: 5.2, height: 1.7, dur: 2.8 },
  },
  // 고요 (Easing — 분위기): 다 흩어지면 낙엽 바람이 smoothstep으로 floor까지 → lightAt 뒤 빛이 켜짐 → 도장
  calm: { dur: 4.5, floor: 0.06, lightAt: 1.2, lightIn: 1.5 },
  // 착지 변화 (피드백 2라운드, 사용자 2026-12-10 ★ → 피드백 3라운드 "단계로 하나씩 · 컨셉대로" ★): 착지 = 9월 끝(메마른 균열 땅) → onEnter 뒤 이 달로.
  //   컨셉 = 갈라진 것이 아물고 내려놓는 평온 — 조용하고 부드럽게. 땅색·하늘·안개 = 공용 buildStage intro (stage = 그 opts, 앞 달 = 9월) + 9월 무대 바램(tintFrom).
  //   균열 = 9월 TSP 균열(stages/m09/fx.js, CONFIG.stages[9].crack) 경로 전체. 아래 [a, b] = 그 단계의 k 구간. 변화 중 누르기 = skip
  intro: {
    stage: { dur: 9 },
    crack: [0, 0.26],         // ① 균열이 끝에서부터 밭 가운데로 아물어 닫힘
    crackCurve: 2.6,          //    남은 길이 = 전체 × (1 − 진행)^이 값 — 먼 끝(안 보이는 곳)은 빨리, 가까운 균열은 천천히
    crackTip: 30,             //    닫히는 끝이 이 길이(m) 동안 가늘어짐 (지퍼처럼)
    leaves: [0.2, 0.48],      // ② 낙엽이 하늘에서 흩날려 내려옴 (잎마다 차례 — leaves.arrive*)
    stubble: [0.36, 0.5],     // ③ 그루터기(땅 rows 층)가 솟음
    bench: [0.46, 0.62],      // ④ 작업대가 땅 아래에서 올라옴
    piles: [0.58, 0.78],      // ⑤ 이랑 상자 더미가 이랑에서 올라옴 (탑 쪽부터 바깥으로, 더미째)
    pileW: 0.1,               //    더미 하나가 올라오는 k 길이 (9 s 기준 ≈ 0.9 s)
    pileRise: 1.3,            //    처음 묻힌 깊이 (m) — 가장 높은 더미(3개)보다 깊게
    tower: [0.74, 1.0],       // ⑥ 탑 상자(처음 tower.start개)가 하늘에서 아래부터 떨어지듯 쌓임
    boxW: 0.07,               //    상자 하나가 내려앉는 k 길이 (≈ 0.6 s)
  },
  // 작업대 위 작은 빛 (빈 노드 m10_light 자리): 발광 구 + 가산 스프라이트(가까이 ≤ 0.25) + 점광(처음부터 0 → 셰이더 재컴파일 없음)
  light: { color: '#FFD98A', core: 0.06, emissive: 2.2, glow: 1.1, glowOpacity: 0.24, point: 2.4, pointDist: 4.5 },
  // 낙엽 (분위기): 셰이더가 시간 하나로 떨어뜨림 (CPU 0), 시간 속도 = 바람
  leaves: {
    seed: 1010, count: 64, r: 11, top: 6.5,
    avoidCam: 8,            // 대표 구도 카메라에서 이 반지름(m, 수평) 안에는 두지 않음 — 렌즈 앞 큰 잎 금지
    fall: 0.55, drift: 0.8, size: 0.2,
    arriveLift: 10, arriveStagger: 0.55,   // 착지 변화: 처음엔 이만큼(m) 위 하늘에 있다가 잎마다 차례로 흩날려 내려옴
    colors: ['#C8642A', '#A8432A', '#D89A3A', '#8A5A34'],
  },
};
