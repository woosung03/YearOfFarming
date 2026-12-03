// 모든 수치(반지름·높이·시간·색)는 여기에만. 작품은 ctx.config로 읽기만 한다.
// 출처: design-overview §2-3 · design-camera §2 · design-sky-season §2 · design-barn

export const CONFIG = Object.freeze({
  // --- 공간 (design-overview §2-3) ---------------------------------------
  layout: Object.freeze({
    yardR: 15,              // 중앙 원형 마당 반지름 (m)
    outerR: 60,             // 밭 바깥 반지름 (m)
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
    fov: 45, near: 0.1, far: 1200,
    introStartY: 320,
    introDur: 6.0,
    introSkipDur: 1.0,
    intro: Object.freeze({
      twist: -0.35,         // 시작 heading (rad) — 내려오며 3월 정면(0)으로 살짝 감아 돎. 0 = 회전 없음
      easeY: 'inOutSine',   // 높이: 먼저 내려오고
      easeOut: 'inOutCubic',// 수평(카메라·시선): 늦게 빠져서 원 그래프 부감을 오래 보여 줌
      easeTwist: 'inOutCubic',
    }),
    select: Object.freeze({ dist: 90, y: 70 }),   // 마당 중심 축, 정면 밭 반대편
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
    drop: Object.freeze({
      prepDur: 0.45,        // 정면 → 밭 중심 수직 위로 넘어감 (시선은 밭 중심 고정)
      prepRise: 8,          // 준비 끝 높이 = select.y + 이 값
      prepBump: 6,          // 넘어가는 도중 살짝 더 솟는 높이 (sin² 종 모양, 마당 복귀도 같은 값)
      prepEase: 'inOutSine',
      steps: Object.freeze([40, 18, 7]),          // 78 → 40 → 18 → 7
      stepDur: 0.2, stepHold: 0.3,
      dashEase: 'inQuad',   // 급하강: 가속해 들어가 딱 멈춤
      dashBlurPx: 2.5,      // 급하강 0.2초 동안 블러 펄스 (기본 blurPx에 더함)
      landDur: 0.7,         // 착지 스윕: 수직 부감 → 눈높이, 시선점 기준 호
      landBlurDur: 0.25,    // 착지 때 블러는 먼저 걷히고 채도는 landDur 동안 복원
      // 호 ease: ang = 천정각, r = 시선점까지 거리, look = 시선점. r을 늦게(착지)/먼저(상승) 바꿔 높이가 되솟지 않게
      landEase: Object.freeze({ ang: 'inOutSine', r: 'in', look: 'inOutCubic' }),
      riseDur: 0.6,         // 상승 시작: 궤도 위치 → 밭 중심 수직 위 7m (착지의 역)
      riseEase: Object.freeze({ ang: 'inOutSine', r: 'out', look: 'inOutSine' }),
      returnDur: 0.6,       // RISE 끝: 밭 위 70 → SELECT 정면 (준비의 역)
      returnEase: 'inOutSine',
      shake: 0.12,          // 단계 정지 바운스 진폭 = shake + shakeRel × 높이 (m)
      shakeRel: 0.012,
      shakeHz: 5,           // 바운스 진동수
      shakeDecay: 0.35,     // 감쇠 시간상수 = hold × 이 값
      shakeJitter: 0.35,    // 바운스 대비 무작위 떨림 비율
    }),
    field: Object.freeze({
      back: 12,             // 밭 중심에서 마당 쪽으로 물러선 거리
      eyeY: 2.5, lookY: 1.2,
      minDist: 4, maxDist: 22,
      minPolar: 0.35, maxPolar: 1.45,   // rad
      maxAzimuth: 1.1,                  // 정면 기준 ±rad
      viewDur: 1.2,                     // ctx.view 기본 이동 시간 (s)
    }),
    switchY: 140,                       // SWITCH 호 비행 꼭대기 높이
    switchDur: 1.4,                     // 70 → 140 → 70 + 수평 45° 한 동작
    switchEase: 'inOutCubic',           // 수평(heading) 진행 — 높이는 sin² 종 모양
    desat: 0.25, blurPx: 2,             // 전환 중 캔버스 filter
    filterMs: 300,                      // 기본 탈색 페이드 (JS가 프레임마다 씀, CSS 트랜지션 없음)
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
    fogNear: 80, fogFar: 420,   // [확정 A]
    fogScale: Object.freeze([0.75, 0.8, 1, 1.1, 1, 0.95, 0.9, 0.9]),   // 달별 안개 거리 배율 (3 옅은 안개·4 흐림) [초안]
    // 계절 태양: 고도(°) [확정 A]·세기 [초안]. 그림자는 lightMinElev° 아래로 내려가지 않는다(긴 줄무늬 그림자 방지)
    sunElev: Object.freeze([25, 35, 45, 70, 8, 4, -10, 2]),
    sunIntensity: Object.freeze([1.6, 0.9, 1.5, 2.2, 1.1, 0.6, 0.15, 0.5]),
    lightMinElev: 14,
    introSunElev: 40, introSunIntensity: 1.1, introLight: '#C9CEDC',   // INTRO 부감 조명 [초안]
    backdropY: Object.freeze([12, 60]),   // 카메라 높이: 이 사이에서 바깥 땅 배경색이 지평선색 → 하늘 가운데색
    shadow: Object.freeze({
      mapSize: 2048,
      extent: 66,           // 그림자 카메라 반폭 (m) — 밭 바깥 반지름 + 울타리
      dist: 160,            // 태양 위치 = 원점에서 이 거리
      depth: 120,           // near/far = dist ∓ depth
      bias: -0.0003, normalBias: 0.04,
    }),
  }),

  // --- 지면 색 (tools/Blender/common/palette.py와 같은 값) ----------------
  ground: Object.freeze({
    yard: '#8A6E52',
    path: '#7A5E44',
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
    base: 0.18,           // 정면이 아닌 밭의 세기
    width: 1.1,           // 정면에서 이 밭 수만큼 벗어나면 base
    introMix: 0.35,       // INTRO 부감 세기
    fieldMix: 0.6,        // FIELD(카메라 낮음) 세기 — 작품은 sky.override({ weather: 0 })로 끌 수 있음
    fieldY: 15,           // 카메라 높이가 이 아래면 FIELD로 본다
    height: 16,           // 떨어지는 파티클 기둥 높이
    nearFade: 3,          // 카메라에서 이 거리 안은 투명하게
    systems: Object.freeze([
      Object.freeze({ month: 3, kind: 'rain', count: 900, size: 0.9, speed: 20, color: '#D4E2EE', opacity: 0.5 }),
      Object.freeze({ month: 3, kind: 'mist', count: 16, size: 22, speed: 0.4, color: '#F4EEE8', opacity: 0.16 }),
      Object.freeze({ month: 4, kind: 'dust', count: 500, size: 0.22, speed: 0.25, color: '#C8B596', opacity: 0.55 }),
      Object.freeze({ month: 5, kind: 'haze', count: 22, size: 14, speed: 0.6, color: '#FFE2B0', opacity: 0.035 }),
      Object.freeze({ month: 6, kind: 'haze', count: 40, size: 14, speed: 1.0, color: '#FFF3D6', opacity: 0.06 }),
      Object.freeze({ month: 9, kind: 'straw', count: 300, size: 0.5, speed: 7, color: '#E6C478', opacity: 0.85 }),
      Object.freeze({ month: 10, kind: 'leaf', count: 380, size: 0.45, speed: 1.4, color: '#C2612A', opacity: 0.95 }),
      Object.freeze({ month: 11, kind: 'frost', count: 800, size: 0.28, speed: 0, color: '#E2EEFF', opacity: 0.9 }),
      Object.freeze({ month: 12, kind: 'snow', count: 1000, size: 0.22, speed: 1.6, color: '#FFFFFF', opacity: 0.9 }),
    ]),
  }),

  // --- 월드 디테일 (wt-b): 풀·울타리·바깥 땅 --------------------------------
  world2: Object.freeze({
    farR: 700,                // 바깥 땅 반지름
    farColor: '#6A6450',      // 바깥 땅 기본색 (계절색이 tint만큼 섞임) [초안]
    farTint: 0.1,
    openTint: 0.45,            // 바깥 울타리 없는 밭(9월)의 계절색이 지평선 쪽으로 이어지는 세기
    openReach: 1.2,           // 그 쐐기는 배경색으로 번지는 거리가 이 배율만큼 멀다
    fadeR: Object.freeze([60, 150, 450]),   // 바깥 땅: r0~r1 안개색으로, r1~r2 배경색(하늘 가운데색)으로
    groundNoise: 0.07,        // 지면 정점 색 노이즈 ±
    grass: Object.freeze({
      yardCount: 1800,        // 마당 둘레
      pathPerM: 6,            // 흙길 한쪽 1 m당
      height: Object.freeze([0.35, 0.8]),
      width: 0.09,
      // 달별 풀색 (마당 둘레는 가까운 두 달 사이 보간) [초안]
      colors: Object.freeze(['#93B85C', '#8C8A60', '#6E8442', '#3F7A31', '#D3B25C', '#9C6C3A', '#AEBBB4', '#E6ECF0']),
      wind: Object.freeze([0.10, 0.02, 0.06, 0.08, 0.32, 0.18, 0.04, 0.04]),   // 끝 흔들림 (m) — 4 무풍, 9 마른 풀 바람
      windSpeed: 1.7,
    }),
    fence: Object.freeze({
      skipMonths: Object.freeze([9]),   // 바깥 울타리 없음 (m09 대지가 지평선까지)
      offset: 0.4,            // 밭 바깥 반지름에서 바깥으로
      spacing: 2.6,           // 기둥 간격 (m)
      postH: 1.15, postW: 0.14,
      rails: Object.freeze([0.42, 0.86]),
      railH: 0.09, railD: 0.05,
      color: '#6E4D30',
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
    smokeCount: 36, smokeRise: 1.6, smokeLife: 4.5, smokeSize: 2.2, smokeSpread: 0.9,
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
});
