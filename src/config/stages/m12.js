// 12월 무대 수치 (stages/m12.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[12]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[12] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m12.md §C안 무대 + §배치 6 구현 + §피드백 1라운드 (사용자 2026-12-10 — 폭설 → 클릭 → 녹음 → 3월 새싹 → 잦아듦).
// 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽, 해 = −Z 지평선.
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 0.95, con: 1.03, lift: 0.01, gain: 1.0, shadow: '#6070A0', highlight: '#FFD9A8', split: 0.12 },
  // 대표 구도 — 눈 덮인 작은 밭(앞) + 작은 새 헛간(뒤, 폭설 속 실루엣) + 지평선. 지평선 ≈ 화면 위 1/4
  camera: {
    position: [0.6, 4.1, 13.6], target: [0.6, 1.0, -1.0],
    orbit: { minDistance: 8, maxDistance: 22, minPolar: 0.95, maxPolar: 1.45, azimuth: 0.5 },
  },
  // 하늘 3단 (잦아듦 진행 c 0 → 0.5 → 1): 폭설 → 분홍 새벽 → 빛. [천정, 가운데, 지평선]
  sky: {
    storm: ['#090C12', '#161B25', '#2B313D'],
    dawn: ['#25316A', '#8C6FA6', '#F2A6A0'],
    light: ['#5274B4', '#E9B8AC', '#F8CDA6'],
    pastel: 0.04,                           // 공용 파스텔 분위기를 아주 조금만 (CONFIG.stage.mood.pastel 색 쪽으로)
  },
  // 안개 [near, far] 폭설 → 잦아든 뒤 (헛간 ≈ 카메라에서 19 m = 폭설에선 실루엣만)
  fog: { storm: [1.5, 26], calm: [30, 230] },
  vignette: [0.62, 0.38],                   // 후처리 비네트 세기 폭설 → 잦아든 뒤 (세상이 닫히는 느낌)
  // 해 (잦아든 뒤에만 보임): 원반은 지평선 근처(화면 안), 정면에서 왼쪽 0.22 rad (헛간·카드에 안 가림)
  sun: {
    az: -0.22,
    elev: [-3.5, 4.0], dist: 420,           // 원반 고도 (°) 폭설 → 빛
    lightElev: [34, 14],                    // 키 빛 고도 (°) — 폭설 = 높고 흐린 빛, 빛 = 낮게 길게
    size: 24, halo: 120, rays: 105, color: '#FFF1CC', glow: '#FFC98A',
    keyColor: ['#77849E', '#FFB4A0', '#FFE6CC'], key: [0.38, 1.05, 1.45],
    hemiColor: ['#8A93AC', '#FFF2E2'],     // 반구 빛 윗색 폭설 → 빛
    hemi: [0.8, 0.85, 0.95], rim: [0.25, 0.7, 0.9],
    hemiGround: '#5C6684',                  // 반구 빛 아래색 = 눈에 비친 푸른 빛 (공용 기본 갈색 대신)
  },
  light: { sunElev: 34, sunAzimuth: -0.22, intensity: 1, light: { hemi: 0.8, key: 1, rim: 0.8 } },
  // 작은 새 밭 (직사각, 반응확산 격자 = 이 안): 가운데 (cx, cz) · 반폭 hw(x) · 반깊이 hd(z)
  plot: {
    cx: -0.6, cz: 2.2, hw: 4.4, hd: 2.8,
    // 배치 12 (사용자 2026-12-12 피드백 "새싹이 심어지는 화단 없애 그냥 땅에서 자라게 하자"): 판자 틀·흙빛 밭 없앰 → 둘레와 같은 평평한 눈땅.
    //   raise 0.1 → 0 (돋움 없음, soilY = 이 값) · 펴기는 그대로 (눈 덮개·반응확산 격자가 평평한 땅 위에)
    raise: 0, flatten: 1.6,                 // 밭 자리 높이 (m) · 둘레를 평평하게 펴는 폭 (m)
    // 배치 12: 눈 덮개 밑 맨땅 = 이 달 땅 흙색 (land.months[12].soil) — 녹은 자리에서만 보임. 덮개 가장자리에서 inset m 안쪽부터
    //   fade m에 걸쳐 들쭉날쭉(wobble m) 짙어짐 → 사각 흙 밭으로 안 읽힘 · amount = 섞는 양 · patch = 얼룩 색 섞음
    bare: { inset: 0.75, fade: 0.9, wobble: 0.35, amount: 0.9, patch: 0.35 },
    inset: 0.45,                            // 클릭 자리를 밭 안으로 당길 때 테두리에서 띄우는 거리 (m)
  },
  // 작은 새 헛간 = 허브 헛간 glb(barn.glb 본체)를 작게 (사용자 2026-12-10 ★ 승인). 앞 박공(문)이 관람자 쪽(+Z) — 폭설 속 실루엣
  barn: {
    // 배치 7 b3: 폭설 속에서 읽히게 (안개는 그대로, 구도로 택함) — 3.6, −5.4, 0.4 → 조금 앞·왼쪽(카드에서 멀리)·크게.
    //   앞면이 밭 뒤 가장자리 뒤 ≈ 0.7 m (배치 12 판자 틀 없앰). 잦아든 뒤 해(뒤쪽)가 지붕 그림자를 밭 오른쪽 뒤로 드리움 (이전에도 끝이 닿았음)
    x: 3.0, z: -4.8, yaw: 3.0, scale: 0.5,
    hide: ['barn_crates', 'barn_lock', 'barn_leaves', 'barn_planks_loose', 'barn_blueprint', 'barn_new'],
    red: '#A8322A',
    window: '#FFD08A', windowGlow: [0.0, 1.5],   // 창 불빛 (잦아듦 진행 0 → 1)
    // 피드백 3라운드 (★ 1A): 착지부터 그 자리에 어두운 실루엣 — 재질 밝기 × dark (빨강이 안 보이게), 잦아들 때 1로(붉은 헛간).
    //   착지 변화 ④에 윗면(지붕·처마·창턱)부터 눈 snow가 쌓여 흰 윤곽 (월드 좌표 값 노이즈 snowNoise 1/m)
    dark: 0.2, haze: 0.6, hazeShade: 0.42, snow: '#E6ECF4', snowNoise: 2.2,   // haze = 착지 실루엣을 (안개색 × hazeShade = 밤 어둠색)에 묻는 양 (② 안개가 짙어지며 0으로)
    // 배치 8 확인 과제 (11월 칸 20×15 = x −12.2..13.8, z −9.9..9.6로 넓어져 헛간 발자국이 옛 고랑 타일 한가운데): 착지 11월 고랑(능선 ≤ 0.38 + 흙덩이 0.07 m)이
    //   헛간 벽으로 그대로 파고들어 보임 → 12월 쪽 타일 정점만 고침 (m11 동결). 벽(glb 단위 반폭 wall = 창 x 4.5 · 문 z 6.0) 안 = 숨김(결정 시각 ∞ → 버려짐),
    //   벽 밖 pad m부터 fade m 동안 능선이 0 → 1로 살아남 (헛간 둘레 밟아 다진 흙), 흙덩이는 clod배부터
    apron: { wall: [4.5, 6.0], pad: 0.12, fade: 1.6, clod: 0.35 },
    // 배치 8: 창 불빛이 켜질 때 눈 위 따뜻한 빛 웅덩이 (데칼 1장 — 헛간 옆 땅 위 격자 메시, 셰이더가 창 셋 아래 빛 자국 + 벽 가 은은한 빛).
    //   (사용자 2026-12-12 ★ 확정 — 옆벽) side = glb 옆벽 (+1 = 창 0~2가 있는 +x 벽 → 월드에선 왼쪽 = 밭 쪽, 대표 구도에서 거의 옆으로 보이는 벽이라 그 앞 눈이 보임)
    //   len = 벽 따라 길이 (m) · out = 벽에서 밖으로 (m) · win = 창 가운데 (glb z) · winHalf = 창 반폭 (m, 월드) · spread = 멀어질수록 퍼짐
    //   peak = 빛 자국 [밝아지기 끝, 옅어지기 시작] (벽 0 → 끝 1 비율) · wall = 벽 밑 은은한 빛
    //   amt = 창 불빛이 다 켜졌을 때 세기 (가산 — 블룸 문턱 아래) · seg = 격자 (땅 높이 따라)
    pool: {
      side: 1, len: 6.2, out: 2.8, lift: 0.03, seg: [24, 10],
      win: [3.6, 0, -3.6], winHalf: 0.38, spread: 1.6, peak: [0.12, 0.42],
      color: '#FFB46A', amt: 0.62, wall: 0.35, fogK: 1.0,
    },
  },
  // 폭설 = GPU 눈발 (Points 하나 — 카메라 앞 상자 안에서 감싸 돎, CPU = 유니폼 몇 개). 눈송이 굵고 빠르게 비스듬히
  snowfall: {
    count: 9000, box: [34, 16, 34], ahead: 8,   // 상자 (m) · 상자 가운데를 시선 방향으로 (m)
    fall: 7.5, wind: [5.0, 1.6], gust: 0.35,    // 떨어지는 빠르기 · 바람 (x, z) m/s · 돌풍 세기 (배율 흔들림)
    swirl: 1.6,                                 // 눈송이마다 다른 방향 흩날림 (m/s) — 비처럼 나란한 줄이 되지 않게
    size: [0.05, 0.13], color: '#E6ECF5', opacity: 0.85, near: 1.1,
    blur: 0.011,                                // 짧은 꼬리 = 이 시간 동안 지나간 거리 (s) — 빠르게 비스듬히 내리는 게 정지 화면에서도 읽히게
    calmKeep: 0.12, calmSpeed: 0.22,            // 잦아든 뒤 남는 눈송이 비율 · 빠르기 배율
    startSpeed: 0.45,                           // 착지 변화 중 눈발이 막 시작할 때 빠르기 배율 (→ 1) — 피드백 2라운드
  },
  // 눈이 쌓여 감 (착지부터 클릭까지): 눈 덮개 두께 (m) — dur초에 걸쳐
  pile: { thick: [0.12, 0.3], dur: 40 },   // 배치 12: 판자 눈 모자 배율(cap) 삭제 (판자 틀 없앰)
  // 주 Reaction-Diffusion (#11, Gray-Scott) — GPU 핑퐁 렌더 타깃 (밭 = 격자 nx × nz, 칸 ≈ 5.5 cm)
  //   U' = U + du∇²U − UV² + F(1−U) · V' = V + dv∇²V + UV² − (F+k)V (dt 1, 9점 라플라시안, 테두리 = no-flux)
  //   F 0.03 · k 0.057 = 미로(줄) 무늬. 클릭 자리에 V 얼룩 하나 → 거기서 번짐. 녹음 M += gain·m(V) − refreeze·(1 − m(V))
  //   (m(V) = V vLo..vHi → 0..1): 반응이 머무는 줄은 녹고, 번지는 앞이 스쳐 간 칸은 다시 얼어 → 눈이 미로 무늬대로 녹음
  //   M ≥ melted = 녹은 칸(굳음). 녹은 비율 ≥ done → 눈이 잦아듦. 도장 뒤 runAfter초 더 번지다 멈춤
  rd: {
    nx: 160, nz: 102,
    du: 1.0, dv: 0.5, kill: 0.057, feed: 0.03,
    steps: 300, maxPerFrame: 12,            // 초당 단계 · 프레임당 최대
    seedR: 0.34, meltR: 0.26,               // 클릭 자리 V 얼룩 반지름 · 바로 녹는 자리 반지름 (m, 가장자리 들쭉날쭉)
    seedGrow: 0.6,                          // 배치 10: 녹는 자리가 0 → meltR로 넓어지는 시간 (s — 클릭 순간 구멍이 한 번에 뚫리지 않게)
    gain: 0.006, refreeze: 0.006,
    vLo: 0.2, vHi: 0.35, melted: 0.5, done: 0.2,
    readEvery: 0.3, reduce: 8,              // 녹은 비율 읽기 간격 (s) · 축소 블록 (칸)
    runAfter: 25,
  },
  // 눈 덮개 (밭 안 한 장 — 녹음 텍스처로 낮아지고 뚫림, 경계 = 젖은 물기, 반응 앞(V) = 물듦)
  snow: {
    seg: [140, 90], lift: 0.02,
    color: '#EEF3FA', roughness: 0.82,
    rim: 0.22, wet: '#53627A', wetRough: 0.25,
    front: ['#A9BCFF', '#FFB8A0'], frontAmt: 0.6,   // 반응이 번지는 자리 (V) 물듦 폭설(차가운 빛) → 새벽빛 — 무늬가 눈 위로 번지는 게 보이게
    drift: 0.035,                           // 바람에 쌓인 잔물결 높이 (m) — 평평한 판으로 보이지 않게
    stormColor: '#2A3A66', stormGlow: 0.3,  // 폭설 속 눈 = 푸른 기 (잦아들면 꺼짐)
    // 배치 12 (사용자 2026-12-12 피드백 — 판자 틀 없앰): 덮개 가장자리 edge m 동안 두께가 0으로 줄고 sink m 땅 아래로 파고듦
    //   (틀이 가리던 판 옆면·뜬 틈 없이 둘레 눈땅에 이어짐) · wobble = 가장자리 들쭉날쭉 (m)
    edge: { w: 0.7, sink: 0.05, wobble: 0.25 },
  },
  // 3월 새싹 모델(m03_sprout, Shape Key 닫힌 눈 → stage1 떡잎 펼침 → stage2 떡잎 둘 + 본잎 눈) — 3월과 같은 자람 곡선(진행 0..grow[1])
  sproutCurve: { open: [1.2, 2.6], grow: [2.6, 4.0] },
  // 큰 새싹 (클릭 자리에서 튀어나옴)
  hero: {
    scale: 2.0, delay: 0.5, dur: 4.2, sink: 0.22, emissive: 0.16, pop: 1.2,   // 배율 · 클릭 뒤 시작 (s) · 자람 시간 (s) · 눈 속에서 올라오는 깊이 (m) · easeOutBack 세기
    clear: 0.55,                            // 둘레 작은 새싹 비움 반지름 (m)
    halo: 1.4, haloColor: '#FFDDA0', haloOpacity: [0.55, 0.16],   // 튀어나올 때 빛무리 (번쩍 → 남는 빛)
  },
  // 작은 새싹 (녹은 칸에서 같은 모델·같은 자람 곡선으로, GPU)
  sprouts: {
    dx: 0.36, dz: 0.56, jitter: 0.07, inset: 0.25,
    scale: [0.55, 0.75], grow: 2.4, sink: 0.06, emissive: 0.1, tip: '#FFE2A0', tipGlow: 0.6,
  },
  // 배치 8: 녹은 자리 새싹이 솟을 때 눈 가루 튐 — 작은 새싹 = GPU (칸이 녹은 시각 T + delay에 새싹 자리에서 per알, 상태 텍스처를 읽음 → CPU 0),
  //   큰 새싹 = 클릭 뒤 hero.delay에 한 번 크게 (stages/m09/fx.js soilSpray, 둘레 고르게). 밝기 light 폭설 → 잦아든 뒤
  powder: {
    per: 6, delay: 0.1, life: 0.9,          // 새싹 하나에 알 수 · 녹은 뒤 튀는 때 (s, 닫힌 눈이 흙을 뚫는 무렵) · 수명 (s)
    speed: [0.25, 0.8], up: [0.7, 1.5], grav: 3.2, drag: 1.6,   // 옆 · 위 (m/s) · 중력 (가루라 약하게) · 공기 저항 (1/s)
    size: [0.025, 0.06], color: '#E8EEF8', light: [0.55, 1.0], opacity: 0.8, fogK: 0.8,
    hero: { slots: 2, count: 40, speed: [0.6, 1.8], up: [1.6, 3.2], spread: 3.2, grav: 5.0, rest: 0.25, fade: 0.6,
      size: [0.04, 0.1], dark: '#C9D3E6', light: '#FFFFFF', shade: 0.9, fogK: 0.8 },
  },
  // 눈이 잦아들고 빛 (녹은 비율 ≥ rd.done부터 dur초) → 도장
  calm: { dur: 5.0 },
  // MAY 눈밭 반짝임 (둘레 눈 — 잦아든 뒤에만)
  glitter: { count: 900, plot: 260, r: 16, size: 0.05, opacity: 0.5, night: '#B8C8FF', day: '#FFE8C0' },
  // 피드백 2라운드 (사용자 2026-12-10 ★): 착지 = 11월 끝(밤·달·서리 낀 땅 + 11월 WFC 새 고랑 — stages/m11.js furrowTiles, CONFIG.stages[11] 그대로)
  //   → onEnter 뒤 dur초(buildStage intro)에 폭설. 빛·안개 거리·비네트 = 11월 무대 값 → 폭설(applyCalm 진행 0) 값.
  //   안내 = hint → 끝나면 눈 속 클릭 안내
  //   피드백 3라운드 (사용자 2026-12-10 ★ 1A·2A·3A): 변화는 단계로 하나씩 9 s — 새로 생기는 것 = 내려옴·올라옴·눈이 윤곽을 그림,
  //   없어지는 것 = 구름에 덮임·눈에 묻힘 (노이즈 디졸브·유령 페이드 없음) · 변화 중 클릭 = 바로 이 달(skip)
  intro: {
    from: 11, dur: 9,
    hint: '눈이 내리기 시작합니다…',         // [초안 — 톤은 design-ui]
    // 단계 = 변화 raw 구간 (0..1 = dur초) — 하늘·안개 색은 ①, 땅색은 ③ 곡선으로 공용 intro 값을 덮어씀
    stages: {
      dark: [0.03, 0.24],                   // ① 어두워짐: 하늘·빛·비네트 11월 밤 → 폭설, 먼 바위 지평선색으로
      cloud: [0.03, 0.21],                  //    (MAY) 어두운 구름 띠가 바람 쪽에서 와 달을 덮음
      snow: [0.22, 0.42],                   // ② 눈이 내리기 시작해 굵고 빨라짐 (눈송이 수·빠르기 startSpeed → 1) · 안개가 짙어짐
      pile: [0.4, 0.64],                    // ③ 눈이 쌓임: 고랑 골부터 메워지고 능선이 묻힘 · 땅·먼 침엽수가 하얘짐 · 밭 눈 덮개가 올라옴
      barn: [0.76, 0.99],                   // ④ 헛간 지붕·처마에 눈이 쌓여 흰 윤곽 → 폭설 속 실루엣이 드러남 (★ 1A)
    },
    coverFrom: -0.32, coverAt: [0.25, 0.85], // 밭 눈 덮개가 흙 아래(두께 m)에서 pile.thick[0]까지 — ③ 진행의 이 구간에 (고랑 능선이 낮아지는 때)
    // (MAY) 구름 띠: 달 방향 dist m에 너비·높이 size m, 바람 쪽(왼쪽)으로 travel m 떨어진 데서 와서 덮음, 색 = 그때 하늘(지평선 ↔ 가운데 mix) × shade
    cloud: { dist: 560, size: [430, 190], travel: 470, mix: 0.2, shade: 0.55 },
    trees: { dark: '#2C3530' },             // 먼 침엽수: 11월 끝엔 어두운 실루엣 → ③에 눈 덮임 (땅 나무 인스턴스 색)
  },
};
