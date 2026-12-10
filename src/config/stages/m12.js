// 12월 무대 수치 (stages/m12.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[12]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[12] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m12.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽, 해 = −Z 지평선.
export default {
  // 대표 구도 — 눈 덮인 작은 밭(앞) + 작은 새 헛간(뒤) + 지평선 해. 지평선 ≈ 화면 위 1/4 (해가 보이게 3월보다 조금 덜 내려다봄)
  camera: {
    position: [0.6, 4.1, 13.6], target: [0.6, 1.0, -1.0],
    orbit: { minDistance: 8, maxDistance: 22, minPolar: 0.95, maxPolar: 1.45, azimuth: 0.5 },
  },
  // 하늘 3단 (해 진행 p 0 → 0.5 → 1): 남색 밤 → 분홍 새벽 → 금빛 아침. [천정, 가운데, 지평선]
  sky: {
    night: ['#0B1230', '#1E2A58', '#3A3B6C'],
    dawn: ['#23306A', '#8C6FA6', '#F2A6A0'],
    day: ['#5F86C8', '#EEC6A8', '#FFD98A'],
    pastel: 0.04,                           // 공용 파스텔 분위기를 아주 조금만 (CONFIG.stage.mood.pastel 색 쪽으로)
  },
  fog: { fogNear: 30, fogFar: 230 },
  // 해: 마우스 높이(ndc.y ndc[0] → ndc[1])가 진행 p 0 → 1 (부드럽게 따라감 follow 1/s). 원반은 지평선 근처(화면 안), 빛은 더 높이
  sun: {
    ndc: [-0.6, 0.65], follow: 2.4,
    az: -0.22,                              // 정면(−Z)에서 왼쪽으로 (rad) — 헛간(오른쪽)·카드에 가리지 않게
    elev: [-3.5, 5.0], dist: 420,           // 원반 고도 (°) · 거리 (m)
    lightElev: [8, 24],                     // 키 빛 고도 (°) — 그림자가 관람자 쪽으로 길게
    size: 24, halo: 120, rays: 105, color: '#FFF1CC', glow: '#FFC98A',
    keyColor: ['#7F98F2', '#FFB4A0', '#FFEAD0'], key: [0.85, 1.1, 1.5],
    hemiColor: ['#8C9CDC', '#FFF2E2'],     // 반구 빛 윗색 밤 → 아침
    hemi: [0.7, 0.8, 0.9], rim: [0.6, 0.8, 0.9],
    hemiGround: '#5C6684',                  // 반구 빛 아래색 = 눈에 비친 푸른 빛 (공용 기본 갈색 대신)
  },
  light: { sunElev: 10, sunAzimuth: -0.22, intensity: 1, light: { hemi: 0.8, key: 1, rim: 0.8 } },
  // 작은 새 밭 (직사각, 반응확산 격자 = 이 안): 가운데 (cx, cz) · 반폭 hw(x) · 반깊이 hd(z)
  plot: {
    cx: -0.6, cz: 2.2, hw: 4.4, hd: 2.8,
    raise: 0.1, flatten: 1.6,               // 밭 바닥을 둘레 눈보다 조금 높게 (m) · 둘레를 평평하게 펴는 폭 (m)
    soil: '#3A2B21', wetSoil: '#2A1F18',
    board: { h: 0.28, t: 0.14, color: '#6E4C33', post: 0.18, postH: 0.46, snow: '#F2F5FA', snowT: 0.07 },
  },
  // 작은 새 헛간 = 허브 헛간 glb(barn.glb 본체)를 작게 (사용자 2026-12-10 ★ 승인). 앞 박공(문)이 관람자 쪽(+Z)
  barn: {
    x: 3.6, z: -5.4, yaw: 3.0, scale: 0.4,
    hide: ['barn_crates', 'barn_lock', 'barn_leaves', 'barn_planks_loose', 'barn_blueprint', 'barn_new'],
    red: '#A8322A',
    window: '#FFD08A', windowGlow: [0.05, 1.5],   // 새 헛간 창에 첫 햇빛 (해 진행 0 → 1)
    doorGlow: 0.0,
  },
  // 주 Reaction-Diffusion (#11, Gray-Scott) — GPU 핑퐁 렌더 타깃 (밭 = 격자 nx × nz, 칸 ≈ 5.5 cm)
  //   U' = U + du∇²U − UV² + F(1−U) · V' = V + dv∇²V + UV² − (F+k)V (dt 1, 9점 라플라시안, 테두리 = no-flux)
  //   F 0.03 · k 0.057 = 미로(줄) 무늬. 녹음 M += gain·m(V) − refreeze·(1 − m(V)) (m(V) = V vLo..vHi → 0..1):
  //   반응이 머무는 줄은 녹고, 번지는 앞이 스쳐 간 칸은 다시 얼어 → 눈이 미로 무늬대로 녹음. M ≥ melted = 녹은 칸(굳음)
  //   녹은 비율 ≥ done(미로가 밭을 거의 채움, 포화 ≈ 0.44) → 남은 눈 줄이 녹은 이웃부터 걷힘(sweep)
  //   해 진행 p → 초당 단계 steps[0] → steps[1] (실질 진행 속도). 밤엔 거의 멈춤
  rd: {
    nx: 160, nz: 102,
    du: 1.0, dv: 0.5, kill: 0.057, feed: [0.029, 0.031],
    steps: [3, 110], maxPerFrame: 12,
    seed: { w: [1.5, 5.5], gap: 0.42, scale: 9 },   // 처음 녹는 띠: 폭 (칸) · 끊김 문턱 · 잡음 크기 (칸)
    gain: 0.006, refreeze: 0.006,
    vLo: 0.2, vHi: 0.35, melted: 0.5, done: 0.38,
    readEvery: 0.3, reduce: 8,              // 녹은 비율 읽기 간격 (s) · 축소 블록 (칸)
    thawRate: 14, sweep: 2.8,               // 다 녹은 뒤 남은 눈 줄이 걷히는 단계/s · 시간 (s)
  },
  // 눈 덮개 (밭 안 한 장 — 녹음 텍스처로 낮아지고 뚫림, 경계 = 젖은 물기, 반응 앞(V) = 새벽빛)
  snow: {
    seg: [140, 90], thick: 0.2, lift: 0.02,
    color: '#EEF3FA', roughness: 0.82,
    rim: 0.22, wet: '#53627A', wetRough: 0.25,
    front: ['#A9BCFF', '#FFB8A0'], frontAmt: 0.6,   // 반응이 번지는 자리 (V) 물듦 밤(달빛) → 새벽빛 — 무늬가 눈 위로 번지는 게 보이게
    drift: 0.035,                           // 바람에 쌓인 잔물결 높이 (m) — 평평한 판으로 보이지 않게
    nightColor: '#2A3A66', nightGlow: 0.35, // 밤 눈 = 달빛 푸른 기 (해가 오르면 꺼짐)
  },
  // 새싹 = 3월 새싹 모델(m03_sprout, 떡잎 둘 + 본잎 눈 모양으로 굳힘) — 녹은 칸에서 돋음
  sprouts: {
    dx: 0.36, dz: 0.56, jitter: 0.07, inset: 0.25, clear: 0.85,   // clear = 가운데 씨앗 자리 비움 반지름 (m)
    scale: [0.55, 0.75], grow: 1.3, emissive: 0.1, tip: '#FFE2A0', tipGlow: 0.6,
  },
  // 보조 Shape Morphing (효과): 새싹 끝 빛 점 → 3월 씨앗(m03_seed 표면 점) 모양 → 밭 가운데 심김
  gather: {
    perSprout: 4, times: [2.8, 4.4, 6.0], stagger: 1.0,   // 새싹마다 점 · 모임 · 내려앉기 시작 · 심김 (s) · 점마다 늦음 (s)
    hoverY: 3.0, big: 7.0, plant: 2.2, bury: 0.3, arc: 1.4,
    tipSize: 0.11, tipColor: '#FFD27A', tipOpacity: 0.5,
    halo: 1.8, haloColor: '#FFDDA0', haloOpacity: 0.22, gatherHalo: 3.4,
    seedGlow: [0.12, 0.22],                 // 심긴 씨앗 emissive (기본 + 박동) — 블룸 문턱 아래, 씨앗 모양이 보이게
  },
  // MAY 눈밭 반짝임 (둘레 눈 — 해가 오르면 밝게)
  glitter: { count: 900, plot: 260, r: 16, size: 0.05, opacity: 0.5, night: '#B8C8FF', day: '#FFE8C0' },
};
