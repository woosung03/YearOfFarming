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

  // --- 작품 3월 설렘 (wt-d, design-works m03.md) — 좌표 = 작품 로컬 -------
  w03: Object.freeze({
    seedPos: Object.freeze([0, 0.19, 0]),   // 가운데 고랑 꼭대기
    pulsePeriod: 1.3,                       // 심장 박동 주기 (s)
    seedGlow: '#FFC978', glowBase: 0.35, glowAmp: 1.4,
    haloColor: '#FFD9A0', haloSize: 1.5, haloOpacity: 0.55, haloPulse: 0.25,
    stages: 3, growDur: 1.6,                // 클릭 1번 = 1단계, 3단계 → 도장
    sproutGlow: 0.3,                        // 새싹 emissive (자기 색)
    groundGlowColor: '#FFC48A', groundGlowOpacity: 0.26,
    groundGlowR: Object.freeze([0.9, 2.6, 4.4, 7.0]),   // 단계(0..3)별 바닥 빛 반지름 (m)
    ringColor: '#FFE2B0', ringDur: 2.2, ringMaxR: 10, ringY: 0.3, ringOpacity: 0.7,
    area: Object.freeze({ center: Object.freeze([0, 2.2, -0.7]), box: Object.freeze([11, 4.4, 9]) }),
    pollen: Object.freeze({ count: 140, rise: 0.28, sway: 0.25, size: 0.1, color: '#FFE6B0', opacity: 0.85, burst: 2.5 }),
    rain: Object.freeze({ count: 160, speed: 7, len: 0.32, color: '#DCE6EE', opacity: 0.2 }),
    fog: Object.freeze({ count: 7, size: 6, color: '#FBE3D0', opacity: 0.14, drift: 0.12 }),
  }),

  // --- 작품 4월 공허함 (wt-d, design-works m04.md) ---------------------------
  w04: Object.freeze({
    timeScale: 0.3,                          // 전체 움직임 0.3배 (먼지·흙덩이·랜턴 깜빡임·피로)
    potPos: Object.freeze([-2.1, 0, 4.4]), potYaw: 0.5,
    lanternPos: Object.freeze([Object.freeze([2.0, 0, 4.6]), Object.freeze([2.75, 0, 4.0])]),   // 팀원, 나
    lanternYaw: Object.freeze([0.3, -0.5]),
    lanternColor: '#FFD27A', lanternBright: 2.4,      // emissiveIntensity 최대
    lanternGlassOff: '#3E3628',              // 꺼진 유리 기본색 (밝기는 emissive만으로)
    lanternFloor: 0.07,                      // 다 어두워졌을 때 (0..1)
    tireStart: 0.45,                         // 처음부터 이미 반쯤 피곤함
    tireDur: 12,                             // 피로 0 → 1 (0.3배 시간 기준 s → 실제 40 s)
    hoverRise: 3.5, hoverFall: 0.45,         // 마우스를 올리면 밝아지는 / 떼면 다시 어두워지는 속도 (1/s)
    flicker: 0.08, flickerFreq: 2.2,
    haloColor: '#FFCF80', haloSize: 1.7, haloOpacity: 0.6,
    looseAmp: 0.05, looseRot: 0.07, looseFreq: 0.5,   // 흐트러진 흙덩이 어긋남 (m, rad, Hz·0.3)
    look: Object.freeze({ y: 0.14, distance: 1.7, height: 1.55, dur: 2.4 }),   // 화분 속 들여다보기 (ctx.view)
    lookHold: 8,                             // 들여다본 뒤 자동 복귀 (s)
    area: Object.freeze({ center: Object.freeze([0, 1.6, 0.8]), box: Object.freeze([11, 3.2, 11]) }),
    dust: Object.freeze({ count: 90, size: 0.07, color: '#D8CFC0', opacity: 0.4, speed: 0.35 }),
  }),

  // --- 작품 5월 인내의 시간 (wt-d, design-works m05.md) ----------------------
  w05: Object.freeze({
    rows: Object.freeze([-2.4, -0.8, 0.8, 2.4]),   // 작물 이랑 x (m05_bed.py ROWS와 같게)
    rowY: 0.1,                                     // 이랑 꼭대기
    cropZ: Object.freeze([3.0, -3.8]), cropStep: 0.97,   // 이랑마다 앞 → 뒤 (8포기)
    cropScale: 1.5,
    weedArea: Object.freeze({ x: Object.freeze([-3.3, 3.3]), z: Object.freeze([-4.0, 3.4]) }),
    weedGap: 0.5, cropGap: 0.32,                   // 새 잡초 최소 간격 (잡초끼리, 작물과)
    weedScale: Object.freeze([1.6, 2.2]), urgentScale: Object.freeze([1.0, 1.3]),   // glb 높이 0.28 / 0.72 m
    goal: 5,                                       // 급한 잡초 n개 뽑으면 도장 (사용자 2026-12-03)
    spawnPeriod: 2.5, urgentRatio: 0.3,            // 2.5 s마다 1포기, 30%가 급한 것
    maxLive: 24,                                   // 밭에 살아 있는 잡초 상한 = 한계
    startWeeds: 9, startUrgent: 3,                 // 처음부터 돋아 있는 것
    pileMax: 90,                                   // 미뤄서 쌓인 잡초 칸
    growDur: 0.7, pullDur: 0.8, pullHeight: 1.4, shakeDur: 0.5, shakeAmp: 0.3,
    slideDur: 0.6, slideArc: 0.45,
    pickR: 0.35, pickY: 0.18,                      // 클릭 판정: 잡초 중심(높이 pickY×크기)에서 광선까지 거리
    pushSide: 0.25,                                // 미룬 잡초 = 가까운 작물 이랑으로 밀림 (이랑 x ± 이만큼)
    pileSnap: 0.55,                                // 미룬 잡초는 이랑 위 이 간격 자리에 모여 쌓임
    pileNear: 0.3, pileStack: 0.13,                // 같은 자리에 쌓인 수만큼 위로 겹침
    pileScale: 1.3, pileTilt: Object.freeze([0.45, 0.9]),   // 쌓인 잡초 크기 배율·기울기 (rad)
    coverR: 0.6, coverFull: 2, coverScale: 0.3,    // 작물 주변 쌓인 잡초 수 → 가려짐 (coverFull개면 다 가려짐)
  }),

  // --- 작품 6월 열의 (wt-d, design-works m06.md) -----------------------------
  w06: Object.freeze({
    machinePos: Object.freeze([-0.9, 0, 0]), machineScale: 1.35,   // 크기 과장 (FIELD 카메라 ~12 m)
    chairPos: Object.freeze([3.1, 0, 2.2]), chairYaw: -0.5, chairScale: 1.5,   // 시계는 의자 자식 → 같이 커짐
    clockOnSeat: Object.freeze([0, 0.485, -0.02]), clockYaw: 0.15,   // 의자 기준 (의자 좌판 위)
    teeth: Object.freeze([18, 12, 8]), module: 0.08,   // m06_machine.py GEARS·MODULE과 같게 (A·B·C 맞물림 순서)
    idleSpeed: 0.3, maxSpeed: 7,                   // 톱니 A 각속도 (rad/s)
    accel: 2.2, decel: 1.0, restDecel: 4,          // 속도 변화율 (1/s)
    heatTime: 6,                                   // 계속 누름 6 s → 과열 = 강제 휴식 (사용자 2026-12-03)
    coolTime: 5,                                   // 놓으면 1 → 0까지
    restDur: 4,                                    // 강제 휴식 (1.5시간 수면) — 사용자 2026-12-03
    ringDur: 1.2, ringShake: 0.18, ringFreq: 40,   // 시계 울림 (rad, Hz)
    heat: Object.freeze({ hot1: '#FF6A1A', hot2: '#FFF1D6', glow: 2.6 }),   // 황동 → 주황 → 백열
    clock: Object.freeze({ rate: 0.12, wedgeStart: 2, wedgeHours: 1.5, pause: 1.6, sweepDur: 0.9 }),   // 시간/s, m06_clock.py와 같게
    sparks: Object.freeze({ count: 160, rate: 90, minHeat: 0.3, speed: 2.4, gravity: 7, life: 0.9, size: 0.13, color: '#FFB04A', front: 0.07 }),
    shimmer: Object.freeze({
      color: '#FFF4DA', base: 0.05, hot: 0.22, speed: 2.2,
      planes: Object.freeze([[-0.6, 2.9, 0.4, 4.6, 2.6], [-3.4, 1.4, -1.5, 3.2, 2.2], [2.4, 1.6, -1.0, 3.4, 2.4]]),   // [x, y, z, 폭, 높이]
    }),
    sky: Object.freeze({ bottom: '#FFFFFF', weight: 0.35 }),   // 뜨거울수록 지평선이 하얗게 (FIELD에서만)
    hintEvery: 0.2,                                // 안내 줄(온도) 갱신 간격 (s)
  }),
});
