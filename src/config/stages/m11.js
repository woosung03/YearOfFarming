// 11월 무대 수치 (stages/m11.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[11]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[11] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m11.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽.
export default {
  // 대표 구도 — 옛 밭 절반(관람자 쪽) 위 WFC 칸이 화면 가운데~왼쪽, 지평선 ≈ 화면 위 1/5 (design-overview §2-0 기준에서 높이만 올림:
  //   고랑 타일 무늬는 조금 내려다봐야 읽힘). 카메라 x = 시선 x
  camera: {
    position: [0.2, 5.9, 19.2], target: [0.2, 0.6, 1.0],
    orbit: { minDistance: 11, maxDistance: 30, minPolar: 0.85, maxPolar: 1.36, azimuth: 0.55 },
  },
  // 밤 하늘 (그 달 팔레트 남색보다 지평선을 조금 밝게 — 앙상한 나무 실루엣이 읽히게) · 달빛 = 키 빛
  sky: { top: '#060B1C', mid: '#132042', horizon: '#34436A' },
  fog: { fogNear: 34, fogFar: 210 },
  mood: { pastel: { amount: 0.08 } },     // 파스텔 분위기를 조금만 (밤이 밤으로 읽히게)
  light: { sunElev: 34, sunAzimuth: -0.55, intensity: 0.55, light: { hemi: 0.75, key: 1.9, rim: 1.1 } },
  keyColor: '#B9CCFF',                      // 달빛 (차가운 푸른 흰빛)
  moon: { dir: [0.139, 0.056, -0.989], dist: 600, size: 26, color: '#E8EEFF', halo: 130, haloColor: '#8FA6E0', haloOpacity: 0.32 },
  // WFC 칸 (주인공 자리 = 밭의 관람자 쪽 절반 가운데). 칸 = 정사각 cell m, 열 x0 + i·cell, 줄 z0 + j·cell (j 0 = 먼 쪽)
  area: { cols: 10, rows: 7, cell: 1.3, x0: -6.8, z0: 0.5 },
  // 옛 밭 (땅 height/tint 손질): 밭 전체 = 시든 옛 밭 (피드백 1라운드 사용자 2026-12-10 — 땅 이랑을 걷고 옛 이랑, 가장자리는 땅 밭 경계와 같게)
  old: {
    ridgeAmp: 0.07, ridgeSpacing: 1.3,      // 옛 이랑 (z 방향 줄 — 새 고랑과 결이 다름)
    soil: '#4A3F31', straw: '#857150', frost: '#C9D4E2', mix: 0.82, frostAmt: 0.42,
  },
  // 주 Wave Function Collapse (#42) — works/m11.js solveWFC 그대로 (타일 8개: 빈 칸·직선 2·굽은 4·교차, 변 고랑 비트 인접 제약 + AC-3)
  wfc: {
    weights: [1.6, 2.4, 2.8, 1.4, 1.4, 1.4, 1.4, 0.6],   // 빈 칸 · 직선 N-S · 직선 E-W · 굽은 NE ES SW WN · 교차
    seed: 1111,
    stepDt: 0.05,                           // 쟁기가 지나는 동안 칸 하나 결정 간격 (s)
    spreadDur: 3.4,                         // 쟁기가 끝난 뒤 나머지 칸 (엔트로피 낮은 칸부터 — 갈아엎은 열에서 옆으로 번짐)
  },
  // 고랑 타일 = 입체 흙 둔덕 (격자 선 없음 — 변 가운데로 이어지는 능선 + 칸 경계에서 높이 0, 흙덩이 요철은 월드 좌표 노이즈)
  tile: {
    seg: 12,                                // 칸 하나 격자 (seg × seg)
    height: 0.38, halfW: 0.26, sharp: 1.3,  // 능선 높이 (m) · 반폭 (칸 비율) · 봉우리 모양
    clod: 0.07, clodScale: 2.6,             // 흙덩이 요철 (m) · 크기 (1/m)
    rise: 0.75,                             // 솟는 시간 (s, easeOutBack)
    lift: 0.04,                             // 새 흙 바닥을 옛 땅 위로 (m)
    cap: 0.32,                              // 아직 안 정해진 이웃 쪽 능선 끝을 둥글게 줄이는 폭 (칸 비율) — 이웃이 정해지면 이어짐
    ragged: 0.16,                           // 정해진 칸 가장자리 들쭉날쭉 (칸 비율, 안 정해진 이웃 쪽만)
    soil: '#46321F', ridge: '#6E5136', emissive: '#24180F',   // 갓 뒤집은 흙 · 능선 꼭대기 · 밤에도 읽히는 약한 자체 빛
    flash: '#FFB574', flashDur: 0.45, flashAmt: 0.32,         // 결정 순간 따뜻한 빛 (블룸 문턱 아래 — 흰 얼룩 금지)
  },
  // 쟁기 (m11_plow.glb 길이 2.5 m, 원점 = 술바닥 밑, 진행 +X) — 칸 열 passes를 따라 왕복(첫 줄 = 관람자 쪽에서 멀어짐), 나머지 열은 WFC가 채움
  plow: {
    scale: 1.25,
    passes: [1, 4, 7],                      // 갈아엎는 열 번호 (0 = 왼쪽)
    margin: 0.8,                            // 칸 밖으로 나갔다 도는 거리 (m)
    speed: 4.2, turnSpeed: 3.0,             // 갈아엎을 때 · 돌 때 (m/s, 타임랩스)
    park: 0.0,                              // 출발 전 첫 줄 시작보다 이만큼 앞(관람자 쪽) (m) — 0 = 화면 안 왼쪽 아래
    turn: 0.3,                              // 모서리 방향 섞기 반폭 (s)
    bob: 0.02,
    lamp: { color: '#FFC27A', intensity: 7, distance: 11, decay: 1.6, y: 2.1, back: -0.4 },   // 쟁기 손잡이 쪽 등불 (밤의 초점)
    glow: { color: '#FFCF8A', size: 1.1, opacity: 0.32 },
  },
  // 옛 작물 (m11_oldcrop.glb 높이 1.13 m) — 밭 전체 옛 이랑 꼭대기에 줄지어 = 옛 프로젝트의 정돈된 줄. 보조 Voronoi 조각 = 효과
  //   갈라짐 = 가장 먼저 닿는 쟁기 줄에서 crackSpeed로 밭 전체에 퍼짐 → 칸 밖 옛 작물도 모두 흙으로 (사용자 2026-12-10 ★ 1A)
  crops: {
    rowGap: 1.3, gap: 0.85, jitter: 0.14,  // z 줄 간격 (= 칸, 옛 이랑 꼭대기) · 줄 안 간격 (m) · 흔들림
    edge: 0.3, edgeKeep: 0.35,              // 밭 마스크 이 값 아래는 안 심음 · 가장자리(마스크 edge → 1)에서 남기는 비율 edgeKeep → 1
    scale: [0.6, 0.82], lean: 0.2,          // 낮게 — 앞줄이 뒤 칸을 가리지 않게
    shards: 6, breakDur: 1.3, jitterAt: 0.25,
    leftCrops: 0.22, leftShards: 0.5,       // 남는 조각을 가진 작물 비율 · 그 작물에서 끝내 남는 조각 비율 (아깝지만 버림)
    night: '#2A3550', nightGlow: 0.22, glow: '#FFCF94',
    toss: 0.4, tossOut: 1.8,
    crackSpeed: 4.0,                        // 쟁기 줄에서 갈라짐이 퍼지는 빠르기 (m/s)
  },
  sparkle: { size: 0.22, color: '#FFE6BE', opacity: 0.5, hold: 2.4, fade: 1.6 },
  dust: { perM: 9, y: 0.25, spread: 0.2, up: 1.4, side: 1.0, back: 0.8, drag: 1.8, fall: 0.3, life: 1.4, size: 0.09, color: '#9C8670', opacity: 0.5 },
  // MAY 서리 반짝임 (옛 밭 위 — 그 칸이 정해지면 꺼짐)
  frost: { count: 1400, size: 0.05, color: '#DCE8FF', opacity: 0.5, speed: 1.6, sharp: 14 },
};
