// 6월 무대 수치 (stages/m06.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[6]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[6] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m06.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽. [초안] = 사용자 눈 확인 전
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 1.12, con: 1.06, lift: 0, gain: 1.04, shadow: '#4A6A3A', highlight: '#FFF6D8', split: 0.08 },
  // 대표 구도 (착지): 낮은 눈높이에서 올려다봄 — 한여름 나무(≈11 m)가 화면 높이 ≈ 0.6, 하늘엔 빛 점(커밋)이 가득
  //   (초록 평면 가운데 작은 나무 금지 → 땅은 아래 띠만)
  camera: {
    position: [2.2, 3.8, 21.5], target: [2.2, 8.9, 0],
    orbit: { minDistance: 12, maxDistance: 40, minPolar: 1.2, maxPolar: 1.95, azimuth: 0.55 },
  },
  // 같은 나무 = ctx.config.stages[4].oneTree 골격의 나이 4.0 × 1.05 → 키 ≈ 11 m (싱싱한 잎 뭉치 가득)
  tree: { age: 4.0, scale: 1.05, lean: 0.05, leanAz: 0.15, sink: 0.15, bark: 'fresh', growDepth: 2 },   // growDepth = 이 깊이 이상 마디부터 새 가지가 남
  // 파이프 모델 (골격 + 새 가지 한 그래프): 굵기 = tipR × 끝 수^(1/exp) — 가지가 늘수록 줄기도 굵어짐
  // 배치 12 (사용자 2026-12-12 "나무의 모습이 이상하게 보임"): 줄기가 부풀던 maxR 2.4 · flare 0.7 → 5월 줄기(≈ 0.55 m)의 두 배쯤에서 멈춤
  pipe: { tipR: 0.06, exp: 2.0, maxR: 0.7, flare: 0.45, flareH: 1.8, follow: 3 },   // follow = 배치 10: 보이는 굵기가 따라가는 빠르기 (/s, 한 번에 굵어지지 않게)
  // 배치 12: 이음매 — 가지 끝을 반지름 ext배 늘려 꺾인 곳 틈을 덮고, 원통 위 뚜껑(평평)으로 가는 자식 옆에 빈 테두리가 안 보이게
  joint: { ext: 0.6, cap: true },
  clumps: {
    leaves: 8, fold: 0.4,
    base: { size: [0.6, 0.9], along: 0.6 },                 // 처음 나무 뭉치 (tipSpots)
    sc: { size: [0.75, 1.15], max: 2600, fadeIn: 0.45, fadeOut: 0.6 },   // 배치 10: 생길 때·빠질 때 서서히 (s)
    // 배치 12 (사용자 2026-12-12 "나무의 모습이 이상하게 보임"): 끝 수 ≤ 2 마디마다 → 가지 줄을 따라 구슬처럼 꿰였음.
    //   이제 진짜 가지 끝(자식 없는 마디)과 그 뒤 back마디(갈라지지 않은 마지막 마디들)만 · 바깥으로 out × 크기만큼 · 위로 up × 크기
    tip: { back: 2, out: 0.3, up: 0.12 },
    tint: [0.0, 0.14],                                      // 0 싱싱 (한여름)
    droop: { y: 0.35, squash: 0.3 },                        // 밤에 처짐 (뭉치 크기 배 · 납작)
  },
  // Space Colonization (#13): 유인점(= 커밋 1000) 세 덩어리 — 가지가 가장 가까운 유인점들 평균 방향으로 한 마디씩 뻗고,
  //   닿은(kill) 유인점은 사라짐 = 커밋 하나. 덩어리 = [가운데, 반지름, 수]
  // 배치 12 (사용자 2026-12-12 "나무의 모습이 이상하게 보임"): 덩어리가 수관(≈ 11 m) 훨씬 위(21~31 m)에 떠 있고 끄는 거리가 30까지 커져
  //   빈 하늘을 가로지르는 곧고 맨 가지(채찍)가 솟았음 → 덩어리를 지금 수관에 붙여 위·옆으로 둥글게 넓힘 (키 ≈ 11 → 22 m) ·
  //   끄는 거리 상한을 낮춤. clear = 처음 나무 마디에서 이만큼 안은 유인점을 안 놓음 (시작하자마자 닿아 사라지지 않게) · minY = 수관 밑 (밑동 쪽엔 안 놓음)
  sc: {
    lobes: [
      { c: [-4.5, 11, 0.5], r: [6, 6, 5.5], n: 330 },
      { c: [4.5, 12, -0.5], r: [6, 6.5, 5.5], n: 340 },
      { c: [0, 16.5, 0], r: [7, 5.5, 6], n: 330 },
    ],
    clear: 1.8, minY: 6,
    //   덩어리가 가까워져 커밋이 빨리 끝나지 않게 마디를 잘게(0.8 → 0.5 m)·닿는 거리 1.6 → 1.0 (더 촘촘히 갈라짐) · 세대 4.5 → 2.5 /s
    //   (누르는 시간 ≈ 9 s + 밤 한 번 — 전과 비슷 · 마디 하나가 0.4 s에 돋음)
    step: 0.5, influence: 5, kill: 1.0, jitter: 0.12,
    stuckGrow: 1.25, influenceMax: 12,                      // 한 세대에 아무 가지도 안 나면 끄는 거리 × (남은 유인점도 닿게 — 상한까지만)
    rate: 2.5,                                              // 누르는 동안 초당 세대
    maxNodes: 7000,
  },
  // 밭 작은 나무 (피드백 1라운드, 사용자 2026-12-10 "3월처럼 밭 이랑 새싹 자리에도 그 달 주인공"): 이랑 꼭대기에 5월보다 자란 작은 나무들이
  //   주인공과 함께 커밋 진행에 따라 자람 — 셰이더 uniform 하나(진행 = 커밋 / goal을 follow 빠르기로 따라감): 같은 골격 나이 age[0] → age[1]
  //   (가지가 차례로 돋고 잎 뭉치가 자라는 가지 끝을 따라 피어남) + 크기 1 → grow배, 그루마다 lag만큼 늦게 시작(goal에서 다 같이 끝).
  //   밤엔 잎 처짐 함께 · 그림자도 같이 자람(customDepthMaterial). 매 프레임 CPU = uniform 몇 개. 템플릿 단위 = 배율 1 (나이 4.0 → 키 ≈ 10.5 m)
  fieldTrees: {
    count: 48, seed: 6161, rMin: 6.5, rMax: 14, minDist: 2.4, maskMin: 0.75,
    view: { half: 0.4, pad: 9, near: 5 },                   // 대표 구도 카메라 → 주인공 사이 부채꼴 (rad) · 주인공 뒤로 더 (m) · 카메라 둘레 (m)
    age: [3.0, 4.0], scale: [0.3, 0.36], grow: 1.7, lag: [0, 0.3], follow: 2.5,   // 키 ≈ 2.7~3.2 m → 커밋 goal에서 ≈ 5.4~6.4 m
    lean: 0.05, tilt: [0, 0.06], sink: 0.05,
    radial: 5, twigRadial: 3, minR: 0.07, extend: 0.3,      // 깊이 3 잔가지는 둘레 3 (그림자까지 tri 예산)
    // (배치 8 tri 예산 — 착지 397k → 300k 아래) radialDepth = 깊이 0·1·2·3+ 둘레 (null = 위 radial·twigRadial) · leafLod = 잎 한 장 8 → 4 tri
    //   shadow = 그림자 대역 (층 1, 그림자만): 깊이 barkDepth까지 가지 · 둘레 radial · 잎 leafStride장마다 한 장 — on: false = 본 mesh가 그대로 드리움
    radialDepth: [5, 4, 3, 3], leafLod: true,
    shadow: { on: true, barkDepth: 1, radial: 3, leafStride: 2 },
    clumps: { leaves: 5, size: [0.95, 1.35], along: 0 },    // 처음 나무(깊이 2 가지 끝 + along 비율 마디) + 자라는 깊이 3 가지 끝마다
    barkJitter: 0.08, leafJitter: 0.08,
  },
  // 이전 달 → 이 달 (피드백 2라운드, 사용자 2026-12-10 ★ "착지 = 앞 달 끝 모습 → onEnter 뒤 자동으로 이 달 모습 → 그다음 인터랙션"):
  //   착지 = 5월 끝(덩굴 감긴 나무 — stages[5].tree 나이·배율·기울기 + 4월 oneTree 굵기 · 마른 껍질 · 누런 잎 · 갈라진 땅)
  // (피드백 3라운드, 사용자 2026-12-10 ★ "단계로 한 번에 하나씩 · 열의 = 메마름을 털어내고 터져 나오는 기운 — 가장 빠르고 힘찬 변화"):
  //   ① 덩굴 마름·떨어짐·묻힘 ≈ 1.9 s → ② 잎 바꿈 ≈ 1.8 s → ③ 폭발 성장 ≈ 2.1 s → ④ 초록 번짐 ≈ 5 s → ⑤ 빛 점 ≈ 1.6 s.
  //   [a, b] = intro.raw 구간 (시간 비례 0 → 1 = dur 초)
  //   배치 12 (사용자 2026-12-12 "배경이 변하는 속도가 너무 빠름"): dur 8 → 10 · ④ 땅·하늘·안개·빛 1.9 s → 5 s (≈ 2.6배, ③ 성장 중간부터 끝까지).
  //   ①②③⑤는 구간을 0.8배로 줄여 초 단위 그대로
  intro: {
    dur: 10,
    vines: {
      wither: [0.008, 0.08], witherMax: 0.9,                // ① 마름 (시든 색 쪽으로 · 튜브 조금 가늘게)
      fall: [0.04, 0.136], spread: 1.2,                      // ① 끝부터 흘러내려 땅에 쌓임 (끝 → 뿌리 늦음 = spread · 그루·줄기마다 늦음 lag)
      sink: [0.128, 0.192],                                  // ① 땅에 묻힘 → 숨김
      lag: 0.3,                                              //   줄기마다 늦음 최대
      // 주인공 덩굴 대역 (_tree.js vineGeometry — 5월 덩굴 굵기·색 = stages[5].vine): 줄기 수 · 둘레 · 점 간격 (m) · 땅에서 기어 오는 거리 (5월 뿌리 둘레) ·
      //   구불거림 · 감는 길 끝 비율 · 줄기 꼭대기 / 큰 가지 / 둘째 가지 · 끝 가늘어지는 점 수 · 잎
      main: { per: 10, radial: 6, step: 0.3, ground: [5, 8.5], wiggle: [0.6, 1.4], top: [0.6, 0.97], pathTo: [0.25, 0.75], taper: 9, leafEvery: 2, leafChance: 0.3, leafSize: 0.8 },
    },
    // ② 잎 바꿈: 뭉치마다 차례로(stagger = 늦음이 차지하는 몫) 마른 뭉치가 터지며 dryOut 몫 안에 줄고, 같은 자리 초록 뭉치가 green0 크기에서 돋아 자람
    //   from = 5월 끝 잎 색 (0.52 — 누렇게 마름) · ao = 뭉치 정점색 평균 그늘 (밭 잎 색 바꿈 기준) · fieldSpread = 밭 그루마다 차례
    leaves: { swap: [0.16, 0.336], stagger: 0.6, green0: 0.3, dryOut: 0.45, from: 0.52, ao: 0.85, fieldSpread: 1.5 },
    // ② 떨어지는 마른 잎: 주인공 뭉치마다 per장 · 밭 그루마다 perField장 · 크기 (m) · 바깥으로 튀는 빠르기 · 위로 (m/s) · 중력 · 끌림 (끝 빠르기 = g / drag) ·
    //   옆 흔들림 (m/s) · 흔들림 빠르기 (rad/s) · 도는 빠르기 · 누워 있는 시간 (s) · 묻히는 빠르기 (m/s)
    fall: { per: 4, perField: 10, size: [0.28, 0.4], speed: [0.5, 1.5], up: [0.2, 1.2], g: 4.4, drag: 2.0, flutter: 0.7, flutterW: 3.2, spin: [2, 6], hold: 0.6, sink: 0.07 },
    tree: { k: [0.32, 0.528], burst: 3 },                     // ③ 주인공 나이·배율·기울기·굵기 5월 → 6월 (1 − (1 − x)^burst — 빠르게 나가 천천히 멈춤)
    bark: [0.32, 0.448],                                      // ③ 껍질 마름 → 싱싱 (주인공·밭)
    sparks: 90,                                              // ③ 자라는 가지 끝 불티 (초당, 끝으로 갈수록 줄어듦)
    env: [0.46, 0.96],                                       // ④ 땅·하늘·안개·먼 나무 5월 → 6월 (공용 intro 섞기를 이 구간으로) · 5월 균열 닫힘 · 둘레 풀 색 — 모두 물결
    wave: { R1: 17, width: 8 },                              // ④ 물결: 앞머리 반지름 = R1 × k / (1 − k) (m) · 앞머리 너비 (m)
    crops: [0.5, 0.92],                                      // ④ 작물 이랑 (땅 풀 층 0) 키 0 → 제 키 (물결)
    ring: { from: '#B8A060' },                               // ④ 둘레 풀 색 5월 → 6월
    attractors: { k: [0.84, 1], stagger: 0.6 },              // ⑤ 빛 점(커밋)이 수관에서 솟아 제자리로 (점마다 늦음 몫)
  },
  // (배치 8) 주인공 tri LOD: twig = 새 가지 중 반지름 < r(m)은 둘레 radial · 그림자 shadow (두 번째 InstancedMesh) ·
  //   clumpShadow = 잎 뭉치 그림자 대역 (잎 stride장마다 한 장 · 4 tri). on: false = 배치 7 그대로
  lod: { twig: { on: true, r: 0.1, radial: 3, shadow: false }, clumpShadow: { on: true, stride: 2 } },
  // (배치 8) 블룸 밝기 문턱 — 공용 0.9면 흰 열기 하늘(지평선 밝기 0.92~0.94)이 통째로 번짐. 1.02 = 하늘·안개(≤ 1.0)는 안 번지고 덧셈 빛만
  bloomThreshold: 1.02,
  goal: 970,                                               // 커밋 ≈ 970 → 도장 (1000 중 — 끝까지 안 닿는 몇 개는 남음)
  attractors: { color: '#FFC94A', night: '#FFE7A0', size: 0.9, day: 0.85, nightK: 1.6, twinkle: 0.25, fadeOut: 0.45 },   // fadeOut = 배치 10: 가지가 닿은 점이 흐려지는 시간 (s)
  // 열기·짧은 밤 (1.5시간 = nightDur s)
  // 배치 12 (사용자 2026-12-12 "배경이 변하는 속도가 너무 빠름"): 6 · 5 · 4 → 누르는 동안 하늘 단계가 ≈ 2.7 s마다 (2 s마다 뒤집히지 않게) · 밤이 읽히게 길게
  heatTime: 8, coolTime: 7, nightDur: 8,
  night: {
    top: '#0A1230', mid: '#16204A', hor: '#24304E',
    dawnTop: '#4A5A92', dawnMid: '#9A7FA0', dawnHor: '#F3A574',
    key: 0.06, hemi: 0.3, rim: 0.35,                         // 밤 빛 배율
    // (배치 8) 짧은 밤 들어가기 리듬 [초안]: 화면이 in s에 dip(0..1)만큼 어두워져 hold s 머문 뒤 out s에 풀림 — 하늘은 그 아래에서 fall s에 밤으로
    // 배치 12: 0.2·0.12·0.28 · 0.3 → ≈ 2.5~3배 (합 1.5 s · 밤으로 1 s)
    enter: { in: 0.45, hold: 0.3, out: 0.75, dip: 0.82, fall: 1.0 },
    // 배치 12: 새벽 · 한낮으로 돌아옴 = 밤 진행(0..1) 구간 (nightDur 8 → 새벽 ≈ 3 s · 돌아옴 ≈ 2.2 s, 전엔 1.2 · 0.9 s)
    dawn: [0.32, 0.7], back: [0.72, 1.0],
  },
  heatSky: {
    color: '#FFFFFF', weight: 0.4, key: 0.25,               // 뜨거울수록 하늘이 하얗게 · 해 빛 +
    // (배치 8) 열 단계가 읽히게 (사용자 2026-12-12 ★ 확정 — 3단계·composer 패스, 수치는 초안): 하늘 위·지평·해 빛 색이 따뜻한 쪽으로 warm·warmKeyK만큼 (색온도 오름)
    //   stepped ★ = 열기를 steps 문턱에서 단계로 끊어 단계마다 stepDur s에 차오름 (false = 열기 그대로 매끈하게)
    //   edge = 화면 가장자리 열 아지랑이: amp px (1080 기준, 단계 끝) · band = [가장자리 시작, 다 참] (가운데에서 거리 0..1.41) · wave · tint (가장자리 색 곱) · tintK
    warmTop: '#FFE2B0', warmHor: '#FFC27A', warmKey: '#FFD08A', warm: 0.35, warmKeyK: 0.6,
    // 배치 12: 단계 하나가 stepDur s에 (전엔 0..1 전체가 0.35 s → 단계 하나 ≈ 0.12 s) → 1.0 s (내려갈 땐 그 두 배) · 단계마다 천천히 들어가 천천히 멈춤
    stepped: true, steps: [0.34, 0.67, 0.95], stepDur: 1.0,
    edge: { amp: 2.2, band: [0.55, 1.25], wave: [7, 0.7, 1], tint: [1.08, 0.98, 0.86], tintK: 0.6 },
  },
  // 불티·꽃가루 (효과 — 알고리즘으로 세지 않음): 새로 돋은 가지 끝에서
  // 배치 12 (사용자 2026-12-12 "마우스 클릭 시 나오는 파티클의 모습이 이상함"): 무대 안 점 방출기 — 빈 칸에만 (살아 있는 불티를 덮어쓰지 않음) ·
  //   자라는 가지 끝(보이는 자리)에서 · fadeIn s에 나타나 마지막 fadeOut 몫 동안 사라짐 · 크기 = 화면 해상도 비례 (minPx 아래는 작게 대신 흐리게) · 부드러운 둥근 빛
  sparks: { count: 500, perNode: 0.35, life: 1.6, speed: 1.8, lift: 1.2, drag: 0.8, size: 0.35, color: '#FFE08A', opacity: 0.5, fadeIn: 0.2, fadeOut: 0.55, minPx: 2 },
  // 물러나는 카메라: 나무 키 H가 보이는 위쪽의 fill만큼 차면 → 보이는 높이 = H × ahead / fill, 시선 높이 = H × ahead × 0.48
  retreat: { fill: 0.88, ahead: 1.3, finalAhead: 1.08, look: 0.5, height: -0.1, sideK: 0.095, dur: 2.2, finalDur: 2.6 },   // height = 카메라 높이 − 시선 높이 (거리 배, 음수 = 올려다봄)
  pick: { trunk: 2.5, crownK: 0.5 },                         // 누르기 판정: 줄기 선 (m) · 수관 구 반지름 = 키 × crownK
  light: { radius: 30 },                                    // 그림자·조명 거리 (큰 나무)
  clear: { r: 3.5 },
  hintEvery: 0.2,
};
