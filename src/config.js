// 모든 수치(반지름·높이·시간·색)는 여기와 src/config/ 아래에만. 작품은 ctx.config로 읽기만 한다.
// 출처: design-overview §2-3 · design-camera §2 · design-sky-season §2 · design-barn

// 달 무대 수치는 달마다 파일 하나 (배치 6 병렬 충돌 방지 — 사용자 2026-12-09 승인) → CONFIG.stages[m]
import s03 from './config/stages/m03.js';
import s04 from './config/stages/m04.js';
import s05 from './config/stages/m05.js';
import s06 from './config/stages/m06.js';
import s09 from './config/stages/m09.js';
import s10 from './config/stages/m10.js';
import s11 from './config/stages/m11.js';
import s12 from './config/stages/m12.js';

export const CONFIG = Object.freeze({
  // --- 공간 (design-overview §2-3) ---------------------------------------
  layout: Object.freeze({
    yardR: 15,              // 중앙 원형 마당 반지름 (m)
    outerR: 38,             // 밭 바깥 반지름 (m) — 하늘 섬 (사용자 2026-12-09: 문 뒤를 지움, 160 → 38. 밭 중심 MID_R = 26.5)
    sectorDeg: 45,          // 부채꼴 각도
    // 12시 = 3월, 시계방향. 인덱스 i의 중심 방향 = i * 45° (위에서 볼 때 -Z가 12시)
    months: Object.freeze([3, 4, 5, 6, 9, 10, 11, 12]),
    pathWidth: 1.6,         // 방사형 흙길 폭
    groundSegments: 24,     // 부채꼴 하나의 호 분할 수
  }),

  // --- 헛간 자리표시 (design-barn) ---------------------------------------
  barn: Object.freeze({
    width: 9, depth: 12, wallH: 6, roofH: 3.5,
  }),

  // --- 카메라 (design-camera §2) -----------------------------------------
  camera: Object.freeze({
    // far: 하늘 돔(src/sky.js) = 원점 중심 반지름 far × 0.9 → 카메라가 원점에서 0.1 × far 넘게 떨어지면
    //      반대편 돔이 far 밖으로 잘려 검게 보인다 (배치 2: 1200 → 2400, SELECT 카메라 = 원점에서 ≈ 186 m)
    fov: 45, near: 0.1, far: 2400,
    introStartY: 170,       // 정수리 부감 — 하늘 섬(반지름 40) 전체 + 둘레 구름이 화면에 들어오는 높이 (160 m 밭 땐 560)
    introDur: 6.0,
    introSkipDur: 1.0,
    intro: Object.freeze({
      twist: -0.35,         // 시작 heading (rad) — 내려오며 3월 정면(0)으로 살짝 감아 돎. 0 = 회전 없음
      easeY: 'inOutSine',   // 높이: 먼저 내려오고
      easeOut: 'inOutCubic',// 수평(카메라·시선): 늦게 빠져서 원 그래프 부감을 오래 보여 줌
      easeTwist: 'inOutCubic',
    }),
    // SELECT: 마당 중심 축, 카메라 = 정면 밭 반대쪽으로 back m 물러나 높이 y, 시선 = 정면 반지름 lookR 지면
    //   → 정면 문 + 양옆 문, 헛간 = 화면 아래 가운데(하단 달 안내 바로 위), 섬 너머 구름 바다·하늘
    //   (sky.js가 select.y를 안개 기준 높이로 읽음 — 키 이름 유지)
    select: Object.freeze({ back: 58, y: 46, lookR: 20 }),   // 하늘 섬 [초안 — 스크린샷 조정] (160 m 밭 땐 110·150·57)
    rotateDur: 1.2,
    rotateEase: 'inOutCubic',
    dragPxPerSector: 220,   // 드래그 이 픽셀만큼 = 45°
    drag: Object.freeze({
      follow: 0.08,         // 포인터 목표 heading을 따라가는 시간상수 (s)
      flick: 0.12,          // 놓을 때 속도 × 이 시간만큼 앞을 보고 스냅 (s)
      snapMin: 0.35, snapPerSector: 0.35, snapMax: 0.8,   // 스냅 시간 = min + 거리(칸) × perSector
      snapEase: 'outQuint',
    }),
    wheelPerSector: 80,     // SELECT 마우스 휠 누적 deltaY 이만큼 = 한 칸 회전
    // FIELD 기본 시점: 카메라 = 반지름 camR(밭 입구 안쪽 호 15 m 바로 앞) 높이 eyeY, 시선 = 밭 중심(MID_R 87.5) 높이 lookY
    //   → 반지름 ≈42 ~ 160 울타리까지 화면에 (입구 쪽 좁은 끝 15~42는 아래로 빠짐)
    field: Object.freeze({
      camR: 6, eyeY: 62, lookY: 0,
      minDist: 15, maxDist: 110,        // OrbitControls (밭 중심 기준)
      minPolar: 0.35, maxPolar: 1.4,    // rad — 1.4 = 최대 거리에서도 지면 위 ≈18 m
      maxAzimuth: 1.0,                  // 정면 기준 ±rad
      viewDur: 1.2,                     // ctx.view 기본 이동 시간 (s)
    }),
    // 전환(DROP·RISE·SWITCH) = 포즈 공간 3차 베지어 곡선 하나 + ease 하나 (design-camera §2 공통).
    //   제어점 = 직선의 1/3·2/3 지점 + c1·c2 오프셋 {h, s, y, ls, ly} (0이면 직선 등속 경로).
    //   ease 'smoother'(5차, 최소 저크) = 속도·가속도 모두 0에서 출발·도착.
    //   출발이 궤도 카메라(RISE·SWITCH)면 기본 시점과의 차이를 같은 진행도로 줄여 나감.
    move: Object.freeze({
      ease: 'smoother',
      // SELECT → FIELD: 마당 위를 지나며 내려가 끝에서 수평에 가깝게 미끄러져 들어감
      drop: Object.freeze({ dur: 2.5, c1: Object.freeze({ y: 8 }), c2: Object.freeze({ y: -24 }) }),
      // FIELD → SELECT: DROP 곡선을 거꾸로 (c1·c2 = drop의 c2·c1)
      rise: Object.freeze({ dur: 2.0 }),
      // FIELD → 옆 FIELD: heading 45°를 이어서 돌며 높이 lift m·뒤로 back m 살짝 (꼭대기 기준)
      switch: Object.freeze({ dur: 2.2, lift: 14, back: 6 }),
    }),
  }),

  // --- 하늘·계절 (design-sky-season §2) — 인덱스 = layout.months 순서 -----
  // 하늘 돔 = 방향 파노라마: 밭 i 쪽 하늘(heading i×45°)에 그 달 색. 사이는 smoothstep 보간.
  // 조명·안개·태양은 카메라가 바라보는 방향(=SELECT 회전 각도)으로 같은 보간.
  sky: Object.freeze({
    introColor: '#3A4660',  // 중립 새벽색 (INTRO 시작 하늘) [확정 A]
    // [천정, 가운데, 지평선] — design-sky-season §2 hex. 한 색만 정해진 달은 그 색을 가운데에 두고 위·아래를 Claude가 이음 [초안]
    colors: Object.freeze([
      ['#BFD6E8', '#DCD2CC', '#F6C9A8'],   // 3 봄 아침: 복숭아 → 하늘
      ['#868D94', '#9AA0A6', '#AEB2B6'],   // 4 흐린 봄: 회색
      ['#B88A52', '#D9A86C', '#E8C08A'],   // 5 늦봄 오후: 탁한 호박
      ['#F4EEE2', '#FFE9C2', '#FFF4DC'],   // 6 한여름 한낮: 흰 열기
      ['#5A4A7A', '#A85C62', '#E07B4C'],   // 9 초가을 황혼: #E07B4C → #5A4A7A
      ['#2C1F4A', '#6E4A8E', '#9A6488'],   // 10 가을 저녁: 보라 노을
      ['#050A17', '#0E1A33', '#1B2B4C'],   // 11 늦가을 밤: 남색
      ['#1B2A55', '#F2A6A0', '#FFD98A'],   // 12 겨울 새벽: #1B2A55 → #F2A6A0 → #FFD98A(해 뜨는 쪽 = 12월 밭 너머 지평선)
    ]),
    stars: Object.freeze([0, 0, 0, 0, 0, 0.2, 1, 0.4]),   // 별 세기 [초안]
    // 안개 거리 — 배치 2: 밭 60 → 160 m라 배치 1(80~420, [확정 A])의 ×2.5. SELECT 정면 밭 전체가 읽히고 그 너머만 흐림
    fogNear: 200, fogFar: 1050,
    fogHeightGain: 1.5,     // 카메라가 select.y보다 높으면 (높이 차 × 이 값)만큼 안개를 멀리 (INTRO 부감)
    fogScale: Object.freeze([0.75, 0.8, 1, 1.1, 1, 0.95, 0.9, 0.9]),   // 달별 안개 거리 배율 (3 옅은 안개·4 흐림) [초안]
    // 계절 태양: 고도(°) [확정 A]·세기 [초안]. 그림자는 lightMinElev° 아래로 내려가지 않는다(긴 줄무늬 그림자 방지)
    sunElev: Object.freeze([25, 35, 45, 70, 8, 4, -10, 2]),
    sunIntensity: Object.freeze([1.6, 0.9, 1.5, 2.2, 1.1, 0.6, 0.15, 0.5]),
    lightMinElev: 14,
    introSunElev: 40, introSunIntensity: 1.1, introLight: '#C9CEDC',   // INTRO 부감 조명 [초안]
    backdropY: Object.freeze([12, 60]),   // 카메라 높이: 이 사이에서 바깥 땅 배경색이 지평선색 → 하늘 가운데색
    shadow: Object.freeze({
      mapSize: 1024,        // C안 허브 예산 1장 1024 (배치 4까지 2048)
      // 배치 2 (밭 160 m): 그림자 카메라가 바라보는 밭을 따라감. 중심 = heading 방향 MID_R × follow (0 = 원점 고정)
      follow: 0,            // 하늘 섬: 원점 고정 (섬 전체가 extent 안)
      extent: 46,           // 그림자 카메라 반폭 (m) — 섬 반지름 40 + 기둥 그림자, 텍셀 ≈ 9 cm
      dist: 110,            // 태양 위치 = 그림자 중심에서 이 거리
      depth: 100,           // near/far = dist ∓ depth
      bias: -0.0003, normalBias: 0.06,
    }),
  }),

  // --- 지면 색 (tools/Blender/common/palette.py와 같은 값) ----------------
  ground: Object.freeze({
    yard: '#CFC6B4',          // 하늘 섬: 흰 돌 마당 (배치 5까지 흙 #8A6E52)
    path: '#BDB3A0',          // 부채꼴 경계 돌 줄눈 (배치 5까지 흙길 #7A5E44)
    sectors: Object.freeze(['#A8C878', '#9C8466', '#6F7A4E', '#3F6E35', '#C9A24A', '#8A5A34', '#B8C2C8', '#EEF1F4']),
    highlight: 0.18,          // SELECT 정면 밭 밝기 가산
  }),

  // --- 조명 3점 (키·필·림) [초안] ------------------------------------------
  lights: Object.freeze({
    hemi: 1.0,
    key: 1.9, fill: 0.45, rim: 0.7,
  }),

  // --- 날씨 파티클 (wt-b, design-sky-season §2) ------------------------------
  // 각 밭 위에만. 세기 = 정면(SELECT 회전 각도)에서 멀수록 base로. 크기·높이 단위 m.
  weather: Object.freeze({
    base: 0,              // 정면이 아닌 밭의 세기 — C안: SELECT 정면 부채꼴 하나만 (배치 4까지 0.18)
    width: 1.1,           // 정면에서 이 밭 수만큼 벗어나면 base
    introMix: 0.35,       // INTRO 부감 세기
    fieldMix: 0.6,        // FIELD(카메라 낮음) 세기 — 작품은 sky.override({ weather: 0 })로 끌 수 있음
    fieldY: 15,           // 카메라 높이가 이 아래면 FIELD로 본다
    height: 18,           // 떨어지는 파티클 기둥 높이
    nearFade: 3,          // 카메라에서 이 거리 안은 투명하게
    minPx: 1.6,           // 최소 점 크기 (px) — 이보다 작으면 이 크기로 그리고 그만큼 옅게
    // 배치 2: 밭 면적 ≈ 7.6배 → 개수 ≈ ×5 (멀리서 보는 SELECT라 정면 밀도는 배치 1과 비슷하게), 안개·아지랑이는 크기 ↑ 개수 적게(채움 비용)
    systems: Object.freeze([
      Object.freeze({ month: 3, kind: 'rain', count: 4500, size: 0.9, speed: 20, color: '#D4E2EE', opacity: 0.5 }),
      Object.freeze({ month: 3, kind: 'mist', count: 40, size: 34, speed: 0.4, color: '#F4EEE8', opacity: 0.15 }),
      Object.freeze({ month: 4, kind: 'dust', count: 2500, size: 0.26, speed: 0.25, color: '#C8B596', opacity: 0.55 }),
      Object.freeze({ month: 5, kind: 'haze', count: 50, size: 20, speed: 0.6, color: '#FFE2B0', opacity: 0.035 }),
      Object.freeze({ month: 6, kind: 'haze', count: 80, size: 20, speed: 1.0, color: '#FFF3D6', opacity: 0.06 }),
      Object.freeze({ month: 9, kind: 'straw', count: 1800, size: 0.55, speed: 7, color: '#E6C478', opacity: 0.85 }),
      Object.freeze({ month: 10, kind: 'leaf', count: 2400, size: 0.5, speed: 1.4, color: '#C2612A', opacity: 0.95 }),
      // 11월 'frost'(흩뿌린 반짝이 점)는 배치 2에서 DLA 성에 가지 위 반짝이(아래 frost.sparkle)로 대체 — 되돌리려면 이 줄을 다시
      // Object.freeze({ month: 11, kind: 'frost', count: 1500, size: 0.3, speed: 0, color: '#E2EEFF', opacity: 0.9 }),
      Object.freeze({ month: 12, kind: 'snow', count: 6000, size: 0.24, speed: 1.6, color: '#FFFFFF', opacity: 0.9 }),
    ]),
    // 11월 서리 = DLA (#14, src/frost.js): 로드 때 한 번 계산한 '붙은 순서' 텍스처 + 지면 셰이더 임계값으로 자람
    frost: Object.freeze({
      month: 11,
      cell: 0.4,            // DLA 격자 한 칸 (m) — 텍스처 해상도
      fill: 0.12,           // 부채꼴 칸 중 성에가 되는 비율 (계산량 ∝ — 데스크톱 node ≈ 0.3 s 분량)
      stick: 0.6,           // 이웃에 닿았을 때 붙을 확률 (낮을수록 가지가 굵고 촘촘)
      drift: 0.05,          // 보행 입자가 가장자리(울타리·흙길) 쪽으로 기우는 확률 — 씨앗 = 가장자리 선
      launch: 4,            // 보행 입자 출발 띠 = 성에 앞선에서 이 거리(m) 안쪽. 2배 넘게 멀어지면 버림
      maxSteps: 800,        // 보행 입자 하나의 최대 걸음
      sliceMs: 10,          // 계산을 프레임마다 이만큼씩 나눔 (로드·화면을 막지 않음 — 끝나면 성에가 나타남)
      seed: 1111,
      start: 0.2,           // 처음 보이는 자람 정도 (0..1)
      growDur: 40,          // 11월을 바라보는 동안 0 → 1 걸리는 시간 (s). 다른 때는 정지
      edge: 0.02,           // 자람 경계 부드러움 (순서 단위)
      color: '#EEF6FF',
      glow: 0.35,           // 밤에도 읽히게 자체 발광 (SELECT 정면 강조색 위에서도 보이게)
      tipGlow: 0.9,         // 막 붙은 가지 끝 추가 발광
      sparkle: Object.freeze({ count: 1400, size: 0.32, y: 0.12 }),   // 자란 가지 위 반짝이 점
    }),
  }),

  // --- 월드 디테일 ------------------------------------------------------------
  world2: Object.freeze({
    groundNoise: 0.07,        // 지면 정점 색 노이즈 ±
  }),

  // --- 하늘 섬 (사용자 2026-12-09 "문과 문 밑 공간만 남기고 뒤를 지움", ★ 떠 있는 섬) [초안] ---
  //   흰 돌 원형 단 + 가장자리 돌 테두리·돌기둥 8개 + 아래로 좁아지는 바위 밑동 + 떠 있는 바위 + 구름 바다
  island: Object.freeze({
    rimR: 40,               // 돌 테두리 바깥 반지름 (밭은 layout.outerR까지)
    rimH: 0.35,             // 테두리 높이 (지면 위)
    lipH: 1.6,              // 테두리 돌 띠가 지면 아래로 내려오는 깊이
    stone: '#D9D2C3', stoneDark: '#B9AF9C',
    rock: Object.freeze(['#8C7A64', '#5E4E40', '#3E332B']),   // 밑동 위 → 아래
    depth: 46,              // 밑동 깊이 (m)
    tipR: 2.5,              // 밑동 끝 반지름
    jag: 0.16,              // 밑동 울퉁불퉁 (반지름 비율)
    pillar: Object.freeze({ r: 39, h: 5.2, radius: 0.55, cap: '#E6D3A0' }),   // 부채꼴 경계 위 8개, 기둥머리 금빛 돌
    // 돌 테두리 눈금 12개 (사용자 2026-12-10 — 일반 시계 모티프, 금빛 줄눈). heading 0(3월 문)부터 30°마다, major마다 길게
    ticks: Object.freeze({ count: 12, major: 3, len: Object.freeze([1.3, 1.9]), width: Object.freeze([0.4, 0.7]), h: 0.05, color: '#D9B45A' }),
    rocks: Object.freeze({ count: 7, r: Object.freeze([52, 86]), y: Object.freeze([-26, -4]), size: Object.freeze([2.2, 6]), seed: 77 }),
    clouds: Object.freeze({
      y: -30,               // 구름 바다 높이
      radius: 1100,
      scale: 0.006,         // 무늬 크기 (1/m)
      speed: 0.012,         // 흐름 (무늬 단위/s)
      cover: 0.4,           // 구름 덮임 문턱 (낮을수록 빽빽)
      fade: Object.freeze([260, 900]),   // 카메라 거리: 이 사이에서 하늘 배경색으로
      light: 0.55,          // 밝은 면 = 지평선색을 흰빛 쪽으로
      shade: 0.42,          // 그늘 = 하늘 가운데색 어둡게
    }),
  }),

  // --- 헛간 glb 월별 상태 (wt-c, design-barn §2) — 표 인덱스 = layout.months 순서 [초안] ---
  //       3     4     5     6     9     10    11    12
  barnModel: Object.freeze({
    path: 'models/barn.glb',
    doorDeg: Object.freeze([100, 40, 70, 100, 25, 0, 0, 0]),        // 문 열림 각도 (양쪽 끝 공통)
    // 창 발광 barn_window_0..7 (0-2 = +X 벽, 3-5 = -X 벽, 6 = 앞 박공(3월 쪽), 7 = 뒤 박공)
    windowGlow: Object.freeze([
      Object.freeze([1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]),
      Object.freeze([0.7, 0.12, 0.7, 0.7, 0.12, 0.7, 0.5, 0.5]),
      Object.freeze([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.4, 0.4]),
      Object.freeze([1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8, 1.8]),
      Object.freeze([0, 0, 0, 0, 0, 0, 1.6, 0]),                     // 9월: 혼자 켜진 창 = 앞 박공 (9월 SELECT 카메라 쪽)
      Object.freeze([0, 0, 0, 0, 0, 0, 0, 0]),
      Object.freeze([0, 0, 0, 0, 0, 0, 0, 0]),
      Object.freeze([0, 0, 0, 0, 0, 0, 0, 0]),
    ]),
    glow: Object.freeze([1.2, 0.35, 0.6, 1.6, 0.15, 0, 0, 0]),       // 문 안쪽 따뜻한 빛
    glowColor: '#FFD98A',
    // 부품 등장 0..1 (회전 중 보간 — 0이면 숨김)
    parts: Object.freeze({
      barn_crates:       Object.freeze([0, 0, 1, 1, 1, 0, 0, 0]),
      barn_lock:         Object.freeze([0, 0, 0, 0, 0, 1, 1, 1]),
      barn_leaves:       Object.freeze([0, 0, 0, 0, 0, 1, 1, 0]),
      barn_planks_loose: Object.freeze([0, 0, 0, 0, 0, 0, 1, 1]),
      barn_blueprint:    Object.freeze([0, 0, 0, 0, 0, 0, 1, 0]),
      barn_new:          Object.freeze([0, 0, 0, 0, 0, 0, 0, 1]),
    }),
    fade: Object.freeze([0, 0.08, 0.15, 0.2, 1, 1, 1, 1]),            // 페인트 바램 (0 = 새 붉은색)
    fadeColor: '#B58C80',
    smoke: Object.freeze([0, 0, 0, 1, 0, 0, 0, 0]),                   // 굴뚝 연기
    // 굴뚝 연기 = Curl Noise (#07, 배치 2): 오르는 입자가 curl3 장을 따라 소용돌이 (src/barn.js createSmoke)
    smokeCount: 90, smokeRise: 2.4, smokeLife: 7.5, smokeSpread: 0.35,
    smokeSize: Object.freeze([1.0, 6.0]),     // 나이 0 → 1 크기 (m)
    smokeOpacity: 0.5,
    smokeColor: Object.freeze(['#F2EEE6', '#A8A39A']),   // 갓 나온 → 흩어진
    smokeWind: Object.freeze([0.5, 0.25]),    // 나이에 비례해 흘러가는 바람 (x, z m/s, 굴뚝 로컬)
    smokeCurl: Object.freeze({ freq: 0.22, amp: 2.2, scroll: 0.35, split: 3.0, seed: 606 }),   // 장 주파수(1/m)·세기·아래로 흐르는 속도·입자별 장 어긋남
    newGlow: Object.freeze([0, 0, 0, 0, 0, 0, 0, 1.6]),               // 새 헛간 창 + 첫 햇빛
    newLight: Object.freeze({ color: '#FFD9A0', intensity: 60, distance: 16 }),
  }),

  // --- 밭 입구 팻말 (wt-c, design-ui 수확 도장) [초안] -------------------------
  signs: Object.freeze({
    path: 'models/barn_sign.glb',
    r: 16.2,                // 마당 중심에서 거리 (안쪽 호 = layout.yardR 바로 바깥)
    offsetDeg: 15,          // 부채꼴 중심선에서 시계방향으로 비킴 (SELECT 때 헛간에 가리지 않게)
    faceW: 1.4, faceH: 0.7, // 판 앞 캔버스 면 (m)
    stampDur: 0.5,          // 도장 찍히는 시간 (s)
  }),

  // --- 작품 3월 설렘 (wt-d, design-works m03.md) — 좌표 = 작품 로컬 -------
  w03: Object.freeze({
    // 배치 3 재기획 (m03.md §배치 3 재기획): 밭 클릭 → 씨앗이 떨어져 묻힘 → ctx.view 단면 시점 → 뿌리 L-System 자동 성장
    hoverPos: Object.freeze([0, 6, 30]),    // 심기 전 씨앗이 맥동하는 공중 (마당 쪽, FIELD 착지 화면 아래쪽 1/4)
    hoverScale: 4, hoverBob: 0.35,          // 공중 씨앗 배율 · 위아래 흔들림 (m)
    plantScale: 1.5, plantY: -0.85,         // 묻힌 씨앗 배율 · 씨앗 바닥 높이 (m, 지면 0)
    plantR: Object.freeze([21, 63]),        // 심을 수 있는 반지름 (마당 중심에서 m) = 밭 안쪽 1/3 — 밖을 클릭하면 이 안으로 당김
    plantMargin: 2.5,                       // 부채꼴 옆 경계에서 띄우는 거리 (m)
    fallDur: 1.4,                           // 씨앗이 떨어지는 시간 (s)
    pulsePeriod: 1.3,                       // 심장 박동 주기 (s)
    glowBase: 0.35, glowAmp: 1.4,
    haloColor: '#FFD9A0', haloSize: 7, haloOpacity: 0.6, haloPulse: 0.25,
    groundGlowColor: '#FFC48A', groundGlowOpacity: 0.35, groundGlowR: 2.2,   // 묻힌 자리 바닥 빛 (위에서 보는 씨앗 맥동)
    ringColor: '#FFE2B0', ringDur: 2.0, ringR: 9, ringOpacity: 0.7,          // 묻히는 순간 퍼지는 빛 고리
    // 단면 블록 (개미집 관찰통): 씨앗 자리를 지나는 세로 단면. 보이는 흙 = 가운데 width × depth, 바깥은 어두워짐
    section: Object.freeze({
      width: 16, depth: 8,                  // 밝은 단면 (m)
      faceW: 48, faceH: 12,                 // 실제 판 크기 (화면 비율이 넓어도 판 밖이 안 보이게)
      corridor: Object.freeze([18, 3, 0.75]),   // 단면 앞(카메라 쪽) 고랑을 숨기는 쐐기: 길이 · 시작 반폭 · 길이당 넓어짐 (m)
      camY: -0.06,                          // 카메라 높이 (지면 바로 아래 → 땅 위 바닥 면은 뒷면이라 안 보임)
      tilt: 5,                              // 내려다보는 각 (°) → 지평선 ≈ 화면 아래에서 60 %
      dist: Object.freeze([3.6, 4.6, 6.2, 9, 15]),   // 세대(0..4)별 단면까지 거리 (m) — 뿌리가 깊어질수록 물러남
      viewDur: 2.6, stepDur: 3.5,           // 처음 내려가는 / 세대마다 물러나는 시간 (s)
      soil: Object.freeze(['#4A3627', '#6E5139', '#8A735A', '#625A52']),   // 겉흙 · 흙 · 밑흙 · 자갈층
      stone: '#7A746B', wet: 0.7,           // 돌 색 · 습기 얼룩 밝기 배율
    }),
    // L-System (#09) 뿌리: 공리 = 씨앗에서 5갈래, F → F[-F]F[+F][F], 중력 쪽으로 휨. 마디 길이 고정 → 이전 세대 그림이 그대로 남고
    // 새 가지가 자라 나옴. 4세대 ≈ 깊이 5.9 m × 폭 10 m, 2,045마디
    roots: Object.freeze({
      axiom: '[--F][-F][F][+F][++F]', rule: 'F[-F]F[+F][F]', angle: 30, seg: 0.2,
      jitter: 10, tropism: 0.03,            // 꺾임마다 ±° · 마디마다 아래로 휘는 정도
      gens: 4, genDur: 6,                   // 최대 세대 · 세대마다 걸리는 시간 (s)
      tipR: 0.01, exp: 2.4, maxR: 0.075,     // 파이프 모델 굵기 (끝 반지름 m · 지수 · 상한)
      zLift: 0.03, zAmp: 0.05,              // 단면 앞으로 튀어나온 정도 (m) — 거의 평면
      glow: '#FFD9A0', glowIntensity: 0.32, // 뿌리 emissive (씨앗 빛이 번진 느낌 — 흙과 구분)
    }),
    // Curl Noise (#07) 흙 속 물기: 단면 앞에서 컬 노이즈 장을 따라 흐르다 가까운 뿌리 끝으로 끌려가 스며듦 (세대마다 많아짐)
    water: Object.freeze({
      counts: Object.freeze([40, 100, 190, 300, 420]), size: 0.11, color: '#CFE6FF', opacity: 0.85,
      curlScale: 0.45, curlTime: 0.12, curlAmp: 0.35,
      reach: 3.2, pull: Object.freeze([0, 0.35, 0.55, 0.75, 0.95]), absorb: 0.14,   // 끌림 반경 (m) · 세대별 끌림 속도 (m/s) · 스며드는 거리
      box: Object.freeze([-7.5, 7.5, -7.2, -0.35]), life: Object.freeze([5, 11]),     // x0 x1 y0 y1 (단면 로컬) · 수명 (s)
    }),
    // 지면 아래가 희미하게 비치는 빛 줄기 (focus·idle·FIELD 위 시점): 같은 문법 2세대를 지면에 눕힘
    streaks: Object.freeze({
      seg: 1.5, gens: 2, y: 0.45, width: 1.8, color: '#FFD58A', opacity: 0.55, breathe: 0.35, breatheFreq: 0.18,
      flowSpeed: 3, flowAmp: 0.3,
    }),
    pollen: Object.freeze({ count: 70, size: 0.12, color: '#FFE6B0', opacity: 0.55, radius: 6, height: 5, rise: 0.25,
      curlScale: 0.2, curlTime: 0.07, curlAmp: 0.8, life: Object.freeze([5, 10]) }),   // 지상 꽃가루 빛 몇 개
    furrow: Object.freeze({
      rows: 56,                             // 밭 바깥 호에서 줄 수 (반지름 방향)
      startR: Object.freeze([15, 20, 40, 80]),   // 줄 j: j%8 = 0 → 15 m, j%4 → 20, j%2 → 40, 홀수 → 80 (간격 ≈ 일정)
      margin: 0.9,                          // 부채꼴 옆 경계에서 띄우는 각 (°)
      seg: 4,                               // 토막 길이 (glb = 4 m)
      bedColor: '#765539', bedY: 0.03, tint: 0.12,
    }),
    rain: Object.freeze({ count: 900, speed: 9, len: 0.8, color: '#DCE6EE', opacity: 0.22,
      center: Object.freeze([0, 9, 38]), box: Object.freeze([90, 18, 80]) }),
    fog: Object.freeze({ count: 6, size: 42, color: '#FBE3D0', opacity: 0.08, drift: 0.05, y: 9, maxZ: 45 }),   // 안개 판: 아래 끝(y − size·0.2)이 땅 위 · 카메라 가까이(z > maxZ) 두지 않음
  }),

  // --- 작품 4월 공허함 (wt-d, design-works m04.md) ---------------------------
  w04: Object.freeze({
    // 배치 3 재기획 (m04.md §배치 3 재기획): 3월 씨앗이 자란 방치된 어린 나무 — 죽은 잎·벌레 구멍·메마른 땅, 랜턴 두 개 호버로 드러남
    timeScale: 0.3,                          // 전체 움직임 0.3배 (벌레·잎 떨어짐·흙덩이·랜턴 깜빡임·피로)
    // L-System (#09): 3월 뿌리와 같은 문법을 덜 자란 2세대로 — 가지가 듬성하고 한쪽(+X)으로 기움. 키 ≈ 4.3 m
    tree: Object.freeze({
      pos: Object.freeze([0, 0, 0]),         // 밭 가운데
      rule: 'F[-F]F[+F][F]', gens: 2, seg: 0.65, angle: 28, jitter: 14, wobble: 18,
      heading: Object.freeze([0.1, 1, 0]), lean: Object.freeze([0.6, 1, 0.15]), leanK: 0.09,
      tipR: 0.045, exp: 2.3, maxR: 0.2,      // 파이프 모델 굵기 (m)
    }),
    leaves: Object.freeze({
      hanging: 225, fallen: 75, fallers: 6,  // 가지에 달린 잎 · 나무 밑에 떨어진 잎 · 계속 떨어지는 잎
      scale: 1.6, fallenR: 3.6,              // 잎 배율 (config.tree.leaf.size × 이것) · 떨어진 잎 반경 (m)
      tint: Object.freeze([0.35, 1]),        // 달린 잎 색 (0 싱싱 → 0.5 마름 → 1 죽음) — 대부분 마르거나 죽음
      greenShare: 0.08,                      // 아직 초록이 남은 잎 비율
      field: 420, fieldScale: 1.5,           // 밭 나머지에 흩어진 마른 잎 (평평하게 누움)
      fallDur: 9,                            // 떨어지는 잎 하나가 땅에 닿는 시간 (0.3배 시간 s → 실제 30 s)
    }),
    // Random Walk (#44) 벌레: 잎 위를 무작위로 걸으며 지나간 자리를 파먹음 (잎 알파 마스크 아틀라스에 길이 새겨짐)
    bugs: Object.freeze({
      count: 6, speed: 0.35, turn: 1.6,      // 잎 UV 단위/s (0.3배 시간 기준) · 방향을 새로 고를 빈도 (/s)
      bite: 1.8, tile: 32, cols: 20,         // 파먹는 반지름 (px) · 잎 한 장 마스크 칸 (px) · 아틀라스 열 수
      preHoles: Object.freeze([1, 7]),       // 처음부터 있는 구멍 수 (죽은 잎일수록 많음)
      size: Object.freeze([0.03, 0.05, 0.02]), color: '#2A2620', uploadHz: 8,
    }),
    // 메마른 갈라진 흙 (Voronoi 장식 — 카드 줄엔 안 넣음): 나무 둘레 원판
    ground: Object.freeze({
      radius: 8, cell: 0.55, crack: 0.035, color: '#A08A6C', crackColor: '#3A2C20', y: 0.045, dim: 0.62,
      clear: 9,                              // 이 반경 안 고랑·흙덩이는 없앰 (m)
    }),
    // 랜턴 두 개 (팀원과 나): 나무 양옆. 호버 → 그 빛 둘레만 나무 상태가 선명하게 드러남 (셰이더 마스크, 점광원 0)
    lanternPos: Object.freeze([Object.freeze([-2.7, 0, 0.9]), Object.freeze([2.9, 0, 0.5])]),   // 팀원, 나
    lanternYaw: Object.freeze([0.3, -0.5]), lanternScale: 1.8,
    lanternHitY: 0.75, lanternHitR: 1.3,     // 호버 판정 구 (중심 높이 m · 반지름 m, 보이지 않음)
    lanternColor: '#FFD27A', lanternBright: 2.4,      // emissiveIntensity 최대
    lanternGlassOff: '#3E3628',              // 꺼진 유리 기본색 (밝기는 emissive만으로)
    idleLevel: Object.freeze([0.3, 0.06]),   // 호버 안 할 때 밝기 (처음 → 다 피곤해짐)
    hoverLevel: Object.freeze([1, 0.55]),    // 호버할 때 밝기 (처음 → 다 피곤해짐) — 시간이 갈수록 약해짐
    tireDur: 12,                             // 피로 0 → 1 (0.3배 시간 기준 s → 실제 40 s)
    hoverRise: 3.5, hoverFall: 0.45,         // 마우스를 올리면 밝아지는 / 떼면 다시 어두워지는 속도 (1/s)
    litShare: 0.85,                          // 호버 밝기의 이만큼 닿으면 "켜 봄" (두 랜턴 다 → 도장)
    flicker: 0.08, flickerFreq: 2.2,
    haloColor: '#FFCF80', haloSize: 3.2, haloOpacity: 0.6, haloFocus: 4,   // focus(SELECT 부감)에서 빛 번짐 배율
    reveal: Object.freeze({
      radius: 5.5,                           // 밝기 1일 때 드러나는 반경 (m)
      dim: 0.42, desat: 0.65,                // 어둠 속 색 배율 · 채도 빼기
      warm: '#FFC873', gain: 0.35,           // 드러난 곳 따뜻한 빛 (emissive)
      breathe: 0.25, breatheFreq: 0.12,      // focus: 랜턴이 약하게 숨 쉼 (Hz)
    }),
    view: Object.freeze({ target: Object.freeze([1.1, 2.0, 0]), distance: 7.8, height: 2.6, dur: 3.5 }),   // 궤도 카메라 최소 거리도 이만큼으로 줄어듦   // FIELD 착지 뒤 나무 앞으로 (s)
    furrow: Object.freeze({
      rows: 56, startR: Object.freeze([15, 20, 40, 80]), margin: 0.9, seg: 4,   // m03과 같은 줄 배치
      gap: 0.12,                             // 토막이 빠진 비율 (관리 못한 빈 고랑)
      yawJitter: 0.06,                       // 토막마다 어긋난 각 (rad)
      bedColor: '#7A6550', bedY: 0.03, tint: 0.1,
    }),
    clods: Object.freeze({ minDist: 3.2, scale: Object.freeze([0.8, 1.6]), amp: 0.18, rot: 0.12, freq: 0.5 }),   // 흐트러진 흙덩이 (Poisson, 노이즈로 어긋남 m, rad, Hz·0.3)
  }),

  // --- 작품 5월 인내의 시간 (wt-b 배치 3, design-works m05.md §배치 3 재기획) -----
  // 가뭄 속 나무를 덩굴이 감아 옴: Differential Growth(#12) 덩굴 + Cellular Automata(#10) 가뭄 [초안]
  w05: Object.freeze({
    seed: 505,
    goal: 5,                                       // 급한(붉은 꽃) 덩굴 5줄기 끊으면 도장 [초안]
    pickR: 3.2, urgentBias: 0.75,                  // 클릭 판정: 광선 ↔ 덩굴 점 거리 (m), 급한 덩굴은 거리 × 이 값 (조금 더 잘 잡힘)
    sim: Object.freeze({ dt: 1 / 30, maxSub: 3 }), // 덩굴 시뮬 고정 간격 (s), 프레임당 최대 걸음
    // 나무 — _tree.js 재질(나무껍질 fresh, 잎 dry). 4월(4~5 m)보다 조금 자람, 가뭄으로 잎 성김. 6월이 같은 시드를 씀
    tree: Object.freeze({
      seed: 1301, trunkH: 4.2, trunkR: 0.46, topR: 0.3,   // 줄기 = 곧은 원통 (덩굴이 감는 곳)
      crown: 3, firstLen: 3.0, depth: 3, fork: Object.freeze([2, 3]),
      spread: 0.62, lenK: 0.72, rK: 0.6, bend: 0.3, rise: 0.06, segPer: 3,
      leaves: 120, leafScale: 2.2, leafTint: Object.freeze([0.25, 0.85]),   // 잎 수·크기 배율·색(0 fresh … 1 dead)
      fallen: 34, fallenR: 7,                      // 바닥에 떨어진 마른 잎
    }),
    // 가뭄 지면: 밭 격자 (반지름 방향 nr × 각 방향 na 칸) + 갈라짐(Voronoi 경계, 장식)
    ground: Object.freeze({
      nr: 24, na: 16, inGap: 1.5, outGap: 3, sideGap: 1.6,
      moist: '#7C5C3B', dry: '#D9C08E', crack: '#4E3828', grain: 0.14,
      edge: 0.6,                                   // 칸 경계를 노이즈로 흐트러뜨리는 폭 (마름 값 단위)
      crackCell: 3.2, crackW: 0.16,                // 갈라진 조각 크기 (m), 금 폭 (Voronoi F2−F1 × 조각 크기, m)
    }),
    // Cellular Automata: 칸 마름 단계 0..levels. 한 세대마다 확률 seedP + p × (이웃 8칸 단계 합 / levels), 덩굴이 지나간 칸 × vineMul
    ca: Object.freeze({
      levels: 3, period: 1.2, focusPeriod: 3.5,
      seedP: 0.0008, p: 0.005, vineMul: 3.5,
      start1: 0.22, startSeeds: 6,                 // 처음 1단계 칸 비율(바깥 쪽 많게)·다 마른 씨 칸
      crackFrom: 0.3, ease: 1.2,                   // 이 마름부터 금이 보임, 지면 색 따라가는 속도 (1/s)
    }),
    // Differential Growth 덩굴 (작품 로컬 m)
    vine: Object.freeze({
      count: 11, maxVines: 13, startUrgent: 3,     // 처음 줄기 수, 살아 있는 상한, 처음부터 붉은 꽃
      maxNodes: 400,                               // 줄기당 점 상한 [초안]
      restLen: 0.65, maxEdge: 1.05,                 // 이웃 점 쉬는 길이 / 이보다 길면 점 끼움
      repelR: 1.5, repel: 0.4, attract: 0.35, align: 0.14, maxStep: 0.09,   // 반발 반지름·세기, 스프링, 정렬, 한 걸음 최대 이동
      growRate: 1.5,                               // 초당 마디에 끼우는 점 (차등 성장 → 구불구불)
      nodeRate: 3.2,                               // 줄기당 초당 새 점 예산 (쪼개기 + 끼우기) — 되먹임 폭증 방지
      growZone: 45, tipShare: 0.7,                 // 끼우기의 tipShare는 생장점 가까이(평균 growZone 점 안), 나머지는 활성 구간에서 길이 비례
      activeNodes: 150, climbActive: 50,           // 활성 구간 = 생장점에서 이만큼 점 (그 뒤는 굳음). 감는 중엔 짧게
      tipSpeed: 0.8, steer: 0.55, wander: 1.2, wanderFreq: 0.1,   // 생장점: 초속, 나무 쪽 조향, 노이즈 헤맴
      startLen: 6, preSim: 30, rootInset: 1.2,     // 뿌리에서 처음 길이, 시작 전 미리 자란 시간 (s), 가장자리 안쪽
      focusSpeed: 0.12,                            // focus 미리보기 성장 배율
      radius: 0.21, y: 0.26, taperNodes: 10,        // 튜브 반지름, 땅 위 높이(중심), 끝이 가늘어지는 점 수
      color: '#5A6A2C', deadColor: '#7A6040', tintJitter: 0.02,   // 줄기마다 명도 흔들림
      leafChance: 0.45, leafScale: 2.2, leafLift: 0.25, leafColor: '#6C8034', maxLeaves: 2200,
      climbReach: 1.4, climbSpeed: 0.55, helix: 0.42, spin: 1, climbTop: 0.97,   // 줄기에 닿는 거리, 감는 속도, 나선 기울기(rad), 줄기 높이 비율까지
      shake: Object.freeze({ dur: 0.7, amp: 0.55, hz: 3.2 }),   // 급하지 않은 덩굴 클릭 = 흔들리기만
      flower: Object.freeze({
        color: '#E01E16', core: '#FFD35A', emissive: '#4A0402',
        size: 1.6, per: 5, max: 90, bloomDur: 0.7,  // 꽃 지름 (m), 덩굴 하나에 꽃 수
        every: 6, maxUrgent: 3, minNodes: 30,       // FIELD: every초마다 땅을 기는 덩굴 하나에 꽃 (동시에 maxUrgent까지)
      }),
    }),
    cut: Object.freeze({ tipDur: 1.8, rootDur: 4, respawn: 7 }),   // 잘린 쪽·뿌리 쪽 시드는 시간, 새 덩굴이 돋기까지 (s)
  }),

  // --- 작품 6월 열의 (wt-b 배치 3, design-works m06.md §배치 3 재기획) -------------
  // 한여름 나무의 폭발 성장: Space Colonization(#13) 두 큰 가지 + Particle System(#22) [초안]
  w06: Object.freeze({
    seed: 606,
    // 나무 = 5월과 같은 골격(config.w05.tree, 같은 시드) 위에 아래 값만 덮어씀
    tree: Object.freeze({
      grow: 1.2,                                   // 한여름 크기 배율 (5월 나무 × 1.2)
      leaves: 520, leafScale: 2.4, leafTint: Object.freeze([0, 0.1]),   // 싱싱한 잎 가득
    }),
    // Space Colonization: 유인점(할 일) 두 덩어리 → 큰 가지 두 개 (k = 0 버그 수정 / 1 아트 디렉팅)
    sc: Object.freeze({
      clumps: Object.freeze([                      // 타원체 가운데·반지름 (작품 로컬 m), 유인점 수
        Object.freeze({ c: Object.freeze([-8, 15, 1.5]), r: Object.freeze([5.5, 4.5, 5]), n: 260 }),
        Object.freeze({ c: Object.freeze([8, 16, -1.5]), r: Object.freeze([5.5, 4.5, 5]), n: 260 }),
      ]),
      roots: Object.freeze([                       // 줄기 높이 비율, 처음 방향, 처음 마디 수
        Object.freeze({ y: 0.86, dir: Object.freeze([-0.75, 0.65, 0.12]), seed: 4 }),
        Object.freeze({ y: 0.95, dir: Object.freeze([0.75, 0.65, -0.12]), seed: 4 }),
      ]),
      step: 0.6, influence: 8, kill: 1.2, jitter: 0.12,   // 마디 길이, 유인점이 끄는 거리, 닿으면 사라지는 거리 (m), 방향 흔들림
      rate: 4.5,                                   // 누르는 동안 초당 세대 (계속 6 s ≈ 27세대 → 수관 대부분)
      focusRate: 0.35, focusMax: 5,                // focus 미리보기: 아주 느리게 몇 세대만 (그 뒤 FIELD는 거기서 이어짐)
      tipR: 0.05, pipe: 2.4, maxR: 0.6,            // 파이프 모델: 굵기 = tipR × 끝수^(1/pipe)
      maxNodes: 3500, doneFrac: 0.97,              // 유인점 97%가 닿으면 수관 완성
      leafTips: 3, leavesPer: 2, leafScale: 2.2, maxLeaves: 5200,   // 끝 수 ≤ leafTips인 마디에 잎
    }),
    attractors: Object.freeze({ show: true, color: '#FFF0B8', size: 0.6, opacity: 0.55 }),   // 유인점 = 희미한 빛 점
    sparkle: Object.freeze({ color: '#FFF4C0', hz: 2.4, max: 0.28 }),   // 수관 완성 → 잎 반짝임 (emissive)
    grass: Object.freeze({
      count: 3200, h: Object.freeze([0.5, 1.3]), edge: 2.2, clear: 1.6,   // 풀 포기 수·키 (m), 흙길·줄기에서 띄움
      denseR: 25, nearBias: 0.35,                  // 나무 둘레 denseR m 안이 빽빽, 먼 곳은 nearBias 비율
      colors: Object.freeze(['#5E9A3A', '#6FAE42', '#4E8A34', '#88B04A', '#A3B856']),
    }),
    pick: Object.freeze({ trunk: 2.2, crown: 6, crownY: 2 }),   // 누르기 판정: 줄기 선분·수관 구 (m)
    heatTime: 6,                                   // 계속 누름 6 s → 열 1 = 짧은 밤 (사용자 2026-12-03)
    coolTime: 5,                                   // 놓으면 1 → 0까지
    nightDur: 4,                                   // 짧은 밤 = 1.5시간 수면 (사용자 2026-12-03)
    night: Object.freeze({
      top: '#0A1230', bottom: '#24304E', sunElev: -10, sunIntensity: 0.08,
      dawnTop: '#4A5A92', dawnBottom: '#F3A574', dawnElev: 4, dawnIntensity: 0.8,
      leafDroop: 0.85,                             // 밤에 잎이 아래로 처지는 정도 (방향 섞기)
    }),
    sky: Object.freeze({ bottom: '#FFFFFF', weight: 0.35 }),   // 뜨거울수록 지평선이 하얗게 (FIELD에서만, 최대 0.35)
    // Particle System: 이미터 = 가장 최근 마디(가지 끝)
    particles: Object.freeze({
      count: 700, rate: 150, burst: 3.5, burstHeat: 0.82,   // 초당 방출 × (0.3 + 열), 열 > burstHeat면 × burst (폭주)
      life: 2.4, speed: 2.4, lift: 0.9, drag: 0.7, spread: 0.9,   // 수명 s, 초속 m/s, 위로 뜨는 가속(음의 중력), 감쇠 1/s
      size: 0.6, pollen: '#FFD54A', heat: '#FFF1D2', heatShare: 0.35,
      recent: 160, overheatBurst: 160,             // 이미터 후보 = 최근 마디 수, 열 1 순간 한꺼번에
    }),
    shimmer: Object.freeze({
      color: '#FFF4DA', base: 0.05, hot: 0.22, speed: 2.2,
      planes: Object.freeze([[0, 6, -6, 22, 9], [-14, 5, -30, 40, 10], [16, 6, -48, 50, 12], [0, 7, -66, 80, 14]]),   // [x, y, z, 폭, 높이]
    }),
    closeView: Object.freeze({ y: 10, distance: 50, height: 12, dur: 1.4 }),   // 첫 누름 → 나무 가까이 (ctx.view)
    hintEvery: 0.2,                                // 안내 줄(열기) 갱신 간격 (s)
  }),

  // --- 9월 고뇌 작품 (design-works m09.md §배치 2 퀄업, wt-e) [초안] ---------
  w09: Object.freeze({
    scarecrow: Object.freeze([0, 0, 0]),   // 작품 로컬 (m) — z는 가장 가까운 둔덕 꼭대기로 맞춤
    sway: 0.03,                // 허수아비 바람 흔들림 (rad)
    // fBm 대지 (#06): 작품 자체 메시. 높이 = lift + amp·(1 + fbm) (가장자리에서 평지로), 160 m 너머에서 world 바닥 아래로 가라앉음
    land: Object.freeze({
      seed: 909,
      octaves: 4, lacunarity: 2, gain: 0.5,
      amp: 1.5,                // 진폭 (m) — 높이 0..2·amp
      scale: 0.016,            // 첫 옥타브 주파수 (1/m) → 큰 굴곡 ≈ 60 m
      lift: 0.04,              // world 바닥(y=0) 위로 띄움 — 겹쳐 깜빡임 방지
      edgeTaper: 18,           // 흙길 쪽 가장자리에서 평지로 내려앉는 폭 (m) — 옆 밭에서 둑처럼 보이지 않게
      innerTaper: 7,           // 마당 쪽
      flatR0: 150, flatR1: 178,   // 이 반지름 사이에서 fBm 굴곡이 평지로 잦아듦 (통합: 굴곡째 가라앉으면 끝이 톱니 덩어리로 보임)
      sinkR0: 178, sinkR1: 245, sinkDepth: 5,   // 이 반지름 사이에서 world 바닥 아래로 가라앉음 (바깥 땅이 지평선을 이어받음)
      fogR0: 150, fogR1: 215,  // 이 반지름 사이에서 색이 안개색으로 녹음 (바깥 땅과 이음매 없이)
      cols: 97,                // 가로 정점 수 (줄 = 고랑 반 간격)
      colorLow: '#8A6534', colorHigh: '#DDB868', contrast: 1.9,   // 낮은 곳 → 높은 곳 색, 대비
    }),
    // 고랑: 대지 격자의 줄이 곧 고랑 (꼭대기·골 번갈아) → 대지를 따라 휨
    furrow: Object.freeze({
      innerGap: 1.0,           // 마당 가장자리에서 첫 고랑까지 (m)
      edgeMargin: 1.1,         // 부채꼴 옆 경계(흙길)에서 띄움 (m)
      spacing: 0.55,           // 고랑 간격 (m)
      ridgeH: 0.22,            // 둔덕 높이 (m)
      fadeR0: 150, fadeR1: 220,   // 이 반지름 사이에서 둔덕이 평평해짐 (먼 줄 모아레)
      topShade: 1.14, troughShade: 0.7, farStripe: 0.25,   // 꼭대기·골 밝기, 먼 곳에 남기는 줄무늬 비율
      color: '#FFFFFF',        // 정점색에 곱함
      jitter: 0.06,            // 줄마다 밝기 흔들림
    }),
    // Flow Field (#01): v = 바람 + fBm 높이의 회전. 유선을 미리 적분, 셰이더가 짧은 꼬리를 흘림
    flow: Object.freeze({
      count: 3600,             // 바람 결 줄 수
      rMax: 205,               // 마당 중심에서 이 반지름까지
      steps: 18, step: 1.3,    // 적분 단계 수·한 걸음 (m) → 줄 길이 ≈ 22 m
      eps: 0.8,                // 기울기 차분 간격 (m)
      windAngle: -0.35,        // 바람 방향 (로컬 XZ, rad: 0 = +X) — 관람자 기준 왼→오, 살짝 먼 쪽
      windW: 1.0, curlW: 9.0,  // 바람·회전 가중치 (기울기는 m/m라 크게)
      hMin: 0.15, hMax: 0.9,   // 땅 위 높이 (m)
      speed: 0.09,             // 꼬리가 줄을 지나는 빈도 (1/s, 줄 길이 기준)
      tail: 0.22, gap: 0.5,    // 꼬리 길이·쉼 (줄 길이 비율)
      focusRate: 0.45,         // SELECT 정면에서 느리게 미리 돎
      nearFade: Object.freeze([5, 16]),   // 카메라에서 이 거리 사이 줄은 흐리게 (m)
      color: '#F6E2A8', opacity: 0.9,
    }),
    // TSP Art (#31): 앞으로 갈 지점 = Poisson 말뚝 (희미). 허수아비에서 시작하는 한붓 경로를 미리 계산
    stakes: Object.freeze({
      seed: 919,
      count: 200,              // 말뚝 수 (허수아비 제외, 넘치면 먼 것부터 버림)
      minDist: 7.5,            // 말뚝 사이 최소 간격 (m) — 구간 하나 ≈ 이 정도
      range: 95,               // 허수아비에서 이 반지름 안
      rMax: 150,               // 마당 중심에서 이 반지름 안 (fBm 대지가 평지로 잦아들기 전)
      innerGap: 6,             // 마당 가장자리에서 띄움 (m)
      edge: 2.5,               // 흙길에서 띄움 (m)
      r: 0.05, h: 0.75, lean: 0.25,   // 말뚝 반지름·높이 (m), 기울기 (rad)
      colorFar: '#E9D7A6', colorNext: '#FFF6DA', colorDone: '#5C4630',   // 앞으로 갈 · 다음 · 지나온 말뚝
    }),
    tsp: Object.freeze({
      twoOptPasses: 12,        // 2-opt 다듬기 최대 반복
      step: 0.3,               // 고랑 띠가 대지 높이를 따라가는 간격 (m)
      lift: 0.05,              // 대지 위로 띄움 (m)
      halfW: 0.35,             // 고랑 반폭 (m) — 가까이에서
      screenHalf: 0.0028,      // 거리 1 m당 최소 반폭 (≈ 2.4 px @ 720p, fov 45) — 부감에서도 가는 선 하나
      digDur: 0.8,             // 클릭 한 번에 한 구간 파는 시간 (s)
      stampAt: 10,             // 이만큼 이어 그으면 수확 도장
      trench: '#2E2015', berm: '#9A7448', fresh: '#22180F', freshLen: 2.5,   // 속흙 · 파 올린 흙 · 막 판 자리 (m)
      fogK: 0.3,               // 안개를 이만큼만 받음 (먼 데서도 선이 읽히게)
    }),
    turnRate: 2.5,             // 허수아비가 다음 말뚝 쪽으로 도는 빠르기 (1/s)
    clickPx: 6,                // 이 픽셀 이하로 움직였으면 클릭 (드래그는 궤도 카메라)
    // FIELD 진입 후 천천히 물러남 (ctx.view). target = 허수아비 기준 밭 바깥쪽(-Z) → 헛간이 가리지 않고 지평선이 위쪽에
    view: Object.freeze({ delay: 1.2, target: Object.freeze([0, 0, -62]), distance: 86, height: 9, dur: 12 }),
  }),

  // --- 10월 해탈 작품 (design-works m10.md §배치 2 퀄업, wt-e) [초안] -------
  w10: Object.freeze({
    bench: Object.freeze([0, 0, 36]),       // 멈춘 작업대 (작품 로컬) — 밭 안쪽 1/3 (반지름 51.5)
    benchScale: 1.3,
    // 와이어프레임 상자 탑 (= 그려지지 않은 아트 에셋, 늘어나는 개발 항목) — 밭 곳곳 [x, z, 크기 배율]
    towers: Object.freeze([
      Object.freeze([1.5, 29, 0.8]), Object.freeze([-21, 18, 1.2]), Object.freeze([19, 6, 1.3]),
      Object.freeze([-7, -22, 1.6]), Object.freeze([31, -44, 1.8]), Object.freeze([-34, -52, 1.9]),
    ]),
    tower: Object.freeze({
      columns: Object.freeze([[-0.7, -0.1], [0.05, -0.7], [0.75, 0]]),   // 탑 하나의 기둥 3개 (크기 배율 곱함)
      sizeMin: 0.6, sizeMax: 1.05,          // 상자 한 변 (m, 크기 배율 곱함)
      jitter: 0.16, yaw: 0.4,               // 쌓일 때 어긋남 (m, rad)
      start: 150, max: 300,                 // 처음 상자 수, 최대 (그 뒤로는 안 늘어남)
      addEvery: 1.2,                        // 관람 중(focus·field) 이 초마다 하나 추가 (탑을 돌아가며)
      dropH: 1.8, dropDur: 0.8,             // 새 상자가 내려앉는 높이·시간
      hop: Object.freeze({ every: 1.6, h: 0.35, dur: 0.9 }),   // 가끔 한두 개가 들썩임 (높이 = 상자 키 비율)
      color: '#EFE4C8', glow: '#FFD98A',    // 선 색, 놓아주기 게이지가 찰수록 이 색으로
      opacity: 0.9,
      tremble: 0.06,                        // 게이지 가득일 때 탑 떨림 (m)
    }),
    release: Object.freeze({
      hold: 3.0,                            // [초안] 게이지가 차는 시간 (s) — m10.md §미정
      drain: 2.0,                           // 손을 떼면 차오른 속도의 이 배로 빠짐
      stagger: 2.5,                         // 위 상자부터 차례로 떠남 (아래일수록 늦게, s)
      launchUp: 5, launchOut: 2,            // 떠날 때 처음 속도 (m/s)
      toWhite: 2.0,                         // 금빛이 본래 빛으로 돌아가는 시간 (s)
      lightIn: 1.5,                         // 빛이 켜지는 시간 (s)
    }),
    // Boids (#28): 분리·정렬·응집 + 밭 위 한 바퀴(목표점) + 위쪽 목표 힘. 이웃 = 격자 버킷(칸 = viewR)
    boids: Object.freeze({
      sep: 1.5, ali: 1.0, coh: 1.0, seek: 1.1, up: 0.02,
      sepR: 2.6, viewR: 8,                  // 분리 반경, 이웃 반경 (m)
      maxSpeed: 14, maxForce: 16,           // m/s, m/s²
      floor: 2.5,                           // 이 높이 아래로 내려가지 않게
      lap: Object.freeze({ center: Object.freeze([0, 14, -8]), rx: 26, rz: 46, rise: 12, start: 0.0, dur: 15 }),   // 한 바퀴 (ease-in-out, s)
      scatter: Object.freeze({ ease: 3.0, up: 0.9, sepMul: 2.2, spread: 2.0, fade: 5.0 }),   // 한 바퀴 뒤 하늘로 흩어짐
    }),
    // Easing (#03): 다 흩어진 뒤 바람·낙엽 시간 배율이 smoothstep으로 floor까지 → 빛 → 도장
    calm: Object.freeze({ dur: 4.5, floor: 0.06, lightAt: 2.0 }),
    view: Object.freeze({ distance: 10, height: 3.5, dur: 6 }),   // 고요해질 때 작업대 빛으로 다가가는 ctx.view
    light: Object.freeze({ color: '#FFD98A', glow: 1.8, core: 0.07 }),   // 작업대 위 작은 빛 (스프라이트 크기·핵 반지름 m)
    leaves: Object.freeze({
      count: 700, top: 16, nearBias: 1.6,   // 밭 전체 낙엽, 떨어지기 시작하는 높이 (m), 마당 쪽 몰림 (1 = 고르게)
      fall: 0.8, drift: 0.9, size: 0.32,
      colors: Object.freeze(['#C8642A', '#A8432A', '#D89A3A', '#8A5A34']),
    }),
  }),

  // --- 11월 쇄신 작품 (design-works m11.md, 배치 2 wt-f) [초안] --------------
  // 작품 로컬: 마당 중심 = (0, 0, +87.5), 부채꼴 반지름 15~160 (sector.contains)
  w11: Object.freeze({
    // 쟁기: 밭을 가로질러 3줄 왕복 (줄 z = passes, 마당 쪽부터). 줄 끝에서는 흙길을 따라 다음 줄로
    plow: Object.freeze({
      passes: Object.freeze([36, -8, -50]), // 갈아엎는 줄의 로컬 z (m)
      edge: 3,                              // 흙길에서 떨어져 도는 거리 (m)
      speed: 18, transitSpeed: 30,          // 갈아엎을 때 / 다음 줄로 옮길 때 (m/s) — 배치 3: 40·80 타임랩스 → 카메라가 따라갈 만큼 느리게
      turn: 0.35,                           // 모서리에서 방향을 트는 시간 반폭 (s)
      scale: 6.4,                           // m11_plow.glb (길이 2.5 m) 배율 — 배치 3: 4 × 1.6 (≈ 16 m)
      bob: 0.03,                            // 흙 위 덜컹임 (glb 단위)
      glow: 16, glowColor: '#6FA8FF',       // 밤에 쟁기를 읽히게 하는 밑 빛 (m)
    }),
    // 옛 작물: 호를 따라 줄지어 (옛 프로젝트의 정돈된 줄)
    crops: Object.freeze({
      r0: 19, r1: 156, rowGap: 5,           // 줄 반지름 범위·간격 (m)
      gap: 3.8,                             // 줄 안 간격 (m)
      edge: 2.2,                            // 흙길에서 떨어지는 거리 (m)
      jitter: 0.7,
      scaleMin: 2.0, scaleMax: 2.7,         // m11_oldcrop.glb (높이 1.13 m) 배율
      lean: 0.18,
      shards: 6,                            // 보조 Voronoi: 작물 하나를 나누는 조각 수
      breakDur: 1.5,                        // 조각나 가라앉는 시간 (s)
      jitterAt: 0.25,                       // 같은 땅 조각 안에서 늦는 정도 (s)
      leftCrops: 0.22,                      // 남는 조각을 가진 작물 비율
      leftShards: 0.5,                      // 그 작물에서 끝내 남는 조각 비율 (아깝지만 버림)
      night: '#2A3550', nightGlow: 0.35,    // 밤에도 실루엣이 읽히게 아주 약한 자체 발광
      glow: '#CFE2FF',                      // 갈라질 때 번쩍임 · 남은 조각 반짝임
      toss: 0.45, tossOut: 2.2,             // 배치 3: 조각이 튀는 높이·바깥 거리 배수 (작물 glb 단위, 배치 2 = 0.12·1)
    }),
    // 보조 Voronoi: 옛 밭을 땅 조각으로 나눔 (지터 격자 씨앗) — 쟁기 줄에서 균열이 퍼짐
    voronoi: Object.freeze({
      cell: 13, jitter: 0.4,                // 씨앗 격자 간격 (m), 칸 안 흔들림 비율
      crackSpeed: 24,                       // 쟁기 줄에서 균열이 퍼지는 빠르기 (m/s)
      crackW: 0.12,                         // 균열 선 반폭 (m)
      soil: '#2B2420', soilAlpha: 0.42,     // 갈아엎은 흙 (조각이 가라앉은 자리)
      crack: '#141010', crackHot: '#DDEBFF',
    }),
    // 주 WFC: 부채꼴 로그-극좌표 격자 (칸이 거의 정사각, 밭 가운데 ≈ 8 m)
    wfc: Object.freeze({
      cols: 8, r0: 15.5, r1: 159.5,         // 각도 칸 수, 격자 반지름 범위 (고리 수는 정사각에 가깝게 자동)
      // 타일 가중치: 빈 칸 · 직선(지름 방향) · 직선(호 방향) · 굽은 고랑 4 · 교차
      weights: Object.freeze([2.2, 2.4, 3.4, 1.3, 1.3, 1.3, 1.3, 0.5]),
      seed: 1111,
      stepDt: 0.05,                         // 쟁기가 지나는 동안 칸 하나 결정 간격 (s)
      spreadDur: 3.2,                       // 쟁기가 끝난 뒤 나머지 칸이 다 결정되는 시간 (s)
      flash: 0.45,                          // 결정 순간 번쩍임 (s)
      // focus 미리보기: 칸 하나씩 결정 → 잠깐 머묾 → 하나씩 지워짐 → 쉼 (반복)
      preview: Object.freeze({ step: 0.12, hold: 4, eraseStep: 0.05, rest: 1.5, flashSteps: 2.5, awareLead: 8 }),
    }),
    // 바닥 청사진 셰이더 (설계도 모눈 + 격자 + 고랑 선)
    blueprint: '#6FA8FF', blueprintDim: '#3E5F8A', flash: '#E8F2FF',   // palette BLUEPRINT
    paperStep: 4,                           // 설계도 모눈 간격 (m)
    alpha: Object.freeze({ paper: 0.22, grid: 0.4, stub: 0.55 }),
    pathHalf: 1.0,                          // 흙길 쪽 가장자리를 비우는 거리 (m)
    fogMix: 0.45,                           // 안개를 덜 받음 (부감에서 청사진이 읽히게)
    // 남은 조각 빛무리 (Points)
    sparkle: Object.freeze({ size: 2.4, color: '#CFE2FF', hold: 2.2, fade: 1.6 }),
    rewind: 2.0,                            // 되감기 속도 배수
    // 배치 3: 쟁기 날 뒤 흙이 뒤집혀 솟는 띠 (줄마다, tau 셰이더)
    wave: Object.freeze({
      halfW: 2.2,                           // 띠 반폭 (m) → 폭 4.4 m ([초안] 3 m — 16 m 쟁기 옆에서 가늘어 키움)
      height: 1.0,                          // 솟는 높이 (m) ([초안] 0.6 m — 따라가는 시점에서 잘 안 보여 키움)
      rise: 0.3, settle: 1.4,               // 날 뒤에서 솟는 시간 · 가라앉는 시간 (s)
      resid: 0.18,                          // 가라앉은 뒤 남는 이랑 높이 비율
      back: 0.1,                            // 날이 쟁기 원점보다 뒤에 있는 거리 (glb 단위)
      step: 0.45, rows: 12,                 // 띠 격자: 길이 방향 간격 (m) · 가로 칸 수
      lift: 0.05,                           // 바닥 위로 띄움 (m)
      color: '#3A2416', emissive: '#1A120C', topShade: 1.35,   // 어두운 속흙 · 밤에도 읽히는 약한 자체 빛 · 솟은 꼭대기 밝기
    }),
    dust: Object.freeze({
      perM: 7,                              // 줄 1 m당 입자
      y: 0.3, spread: 0.25,                 // 시작 높이 (m) · 날 지난 뒤 늦게 튀는 정도 (s)
      up: 2.2, side: 1.6, back: 1.2,        // 위·볏 쪽·뒤로 튀는 빠르기 (m/s)
      drag: 1.6, fall: 0.35,                // 공기 저항 (1/s) · 가라앉음 (m/s²)
      life: 1.6,                            // 수명 (s)
      size: 1.1, color: '#A08A72', opacity: 0.55,
    }),
    // 배치 3: 카메라가 쟁기를 비스듬히 따라감 (ctx.view 연속 호출 — 카메라 코드는 그대로)
    follow: Object.freeze({
      approach: 1.1,                        // 착지 시점 → 따라가기 자리까지 (s)
      aim: 0.8,                             // 다가가는 동안 쟁기가 갈 자리를 이만큼 앞서 겨눔 (비율)
      distance: 34, height: 15,             // 표적까지 거리 · 표적 기준 카메라 높이 (m) — 방향은 지금 시점 방향 유지
      lookY: 1.2,                           // 표적 높이 (m)
      lead: 5,                              // 쟁기 앞쪽으로 표적을 당김 (m)
      smooth: 0.35,                         // 표적 스프링 시간 상수 (s)
      interval: 0,                          // ctx.view 다시 건네는 간격 (s, 0 = 매 프레임 dur 0) — [초안] 0.3은 구간마다 가감속이 생겨 끊김
      hold: 0.8,                            // 쟁기가 멈춘 뒤 머문 다음 착지 시점으로 (s)
    }),
    clickPx: 6,
  }),

  // --- 12월 여명 작품 (design-works m12.md §배치 3 재기획, wt-d) [초안] ------------
  // 작품 로컬: 마당 중심 = (0, 0, +87.5), 부채꼴 반지름 15~160 (sector.contains). 작은 새 밭 = 반지름 46~82
  w12: Object.freeze({
    // 작은 새 밭 (m12_plot.glb, 원점 = 마당 중심 → 런타임 로컬 (0, 0, 87.5)) — m12_plot.py와 같은 값
    //   FIELD 기본 시점(화면 아래 끝 ≈ 반지름 42)에서 밭 전체가 보이게 안쪽 호 46
    plot: Object.freeze({ r0: 46, r1: 82, edge: 3, board: 0.22, soil: 0.46 }),
    // 주 Reaction-Diffusion (Gray-Scott, CPU 격자 → DataTexture). V = 녹음(따뜻함), U = 눈
    rd: Object.freeze({
      cell: 0.42,                           // 격자 한 칸 (m) → 밭 상자 ≈ 137 × 95칸
      du: 1.0, dv: 0.5, kill: 0.061,        // 확산 계수 · 제거율 k
      feedMin: 0.040, feedMax: 0.058,       // 공급률 F: 해 진행 0 → 1 (높을수록 무늬가 촘촘히 채움)
      stepsMin: 20, stepsMax: 120,          // 초당 반응확산 단계 수: 해 진행 0 → 1 (= 실질 진행 속도)
      maxPerFrame: 6,                       // 프레임당 최대 단계 (헤드리스·느린 프레임 보호)
      seeds: 18, seedR: 2, seedIn: 3,       // 처음 녹는 자리 수 · 반지름(칸) · 밭 가장자리에서 안쪽 (칸)
      vLo: 0.2, vHi: 0.35,                  // V → 녹음 0..1 (누적 최댓값 = 다시 얼지 않음) — 낮추면 지나간 파동 자리까지 다 녹아 무늬가 뭉개짐
      melted: 0.5,                          // 이 녹음 이상이면 녹은 칸 (눈 셰이더 경계와 같은 값)
      done: 0.55,                           // 녹은 칸 비율이 이 이상이면 다 녹음 → 남은 눈이 걷히고 씨앗 모임
                                            //   (Node 시험: F 0.040 ≈2250단계 · 0.050 ≈750 · 0.058 ≈700 → 해 높음 ≈6 s, 낮음 ≈2분)
      focusSteps: 8, focusCap: 0.1,         // SELECT 정면 미리보기: 초당 단계 · 녹은 비율 상한
      seed: 1212,
    }),
    // 눈 덮개 (밭 안, 흙 위) — 녹음 텍스처를 읽어 녹은 자리를 뚫고, 경계는 젖은 물기
    snow: Object.freeze({
      y: 0.52, color: '#EEF2FA', roughness: 0.92,
      wet: '#6F7E96', wetRough: 0.22, rim: 0.16,   // 녹는 경계 물기 색 · 거칠기 · 폭 (녹음 단위)
      sweep: 2.6,                           // 다 녹은 뒤 남은 눈이 걷히는 시간 (s)
    }),
    // 새싹: 밭 안 고른 격자(흔들림)에 놓이고, 그 칸이 녹으면 타임랩스로 돋음 (InstancedMesh)
    sprout: Object.freeze({
      spacing: 1.35, jitter: 0.45,          // 간격 · 흔들림 (간격 비율)
      hMin: 0.8, hMax: 1.3,                 // 다 자란 키 (m, 멀리서 읽히게 과장)
      bornAt: 0.6,                          // 그 칸 녹음이 이 이상이면 돋음
      grow: 1.3,                            // 돋아서 다 자라는 시간 (s)
      color: '#8FCB6A', tipGlow: '#FFD58A',
    }),
    // 새싹 끝 빛 점 = Shape Morphing 재료 (Points)
    tip: Object.freeze({ size: 0.9, color: '#FFD58A' }),
    // 보조 Shape Morphing: 새싹 끝 빛 점 → 3월 씨앗 모양(크게, 돌며) → 밭 가운데로 내려앉아 심김 → 도장
    gather: Object.freeze({
      times: Object.freeze([2.6, 4.0, 5.6]),   // 씨앗 모양 다 모임 · 내려앉기 시작 · 심김 (s, 모임 시작 기준)
      stagger: 0.9,                         // 점마다 늦게 출발 (s)
      hoverY: 9, arc: 5,                    // 씨앗 모양이 뜨는 높이 · 날아가는 호 높이 (m)
      seedBig: 22, seedPlant: 5,            // 씨앗 배율 (m03_seed 0.42 m): 떠 있을 때 · 심긴 뒤
      bury: 0.35,                           // 심긴 씨앗이 묻히는 비율 (키 대비)
      halo: 6, haloColor: '#FFD9A0',        // 심긴 씨앗 빛무리 (m)
    }),
    // 해 (마우스를 위로 올릴수록 떠오름) — 바깥 호 너머 지평선
    sun: Object.freeze({
      dist: 230, x: 18,                     // 밭 가운데에서 -Z 거리, 옆으로 비킴 (m)
      elevMin: -6, elevMax: 12,             // 해 고도 (°)
      radius: 7, glow: 90, rays: 150,       // 원반 반지름, 빛무리·광선 스프라이트 크기 (m)
      color: '#FFF1C8', glowColor: '#FFC27A',
      ndcMin: -0.7, ndcMax: 0.7,            // 마우스 ndc.y 이 범위 → 0..1
      follow: 1.6,                          // 따라가는 빠르기 (1/s)
    }),
    // 하늘 override: 해 진행 0 / 0.5 / 1 (지평선 남색 → 분홍 → 금빛)
    sky: Object.freeze({
      top: Object.freeze(['#0B1430', '#34407A', '#86A8D8']),
      bottom: Object.freeze(['#1B2A55', '#F2A6A0', '#FFD98A']),
      sunIntensity: Object.freeze([0.25, 0.8, 1.4]),
    }),
    // 밭 전체 눈밭: 바닥 반짝임(이슬·눈 결정) + 공중 다이아몬드 더스트 (GPU에서 움직임)
    glitter: Object.freeze({
      ground: 2600, air: 500, size: 0.6, airTop: 14, fall: 0.5,
      night: '#9FB4E8', day: '#FFE2B0',
    }),
    tint: Object.freeze({ dawn: '#F2A6A0', day: '#FFD98A', alpha: 0.2 }),   // 해가 오르면 눈밭 분홍 → 금빛
    fogMix: 0.5,                            // 새싹·빛 점이 안개를 덜 받음 (SELECT 부감)
  }),
  // --- 1학기 공용 나무 키트 (배치 3 계약, works/_tree.js — 소유 wt-a, 추가만) ---------
  // 3·4·5·6월이 같은 씨앗·나무껍질·잎 재질을 쓴다 (design-works §2 배치 3 재기획 "한 그루 이야기")
  tree: Object.freeze({
    seed: Object.freeze({ path: 'models/m03_seed.glb', glow: '#FFC978', glowIntensity: 0.8 }),
    // 재질 상태: fresh(싱싱) · dry(마름) · dead(죽음)
    bark: Object.freeze({
      fresh: '#6B4A32', dry: '#7D6A58', dead: '#5C5550', roughness: 0.95,
    }),
    leaf: Object.freeze({
      fresh: '#5E9E45', dry: '#B89A4E', dead: '#7A5634', roughness: 0.75,
      size: 0.35,                // 잎 한 장 길이 (m, 인스턴스 배율 1)
      jitter: 0.12,              // 잎마다 색 흔들림 (0..1, 인스턴스 색)
    }),
    branch: Object.freeze({ radial: 6, minR: 0.015 }),   // 가지 원통 둘레 분할 · 최소 반지름 (m)
  }),

  // --- C안 (배치 5 계약, design-overview §2-0·2-6·2-7 · design-camera §2 C안) -------------
  // 렌더러 (성능 예산: 허브·무대 공통)
  render: Object.freeze({
    maxPixelRatio: 1.5,
  }),
  // 허브 ↔ 무대 전환 카메라. 포즈 = camera.js { h, s, y, ls, ly } (heading 방향 직선 위 카메라·시선)
  stageMove: Object.freeze({
    loadTimeout: 15,        // 배치 7 A11: 무대 로드가 이 초를 넘으면 안내 후 SELECT로 (camera.js awaitStage)
    // 문 진입 (사용자 2026-12-09 "달마다 빛나는 문"): 허브 곡선이 그 달 문 앞(눈높이)에서 멈추고,
    // 문이 열리며 카메라가 문간을 지나 문빛(덮개)에 잠긴 뒤 무대로. 포즈 = 문 앞 doorFront · 문 너머 doorThrough (camera.js)
    drop: Object.freeze({ dur: 2.4, c1: Object.freeze({ y: 14, s: 26 }), c2: Object.freeze({ y: -8, s: 16 }) }),   // SELECT → 문 앞 (헛간 위 ≥ 18 m 지나감 — 하늘 섬 SELECT 기준)
    pass: Object.freeze({ dur: 1.0, ease: 'in', veilFrom: 0.3, veilTo: 0.95 }),   // 문 앞 → 문 너머: 점점 빨라지며 빛에 잠김
    back: Object.freeze({ dur: 1.0, ease: 'out', veilTo: 0.6 }),                    // 문 너머 → 문 앞 (RISE): 빛에서 뒤로 빠져나옴
    rise: Object.freeze({ dur: 2.2 }),                                               // 문 앞 → SELECT (drop 곡선 거꾸로)
    switch: Object.freeze({ dur: 2.6, lift: 22, back: 12, veilOut: 0.3 }),            // 문 너머 → 하늘 → 옆 달 문 앞 (꼭대기 기준 높이·마당 쪽으로)
    slide: Object.freeze({ dur: 0.8, back: 0.45, lift: 0.18 }),   // 무대 안: 대표 구도에서 거리 × back만큼 뒤·× lift만큼 위에서 미끄러져 착지
    waitDots: 0.25,                                            // 로드가 이만큼 늦으면 "…" 표시 (s)
  }),
  // 달마다 빛나는 문 (src/hub/doors.js, models/door.glb — 사용자 2026-12-09) [초안]
  door: Object.freeze({
    path: 'models/door.glb',
    r: 32,                  // 마당 중심에서 거리 (부채꼴 중심선 위, 문 앞면 = 마당 쪽)
    scale: 2.2,             // glb 배율 (문간 1.4 × 2.6 m → 3.1 × 5.7 m)
    eyeY: 2.95,             // 문 앞·문 너머 카메라 눈높이 (문간 가운데)
    front: 8,               // 문 앞 카메라 거리 (m)
    through: 4,             // 문 너머 카메라 거리 (m)
    lookAhead: 30,          // 문 너머에서 앞을 보는 거리 (m)
    ajar: 0.3,              // 평소 문 열림 (rad) — 틈으로 빛이 샘
    open: 1.75,             // 다 열림 (rad, 마당 반대쪽으로)
    openFrom: 0.72,         // DROP 곡선 진행 이 지점부터 열림 (끝까지)
    closeTo: 0.4,           // RISE·SWITCH 곡선 진행 이 지점까지 닫힘
    light: Object.freeze({ mix: 0.3, white: '#FFF6E2', strength: 1.05 }),   // 문빛 = 그 달 지평선색을 white 쪽으로 mix, 문간 밝기 배율
    halo: Object.freeze({ w: 2.6, h: 1.5, y: 0.5, alpha: 0.55 }),           // 문간 앞 후광 (문간 크기 배율·세로 중심 비율·세기)
  }),
  // 무대 공용 기본값 (stages/_stage.js) — 달마다 load()에서 바꿔 씀
  // 전환 덮개 구름 (기획서 v3 §10 — 사용자 2026-12-10 ★, 모든 전환): #veil-clouds 두 겹이 덮개 진행량을 따라 화면 밖으로 커짐 (CSS만, draw 0)
  veilClouds: deepFreeze({
    grow: [1.4, 2.4],       // 겹별 확대: 덮개 누적 진행(들어감 + 걷힘, 0..2)당 배율 (먼 겹, 가까운 겹)
    opacity: 0.9,           // 구름 최대 불투명도
    rise: 1.8,              // 덮개 a × rise까지 빨리 짙어짐 (덮개보다 먼저 보이게)
    white: 0.8,             // 밝은 덩이 = 흰빛 불투명도 (어두운 덩이 = 덮개 색)
  }),
  // 엔딩 (design-ui — 사용자 2026-12-10 ★: 8번째 도장 뒤 마당으로 돌아온 순간 · 처음으로(R) = 도장 비우고 입구)
  ending: deepFreeze({
    month: 12,              // 카메라가 돌아갈 달 (해 뜨는 쪽)
    rise: 5.0,              // 하늘이 금빛 새벽으로 바뀌는 시간 (s) — 배치 7 d3: hubUi.ending.dawnAt부터
    textDelay: 8.4,         // 엔딩 시작 뒤 문구가 나오기까지 (s) — 배치 7 d3: 부감·문빛·도장 펄스 뒤
    sky: { top: '#F2C99A', bottom: '#FFD98A', sunElev: 22, sunIntensity: 1.7, weather: 0 },   // sky.override (weight 0 → 1)
  }),
  stage: Object.freeze({
    radius: 17,             // 가꾸는 밭 반지름 (m) — 그림자 맵·조명 거리 기준 (= land.fieldR)
    skyRadius: 900,
    fogNear: 40, fogFar: 260,
    intro: Object.freeze({ dur: 5, delay: 0.6, skipIfStamped: false, rush: 0 }),   // 배치 10b (사용자 2026-12-12 "클릭하거나 방향키를 눌러도 변하는 속도가 느려야"): rush 0 = 변화 중 인터랙션이 변화를 빨리 감지 않음 · skipIfStamped false = 도장 있는 달 재방문도 같은 속도로 (배치 7 A8 '재방문 = 바로' 폐기) · 이전 달 → 이 달 변화 (s) — 착지(onEnter) 뒤 delay 기다렸다 dur 동안 (배치 6 피드백 2라운드)
    shadow: Object.freeze({ mapSize: 2048, margin: 1.25, bias: -0.0004, normalBias: 0.03 }),
    // keyAz = 키 방위 (rad, 0 = 관람자 반대쪽 −Z, π = 관람자 쪽 +Z) — 배치 7 A2: 카메라 쪽 3/4 앞. 림은 뒤 (rimAz)
    light: Object.freeze({ hemi: 0.9, key: 2.2, rim: 0.9, keyAz: 2.45, rimAz: -0.7 }),
    // 배치 7 A4: 툰 밴딩 (ShaderChunk YOF_TOON — 무대 재질만, 허브 제외). 달 config toon: false = 끔. ?toon=off
    toon: Object.freeze({ bands: 3, soft: 0.06, keep: 0.15 }),
    // 배치 7 A5: 깊이 Sobel 윤곽선. px = 두께, ink = 잉크색, edge = 상대 깊이차 smoothstep, fade = 이 거리(m)부터 사라짐. 달 config outline: false = 끔. ?outline=off
    outline: Object.freeze({ px: 1, ink: '#2a1e16', strength: 0.85, edge: [0.06, 0.16], fade: [30, 70] }),
    // 배치 7 A3: 색보정 공용값 (항등). 달별 값 = src/config/stages/mXX.js grade. ?grade=off
    grade: Object.freeze({ sat: 1, con: 1, lift: 0, gain: 1, split: 0 }),
    orbit: Object.freeze({ minDistance: 10, maxDistance: 42, minPolar: 0.55, maxPolar: 1.45, azimuth: 0.9 }),
    viewDur: 1.2,           // ctx.view 기본 이동 시간 (s)
    post: Object.freeze({
      msaa: 4,              // 배치 7 A1: 무대 composer 렌더 타깃 samples (0 = 끔). ?msaa=0
      beat: Object.freeze({ peak: 1.2, dur: 1.2, vignette: 0.6 }),   // 배치 7 A7: 도장 순간 블룸 세기 꼭짓점 · 길이(s) · 비네트 남는 비율
      bloom: Object.freeze({ strength: 0.55, radius: 0.4, threshold: 0.9 }),   // 빛나는 것만 (밝기 문턱)
      vignette: Object.freeze({ amount: 0.38, start: 0.45 }),   // 가장자리 곱셈 어둡게: 화면 가운데에서 start(대각 비율)부터 amount까지
    }),
    // 분위기 (기획서 v3 §10 결정 2 — 사용자 2026-12-10 ★): 땅은 그대로, 하늘 섬 분위기만. buildStage opts.mood로 달마다 덮어씀(false = 끔)
    mood: deepFreeze({
      pastel: { amount: 0.22, top: '#C7B9E6', mid: '#E4D6EE', horizon: '#F5E9D8' },   // 그 달 하늘 3색을 파스텔 쪽으로 (안개도 같은 지평선색)
      motes: { count: 360, r: 30, y: [0.4, 9], size: 0.07, maxPx: 6, opacity: 0.42, color: '#FFF2CF', drift: 0.6, speed: 0.12, seed: 515 },   // 떠다니는 빛 입자 (GPU 이동, 블룸 문턱 아래)
      rocks: { count: 6, r: [260, 360], arc: 1.2, elev: [0.025, 0.07], size: [4, 10], color: '#6C6880', mix: 0.55, bob: 0.8, bobSpeed: 0.12, seed: 91 },   // 먼 하늘 떠 있는 바위 실루엣 (관람자 앞 −Z 쪽 ±arc rad, 안개 안 받음 → 지평선색과 섞어 공기 원근)
    }),
  }),
  // 무대 땅 (stages/_land.js — 사용자 2026-12-09 "원을 자른 일부분이 아니라 그냥 땅을 가꾸는 모습", "평지 말고 월별 상태에 따라 다르게, 계절이 변하는 것처럼")
  //   가운데 = 가꾸는 밭(이랑), 둘레 = 그 달 땅(풀·가뭄·그루터기·서리·눈)이 지평선 안개까지. 원점 = 밭 가운데 지면 y ≈ 0
  land: deepFreeze({
    fieldR: 17,             // 밭 반지름 (m)
    edgeJag: 0.16,          // 밭 가장자리 들쭉날쭉 (반지름 비율)
    edgeSoft: 2.5,          // 밭 → 둘레 섞이는 폭 (m)
    flat: [9, 36],          // 높낮이: 이 반지름 안 = 평평, 바깥으로 갈수록 전부
    hills: [60, 230, 2.4],  // 먼 언덕: 반지름 a → b 사이에 높낮이를 배율 c까지 키움
    grid: { innerHalf: 26, step: 0.25, outer: 24, farR: 380 },   // 격자: ±innerHalf 안 = step 간격, 바깥 outer칸 = farR까지 점점 넓게
    farFade: [50, 230],     // 지면 색 → 그 달 far 색
    colorNoise: 0.05,
    trees: { count: 80, r: [42, 190], minDist: 9, h: [4, 9], seed: 4242 },
    // 달별 상태. relief.type: roll(완만) · bumpy(울퉁불퉁) · ridged(가뭄 골짜기) · waves(출렁이는 대지) · terrace(다락 단) · drift(눈 언덕)
    //   furrow = 밭 이랑 { amp(m), spacing(m), sharp(봉우리 뾰족함), angle(rad) } · shade = 이랑 골 어둡게
    //   patches = 둘레 얼룩 { color, amount, scale } · snow = 덮임 0..1 · snowLine = 이 높이 위만 눈(m) · frost = 서리 0..1
    //   cracks = 가뭄 균열 { amount, scale(칸/m), width, color } · tufts = 풀·작물 무리 층 [{ mode: sprouts|rows|field|ring, count, h, r?, colors }]
    //   trees = { shape: round|cone|bare, crowns[], scale, density }
    months: {
      3: {
        soil: '#5A4330', grass: '#A3BC6C', far: '#93A877', shade: 0.35,
        relief: { type: 'roll', amp: 2.6, scale: 0.02 },
        furrow: { amp: 0.24, spacing: 1.0, sharp: 1.6, angle: 0 },
        patches: { color: '#7A6448', amount: 0.35, scale: 0.06 },
        snowLine: 5.5, snowColor: '#F2F4F6',
        tufts: [
          { mode: 'sprouts', count: 420, h: [0.08, 0.16], colors: ['#8CCB5A', '#A6D86A'] },
          { mode: 'ring', count: 650, h: [0.14, 0.3], r: [18, 60], colors: ['#A9C46E', '#8FB25A', '#B8CC78'] },
        ],
        trees: { shape: 'round', crowns: ['#C6E09A', '#F0C4D0', '#B2D488', '#F6DCE2'], scale: 0.8, density: 1 },
      },
      4: {
        soil: '#6C6253', grass: '#8A8E70', far: '#8A8C7E', shade: 0.15,
        relief: { type: 'bumpy', amp: 1.8, scale: 0.05 },
        furrow: { amp: 0.07, spacing: 1.0, sharp: 1, angle: 0.12 },
        patches: { color: '#77705E', amount: 0.5, scale: 0.09 },
        tufts: [
          { mode: 'field', count: 950, h: [0.25, 0.7], colors: ['#7E8A5A', '#9A9468', '#6B7350', '#8C8660'] },
          { mode: 'ring', count: 500, h: [0.2, 0.5], r: [18, 55], colors: ['#7C8460', '#8E8C68'] },
        ],
        trees: { shape: 'round', crowns: ['#8E9A78', '#7F8A6C', '#9AA08A'], scale: 0.7, density: 0.7 },
      },
      5: {
        soil: '#AE875A', grass: '#B8A271', far: '#C0AA82', shade: 0.1,
        relief: { type: 'ridged', amp: 4.2, scale: 0.012 },
        furrow: { amp: 0.04, spacing: 1.0, sharp: 1, angle: 0 },
        patches: { color: '#C49C6A', amount: 0.4, scale: 0.05 },
        cracks: { amount: 1, scale: 0.9, width: 0.07, color: '#5E4630' },
        tufts: [
          { mode: 'ring', count: 260, h: [0.2, 0.45], r: [8, 60], colors: ['#B8A060', '#9C8650', '#A89058'] },
        ],
        trees: { shape: 'round', crowns: ['#8C8A55', '#7A7A4A', '#98905C'], scale: 0.6, density: 0.45 },
      },
      6: {
        soil: '#5C4632', grass: '#4E8A34', far: '#5A8648', shade: 0.3,
        relief: { type: 'roll', amp: 6, scale: 0.011 },
        furrow: { amp: 0.16, spacing: 1.1, sharp: 1.4, angle: 0 },
        patches: { color: '#3E7A2C', amount: 0.4, scale: 0.05 },
        tufts: [
          { mode: 'rows', count: 1500, h: [0.5, 1.0], colors: ['#4E9A36', '#5FAE42', '#3E8A2E'] },
          { mode: 'ring', count: 800, h: [0.3, 0.6], r: [19, 62], colors: ['#5A9A3A', '#6FAE42', '#4A8A30'] },
        ],
        trees: { shape: 'round', crowns: ['#2F6B2A', '#3E7A30', '#4C8A36'], scale: 1.15, density: 1.2 },
      },
      9: {
        soil: '#6A5236', grass: '#C9A54A', far: '#B48E4A', shade: 0.3,
        relief: { type: 'waves', amp: 3.6, scale: 0.012, wave: 70, angle: 0.45 },
        furrow: { amp: 0.18, spacing: 0.9, sharp: 1.4, angle: 0 },
        patches: { color: '#D8B858', amount: 0.4, scale: 0.04 },
        tufts: [
          { mode: 'ring', count: 1700, h: [0.5, 0.9], r: [18, 80], colors: ['#D8B656', '#C9A040', '#E2C46A'] },
        ],
        trees: { shape: 'round', crowns: ['#B8A040', '#9A8A3A', '#7A8A3A'], scale: 0.9, density: 0.6 },
      },
      10: {
        soil: '#6B5640', grass: '#A08A5A', far: '#857660', shade: 0.25,
        relief: { type: 'terrace', amp: 5.5, scale: 0.014, step: 1.3 },
        furrow: { amp: 0.1, spacing: 1.0, sharp: 1.2, angle: 0 },
        patches: { color: '#8C7448', amount: 0.35, scale: 0.05 },
        tufts: [
          { mode: 'rows', count: 1100, h: [0.12, 0.22], colors: ['#D2B474', '#BFA060', '#C8A868'] },
        ],
        trees: { shape: 'round', crowns: ['#D2642A', '#B8432A', '#E09A3A', '#A8552A'], scale: 0.95, density: 1 },
      },
      11: {
        soil: '#4A3A2C', grass: '#6C6856', far: '#5E6070', shade: 0.45,
        relief: { type: 'ridged', amp: 2.6, scale: 0.022 },
        furrow: { amp: 0.28, spacing: 1.1, sharp: 2, angle: 0 },
        patches: { color: '#5A5244', amount: 0.4, scale: 0.06 },
        frost: 0.55, frostColor: '#DCE6F0',
        tufts: [
          { mode: 'field', count: 300, h: [0.3, 0.6], colors: ['#7A6448', '#8C7656', '#6A5640'] },
        ],
        trees: { shape: 'bare', crowns: ['#4A3A2C', '#3E3226'], scale: 0.85, density: 1 },
      },
      12: {
        soil: '#4A3A2C', grass: '#7A7460', far: '#8890A4', shade: 0.2,
        relief: { type: 'drift', amp: 3.2, scale: 0.02 },
        furrow: { amp: 0.06, spacing: 1.0, sharp: 1, angle: 0 },
        patches: { color: '#5A5244', amount: 0.3, scale: 0.06 },
        snow: 0.9, snowColor: '#F2F5FA', snowShade: '#B8C4D8',
        tufts: [
          { mode: 'field', count: 90, h: [0.15, 0.35], colors: ['#4A3E30', '#5A4C3C'] },
        ],
        trees: { shape: 'cone', crowns: ['#E8EEF4', '#DDE6EE', '#CFD9E4'], scale: 1, density: 1 },
      },
    },
  }),
  // 달 무대별 수치 (src/config/stages/mXX.js — 그 달 무대 담당만 고침)
  stages: deepFreeze({ 3: s03, 4: s04, 5: s05, 6: s06, 9: s09, 10: s10, 11: s11, 12: s12 }),
  // 배치 5 자리표시 무대 (stages/_placeholder.js — 배치 6에서 달마다 교체)
  placeholder: Object.freeze({
    camera: Object.freeze({ position: Object.freeze([0, 9, 24]), target: Object.freeze([0, 1.6, 0]) }),
  }),
  // ?perf 오버레이·tools/shot --perf (design-overview §2-7)
  perf: Object.freeze({
    window: 1.0,            // fps·최악 프레임 집계 창 (s)
    budget: Object.freeze({
      hub: Object.freeze({ calls: 120, triangles: 300000 }),
      stage: Object.freeze({ calls: 150, triangles: 600000 }),
      worstMs: 33, cpuMs: 2,
    }),
    spikeMs: 25,            // 배치 8 §2: read 창에서 이보다 긴 프레임을 따로 기록 (셰이더 수·업로드·cpu 라벨과 함께)
    spikeKeep: 6,           //   느린 순으로 이만큼
  }),
  // 배치 7 wt-d 허브·UI (계획서 §4 d1–d6 · §12-2 확정값). 첫 로딩 시간 제한은 index.html #gate data-timeout (모듈 전에 돌아야 해서)
  hubUi: deepFreeze({
    // §12-2 도장 B: 어두운 줄 위 ink, 밝은 배경 위 inkLight. 달별 기울기(°, layout.months 순서, −9..+6) · 큰 인장 한자 달
    seal: {
      ink: '#d2563f', inkLight: '#b8402f',
      rot: [-9, 4, -3, 6, -6, 2, -8, 5],
      han: ['三月', '四月', '五月', '六月', '九月', '十月', '十一月', '十二月'],
    },
    // 무대 로드 막대 (진행을 알 수 없어 시간으로): 1 − e^(−t/tau)를 max까지
    load: { tau: 3.5, max: 0.92 },
    // 엔딩 연출 (d3): 시각 = 엔딩 시작부터 (s). 하늘·문구 = CONFIG.ending (month·sky·rise·textDelay)
    ending: {
      // 높은 3/4 부감: 포즈 {h, s, y, ls, ly} (camera.js와 같은 뜻, h = 12월 heading + hOff). lift = 곡선 중간에 더 오르는 높이
      cam: { dur: 5.5, s: -64, y: 70, ls: 4, ly: 0, hOff: -0.38, lift: 8 },
      // 문빛 순차 점등 (3월 → 12월): dimAt부터 dimDur 동안 전부 dim으로 낮추고, start부터 step 간격으로 하나씩 peak까지 rampDur, 끝나면 hold로
      doors: { dimAt: 0.3, dimDur: 0.9, dim: 0.22, start: 1.5, step: 0.42, rampDur: 0.55, peak: 2.4, hold: 1.5 },
      stamps: { start: 5.3, step: 0.16 },   // 도장 8칸 순차 펄스
      dawnAt: 3.6,                          // 금빛 새벽(sky.override) 시작
    },
    // 허브 클릭·호버 (d5): 호버 중인 밭 밝기 가산 · 문 후광 배율
    // 배치 8 (사용자 2026-12-12 ★ 확정 — peak 1.4): pulse = 문을 새로 가리킬 때 그 문빛·후광이 dur초 동안 반 사인으로 halo + peak까지 솟았다 halo로 (소리 대신 시각 피드백)
    hover: { highlight: 0.1, halo: 1.9, pulse: { dur: 0.15, peak: 1.4 } },
    // 문 고르기용 보이지 않는 상자 (문 glb 좌표 배율 그대로, m): 폭·높이·두께
    doorPick: { w: 4.2, h: 6.4, d: 1.4 },
    // 부채꼴 밭 고랑 줄무늬 + fbm 얼룩 (d6, layout.months 순서): gap = 고랑 간격(m) · depth = 고랑 어둡기 · ring 0 = 중심선과 나란한 줄, 1 = 동심 호
    //   · stain = 얼룩 세기 · stainScale = 얼룩 크기(1/m) · fade = 마당 쪽 안쪽 호에서 고랑이 서서히 나타나는 폭(m)
    furrow: [
      { gap: 1.6, depth: 0.16, ring: 0, stain: 0.10, stainScale: 0.22 },   // 3 파종: 고른 이랑
      { gap: 2.2, depth: 0.10, ring: 0, stain: 0.16, stainScale: 0.18 },   // 4 돌보지 못함: 흐린 이랑 + 얼룩
      { gap: 1.9, depth: 0.12, ring: 0, stain: 0.20, stainScale: 0.14 },   // 5 가뭄: 마른 얼룩
      { gap: 1.4, depth: 0.18, ring: 0, stain: 0.08, stainScale: 0.25 },   // 6 한여름: 짙은 이랑
      { gap: 2.6, depth: 0.08, ring: 0, stain: 0.24, stainScale: 0.12 },   // 9 혼자 넓은 밭: 옅은 이랑 + 마름
      { gap: 3.0, depth: 0.05, ring: 0, stain: 0.14, stainScale: 0.16 },   // 10 휴경: 거의 지워진 이랑
      { gap: 1.2, depth: 0.20, ring: 1, stain: 0.08, stainScale: 0.20 },   // 11 갈아엎기: 새로 판 동심 고랑
      { gap: 1.8, depth: 0.05, ring: 0, stain: 0.06, stainScale: 0.20 },   // 12 눈: 눈 밑 희미한 이랑
    ],
    furrowFade: 3,
    // 배치 8: 첫 로딩 막을 걷기 전에 허브를 이만큼 더 그림 — 방금 붙은 glb(헛간·문·팻말) 재질의 첫 컴파일·업로드를 막이 다 덮은 동안에 끝냄
    gate: { holdFrames: 2 },
    // 배치 8 MAY (사용자 2026-12-12 ★ 확정 — 박공 위치, 수치는 초안): 도장 찍힌 달 문의 박공 앞면 작은 인장 (doors.js). y·z·size = 문 glb 좌표(m, × door.scale 전),
    //   y = 박공 삼각형 내접원 중심 높이(TOP 2.86 + 0.21), z = 박공 앞면(0.3) + 띄움. press = 허브로 돌아온 뒤 찍히는 연출 (s, 시작 배율)
    doorSeal: { y: 3.07, z: 0.312, size: 0.34, ink: '#b8402f', cell: 128, press: { dur: 0.35, from: 1.7 } },
  }),
});

// 안쪽 객체·배열까지 얼림 (land처럼 중첩이 깊은 블록용 — 선언 끌어올림으로 위 CONFIG 안에서 씀)
function deepFreeze(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v);
  return Object.freeze(o);
}
