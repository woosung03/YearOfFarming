// 11월 무대 수치 (stages/m11.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[11]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[11] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m11.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽.
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 0.8, con: 1.04, lift: 0.025, gain: 1.03, shadow: '#2A3A6A', highlight: '#C8D8F0', split: 0.14 },
  // 대표 구도 — 옛 밭 절반(관람자 쪽) 위 WFC 칸이 화면 가운데~왼쪽, 지평선 ≈ 화면 위 1/5 (design-overview §2-0 기준에서 높이만 올림:
  //   고랑 타일 무늬는 조금 내려다봐야 읽힘). 카메라 x = 시선 x
  //   배치 7 b2: 19 m → 13 m로 다가감 (고랑 타일·쟁기가 주인공 크기), 내려다봄 ≈ 16° 그대로 → 지평선·달 유지.
  //   x 1.4 = 칸(x −6.8..6.2)이 카드(오른쪽 31 %) 왼쪽에 들어오게
  camera: {
    position: [1.4, 4.0, 17.3], target: [1.4, 0.4, 4.8],
    orbit: { minDistance: 8, maxDistance: 26, minPolar: 0.85, maxPolar: 1.36, azimuth: 0.55 },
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
    pre: 5.5,                               // 배치 7 b2: 착지 변화 끝(stages.plowPre)에 첫 줄을 이 칸 수만큼 미리 갈아 둠 → 착지 화면에 정해진 칸 6 (솟음 끝 4)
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
    shadowR: 11,                            // 배치 7 b2: 시선(camera.target)에서 이 반지름(m) 안 작물만 그림자 (뒤 줄은 그림자 없이 — tri 예산)
  },
  sparkle: { size: 0.22, color: '#FFE6BE', opacity: 0.5, hold: 2.4, fade: 1.6 },
  dust: { perM: 9, y: 0.25, spread: 0.2, up: 1.4, side: 1.0, back: 0.8, drag: 1.8, fall: 0.3, life: 1.4, size: 0.09, color: '#9C8670', opacity: 0.5 },
  // MAY 서리 반짝임 (옛 밭 위 — 그 칸이 정해지면 꺼짐)
  frost: { count: 1400, size: 0.05, color: '#DCE8FF', opacity: 0.5, speed: 1.6, sharp: 14 },
  // 피드백 2라운드 (사용자 2026-12-10 ★): 착지 = 10월 끝(상자 더미 놓인 밭·오후 햇빛) → onEnter 뒤 dur초(buildStage intro)에 이 달.
  //   하늘·안개 색·땅색 = 공용 intro가 섞음, 나머지(빛·안개 거리·작물·상자·서리 반짝임·달·쟁기·먼 나무 단풍)는 무대가 intro.k로.
  //   변화 중 클릭은 무시 (★ 4A), 안내 = hint → 끝나면 카드 안내
  //   피드백 3라운드 (사용자 2026-12-10 ★): 착지 = 10월 끝(상자는 날아가고 빈 밭, 작업대 위 작은 빛) · 변화는 단계로 하나씩 9 s ·
  //   새로 생기는 것 = 올라옴·들어옴, 없어지는 것 = 꺼짐·떨어짐·덮임·가라앉음 (유령 페이드 없음) · 변화 중 클릭 = 바로 이 달(skip, ★ 3A)
  intro: {
    from: 10, dur: 9,
    hint: '서리가 내립니다…',               // [초안 — 톤은 design-ui]
    light: { sunAzimuth: -2.25 },          // 10월 무대 해 방위 (stages/m10 createLights opts와 같게 — 노을빛이 왼쪽 앞에서)
    // 10월 밭 땅색 (tintFrom): 11월 옛 이랑 결 위에 10월 흙(이랑 골 어둡게 shade) + 이랑 꼭대기 그루터기 빛 stubble
    field: { soil: '#6B5640', straw: '#C8A868', shade: 0.25, stubble: 0.45, mix: 0.9 },
    // 옛 작물: 착지 = 덜 시든 황금빛(부품 재질 이름별 색과 amt만큼 섞음)·조금 크고(tall) 꼿꼿(upright, 이삭 쪽 숙임을 m만큼 폄) → 서리 단계에 시듦
    crops: { colors: { m11_stalk: '#C2A35C', m11_leaf: '#9A8E4A', m11_ear: '#D2A848' }, amt: 0.7, tall: 0.12, upright: 0.16 },
    // 단계 = 변화 raw 구간 (0..1 = dur초, 지연 CONFIG.stage.intro.delay 뒤) — 한 번에 하나씩, 경계에서만 조금 겹침 (피드백 3라운드 ★)
    //   하늘·안개 색·땅색은 공용 intro가 k 하나로 섞음 → 무대가 같은 값을 단계 곡선으로 덮어씀 (하늘 = night, 땅색 = frost)
    stages: {
      lightOff: [0.05, 0.08],               // ① 작업대 빛이 툭 꺼짐 (결심 — 단호하게) → 잠깐 머무름
      leaves: [0.11, 0.3],                  // ② 찬바람에 단풍이 떨어져 한쪽으로 쓸려 감 (잎은 이 뒤 ≈ 2 s 동안 마저 내려앉음)
      night: [0.3, 0.5],                    // ③ 해가 지고 밤: 하늘·빛·안개 거리
      moon: [0.34, 0.56],                   //    달이 언덕 뒤에서 떠오름
      frost: [0.5, 0.68],                   // ④ 서리: 땅색(10월 → 11월 서리 낀 옛 밭)·작물 시듦·서리 반짝임·작업대 하얗게·떨어진 잎 덮임
      sink: [0.68, 0.79],                   // ⑤ 작업대가 땅속으로 가라앉음 (걷어 냄)
      plow: [0.76, 0.9],                    // ⑥ 쟁기가 왼쪽 밖에서 들어와 돌아섬
      plowPre: [0.9, 1.0],                  //    그대로 첫 줄을 plow.pre칸 갈아 들어감 (배치 7 b2 — 착지 화면에 정해진 칸)
      lamp: [0.88, 1.0],                    //    등불이 켜짐
    },
    moonRise: 0.09,                        // 달이 떠오르는 높이 (거리 비율 — 언덕 뒤에서 시작)
    // 10월 작업대 대역 (★ 4A): 10월과 같은 glb·자리·배율 (CONFIG.stages[10].bench) + 작은 빛(CONFIG.stages[10].light 그대로)
    //   clear = 둘레 옛 작물 비움 (반폭 x, z m) · frost = 서리 덮임 색·양 · sink = 가라앉는 깊이 (m)·기울기 (rad)
    bench: { clear: [1.9, 1.3], frost: '#DCE6F2', frostAmt: 0.85, frostNoise: 2.4, sink: 2.4, tilt: 0.07, flicker: 0.4 },
    // 쟁기 등장 (★ 2A): ⑥ 구간에 화면 왼쪽 밖 직선 run m → 반지름 r 사분원으로 돌아 출발 자리(첫 줄 관람자 쪽 끝)에
    plow: { r: 1.5, run: 6 },
    // MAY 먼 앙상한 나무 위 10월 단풍 덮개 (땅 나무 인스턴스 자리 — 덮개 반지름 = 키 × size, 가지 밑동에서 키 × up 위) →
    //   ② 구간에 나무마다 늦게(spread) 작아지며 잎 perTree장이 떨어져 바람(wind m/s)에 쓸려 감 — 잎 = Points 1개(GPU, 크기 leaf m),
    //   떨어지는 빠르기 fall m/s · 나풀거림 flutter m · 땅에 앉은 잎은 ④에 서리에 덮여 납작해짐 · 밤 밝기 night
    leaves: {
      colors: ['#D2642A', '#B8432A', '#E09A3A', '#A8552A'], size: 0.36, up: 0.25, spread: 0.45,
      perTree: 28, leaf: [0.45, 0.8], fall: 2.6, wind: [-5.5, 1.4], flutter: 1.1, light: 0.85, night: 0.32, cover: '#8E9AAE',
    },
  },
};
