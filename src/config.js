// 모든 수치(반지름·높이·시간·색)는 여기에만. 작품은 ctx.config로 읽기만 한다.
// 출처: design-overview §2-3 · design-camera §2 · design-sky-season §2 · design-barn

export const CONFIG = Object.freeze({
  // --- 공간 (design-overview §2-3) ---------------------------------------
  layout: Object.freeze({
    yardR: 15,              // 중앙 원형 마당 반지름 (m)
    outerR: 160,            // 밭 바깥 반지름 (m) — 배치 2: 60 → 160 (밭 중심 MID_R = 87.5)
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
    select: Object.freeze({ dist: 200, y: 150 }), // 마당 중심 축, 정면 밭 반대편 — 배치 2 계약 임시값(160 m 밭), wt-a가 조정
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
      steps: Object.freeze([110, 70, 40]),        // 배치 2 계약 임시값 — wt-a가 부드러운 곡선으로 교체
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
      back: 77.5,           // 밭 중심에서 마당 쪽으로 물러선 거리 — 배치 2 계약 임시값: 카메라 ≈ 반지름 10(밭 입구)
      eyeY: 30, lookY: 0,   // 밭 전체가 보이게 [초안] — wt-a가 조정
      minDist: 15, maxDist: 110,
      minPolar: 0.35, maxPolar: 1.45,   // rad
      maxAzimuth: 1.0,                  // 정면 기준 ±rad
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
    // 배치 2 퀄업 (m05.md §배치 2 퀄업) — 밭 전체 = 부채꼴 격자 [초안]
    grid: Object.freeze({ nr: 24, na: 16, inGap: 1.5, outGap: 3, sideGap: 1.6 }),   // 반지름 방향 × 각 방향 칸, 여백 (m: 안쪽 호·바깥 호·옆 흙길)
    seed: 505,
    tex: 8,                                        // 칸당 텍셀 (지면 무늬 DataTexture)
    soil: '#C4A577', soilDark: '#8E7048',          // 가문 밭 흙 / 이랑 골
    furrow: 0.22, gridLine: 0.08, loadTint: 0.06,  // 이랑 줄·칸 경계·숨은 부담(모래 값) 음영 세기
    pileColors: Object.freeze(['#7C5C3C', '#94704A', '#AE8856', '#CCAA72']),   // 더미가 지나간 칸 = 값 0·1·2·3 색 (무늬)
    pileTint: Object.freeze(['#6E5034', '#86643F', '#9E7A4A', '#BC965E']),       // 흙더미 인스턴스 색 (값 0·1·2·3)
    // Abelian Sandpile (#36)
    startLoad: 1.8,                                // 처음 칸마다 평균 모래 알(보이지 않는 부담). 임계 ≈ 2.1 → 미룰수록 큰 무너짐. 0 = 빈 밭(대칭 무늬, 많이 눌러야 함)
    topple: 4,                                     // 칸 값 ≥ 4 → 무너져 이웃 4칸에 1씩
    grainH: 0.38,                                  // 알 하나 = 흙더미 높이 (m)
    moundFoot: 0.6,                                // 흙더미 밑면 반지름 = 칸 크기 × 이 값 (0.5 = 칸에 딱, 크면 이웃과 이어짐)
    waveDt: 0.08,                                  // 무너짐 한 물결 간격 (s) — 연쇄가 눈에 보이게
    moundRate: 9, coverRate: 2.5,                  // 더미 높이·작물 가려짐 감쇠 (1/s)
    // Cellular Automata (#10)
    caPeriod: 1.2, caFocusPeriod: 3,               // 한 세대 간격 (s) — FIELD / focus 미리보기
    caBirth: 2, caP: 0.06, caSeed: 0.0015,         // 이웃(8칸) 잡초 ≥ caBirth면 확률 caP로 돋음, 아니면 caSeed
    urgentRatio: 0.25,                             // 새 잡초 중 급한(붉은 꽃) 것
    maxWeeds: 110,                                 // 살아 있는 잡초 칸 상한 = 한계
    startWeeds: 40, startUrgent: 10,
    focusDeferPeriod: 4.5, focusDeferMax: 12,      // focus: 가끔 잡초 하나를 저절로 미룸(작은 무너짐)
    // 작물·잡초 (glb 높이: 작물 0.5 · 잡초 0.36 · 급한 잡초 0.56 m)
    cropRows: Object.freeze([0.27, 0.73]), cropStep: 1.7, cropScale: 3.0,   // 칸 안 이랑 2줄 (반지름 방향 비율), 포기 간격 (m)
    clumps: 3,                                     // 잡초 칸 하나 = 포기 3개
    weedScale: Object.freeze([6, 7.5]), urgentScale: Object.freeze([2.8, 3.4]),
    goal: 5,                                       // 급한 잡초 n개 뽑으면 도장 (사용자 2026-12-03)
    growDur: 0.7, pullDur: 0.9, pullHeight: 4, shakeDur: 0.5, shakeAmp: 0.3, deferDur: 0.7,
    pickR: 2.6, pickY: 0.9,                        // 클릭 판정: 잡초 칸 중심(높이 pickY m)에서 광선까지 (m)
    dust: Object.freeze({ count: 260, perTopple: 4, life: 1.3, speed: 2.2, size: 1.6, color: '#CDB48A', opacity: 0.5 }),
  }),

  // --- 작품 6월 열의 (wt-d, design-works m06.md) -----------------------------
  w06: Object.freeze({
    // 배치 2 재기획 = 해바라기 두 송이 + Phyllotaxis(#04) + Particle System(#22) (+ Trigonometric Wave #02) [초안]
    seed: 606,
    stemH: 2.2, diskR: 0.26, diskT: 0.035,         // m06_sunflower.py STEM_H·DISK_R·DISK_T와 같게 (glb 단위)
    // 배경 해바라기 무리 (Poisson Disk, 인스턴싱)
    crowd: Object.freeze({
      minDist: 3.3, maxCount: 600,                 // 줄기 간격 (m), 상한 (400~600)
      edge: 2.2, heroClear: 8,                     // 흙길에서 띄움, 주인공 둘레 빈 자리 (m)
      sNear: 1.2, sFar: 0.6,                       // 키 배율: 마당 쪽 → 바깥 호 (2.6 m → 1.3 m, 아지랑이 속으로)
      headScale: 1.35,                             // 배경 꽃 머리 과장 (멀리서 읽히게)
      yawJitter: 0.35, pitch: -0.25,               // 고개: 관람자 쪽 ± 흔들림, 살짝 위(해)
      seedDots: 240,                               // 배경 꽃판 텍스처의 나선 점 수
    }),
    // 주인공 두 송이 (밭 가운데쯤, 관람자를 향함). [x, z, yaw]
    heroes: Object.freeze([Object.freeze([-3.7, 2, 0.12]), Object.freeze([3.7, 0.5, -0.1])]),
    heroStalk: Object.freeze([2.4, 2.1, 2.4]),     // 줄기 배율 (x, y, z) → 키 ≈ 4.6 m
    heroHead: 5.8,                                 // 머리 배율 → 꽃판 지름 ≈ 3 m
    heroPitch: -0.42,                              // 꽃판을 위로 젖힘 (rad) — 위에서 보는 카메라 쪽
    // Phyllotaxis: n번째 씨앗 = 각 n·137.5°, 반지름 c·√n (c = 꽃판 반지름 / √max)
    phyllo: Object.freeze({
      angle: 137.508, max: 1200, rate: 120,        // 꽃판당 최대 알, 누르는 동안 초당 알 (두 송이 동시)
      fillR: 0.95,                                 // 꽃판 반지름 중 씨앗이 차는 비율
      seedSize: 0.8,                               // 씨앗 크기 = c × 이 값 (glb 단위)
      popDur: 0.2,                                 // 새 씨앗이 돋는 시간 (s)
      focusRate: 14, focusMax: 260,                // focus 미리보기: 느리게 이만큼까지
      brown: '#9A6A34', dark: '#6A4320', hot: '#FF7A1A',   // 씨앗 색 · 열이 오르면 바깥 테두리 주황
      hotBand: 260,                                // 가장 최근 알 몇 개가 주황 테두리인가
      sparkle: '#FFC860', sparkleHz: 3.2,          // 꽃판이 끝까지 차면 반짝임
      doneBow: 0.22,                               // 완성 → 꽃판이 무거워져 고개 숙임 (rad)
    }),
    heatTime: 6,                                   // 계속 누름 6 s → 열 1 = 짧은 밤 (사용자 2026-12-03)
    coolTime: 5,                                   // 놓으면 1 → 0까지
    nightDur: 4,                                   // 짧은 밤 = 1.5시간 수면 (사용자 2026-12-03)
    night: Object.freeze({
      top: '#0A1230', bottom: '#24304E', sunElev: -10, sunIntensity: 0.08,
      dawnTop: '#4A5A92', dawnBottom: '#F3A574', dawnElev: 4, dawnIntensity: 0.8,
      bow: 1.05,                                   // 밤에 모든 해바라기가 고개 숙임 (rad)
    }),
    sky: Object.freeze({ bottom: '#FFFFFF', weight: 0.35 }),   // 뜨거울수록 지평선이 하얗게 (FIELD에서만, 최대 0.35)
    turn: 0.85,                                    // 열 1일 때 배경 해바라기가 두 송이 쪽으로 돌리는 비율
    wave: Object.freeze({ amp: 0.06, hz: 0.55, k: 0.045, heatAmp: 0.08 }),   // Trigonometric Wave: 고개 흔들림 (rad, Hz, 위치 위상 1/m)
    // Particle System: 이미터 = 두 꽃판
    particles: Object.freeze({
      count: 700, rate: 150, burst: 3.5, burstHeat: 0.82,   // 초당 방출 × (0.3 + 열), 열 > burstHeat면 × burst (폭주)
      life: 2.4, speed: 2.2, lift: 0.9, drag: 0.7, spread: 0.9,   // 수명 s, 초속 m/s, 위로 뜨는 가속(음의 중력), 감쇠 1/s
      size: 0.55, pollen: '#FFD54A', heat: '#FFF1D2', heatShare: 0.35,
      overheatBurst: 160,                          // 열 1 순간 한꺼번에
    }),
    shimmer: Object.freeze({
      color: '#FFF4DA', base: 0.05, hot: 0.22, speed: 2.2,
      planes: Object.freeze([[0, 6, -6, 22, 9], [-14, 5, -30, 40, 10], [16, 6, -48, 50, 12], [0, 7, -66, 80, 14]]),   // [x, y, z, 폭, 높이]
    }),
    closeView: Object.freeze({ distance: 24, height: 9, dur: 1.4 }),   // 첫 누름 → 두 송이 가까이 (ctx.view)
    hintEvery: 0.2,                                // 안내 줄(열기) 갱신 간격 (s)
  }),

  // --- 9월 고뇌 작품 (design-works m09.md, wt-e) [초안] ---------------------
  w09: Object.freeze({
    scarecrow: Object.freeze([0, 0, 0]),   // 작품 로컬 (m)
    sway: 0.03,                // 허수아비 바람 흔들림 (rad)
    // 고랑: 부채꼴 쐐기를 따라 지평선까지 (9월만 바깥 경계 없음 → outerR 너머 horizonR까지)
    furrow: Object.freeze({
      innerGap: 1.0,           // 마당 가장자리에서 첫 고랑까지 (m)
      edgeMargin: 1.1,         // 부채꼴 옆 경계(흙길)에서 띄움 (m)
      horizonR: 440,           // 마지막 고랑의 반지름 (FIELD 높이 안개 끝 420 너머)
      spacing: 0.55,           // 고랑 간격 = 둔덕 밑변 폭 (m)
      ridgeH: 0.22,            // 둔덕 높이 (m)
      color: '#C49A52',
      jitter: 0.07,            // 줄마다 밝기 흔들림
    }),
    grass: Object.freeze({
      count: 900, rMax: 62,    // 마른 풀 포기 수, 마당 중심에서 최대 반지름
      hMin: 0.3, hMax: 0.75,   // 포기 높이 (m)
      color: '#CDB46E',
      amp: 0.14, speed: 1.7,   // 바람 (높이 1 m당 흔들림 m, rad/s)
    }),
    plant: Object.freeze({
      gap: 0.8,                // 허수아비 앞 첫 줄까지 (m)
      perRow: 10, colGap: 0.42,
      max: 400,                // 보이는 씨·싹 최대 (카운터는 계속 셈)
      dropH: 0.7, dropDur: 0.25, growDur: 0.7,   // 씨가 떨어지는 높이·시간, 싹 자라는 시간 (s)
      stampAt: 10,             // 이만큼 심으면 수확 도장
      seed: '#6B4A2E', sprout: '#7FB24A',
    }),
    clickPx: 6,                // 이 픽셀 이하로 움직였으면 클릭 (드래그는 궤도 카메라)
    // FIELD 진입 후 천천히 뒤로·위로 물러남 (ctx.view). target을 밭 바깥쪽(-Z)으로 둬서 헛간이 시야를 가리지 않게
    view: Object.freeze({ delay: 1.2, target: Object.freeze([0, 0, -52]), distance: 83, height: 13, dur: 12 }),
  }),

  // --- 10월 해탈 작품 (design-works m10.md, wt-e) [초안] --------------------
  w10: Object.freeze({
    bench: Object.freeze([0, 0, 1.2]),      // 멈춘 작업대 (작품 로컬)
    // 작업대 뒤 와이어프레임 상자 탑 (= 그려지지 않은 아트 에셋, 늘어나는 개발 항목)
    tower: Object.freeze({
      columns: Object.freeze([[-0.7, -0.9], [0.05, -1.5], [0.75, -0.8]]),   // 기둥 바닥 (x, z)
      sizeMin: 0.55, sizeMax: 1.0,          // 상자 한 변 (m)
      jitter: 0.16, yaw: 0.4,               // 쌓일 때 어긋남 (m, rad)
      start: 15, max: 120,                  // 처음 상자 수, 최대 (그 뒤로는 안 늘어남)
      addEvery: 2.2,                        // 관람 중(focus·field) 이 초마다 하나 추가
      dropH: 1.4, dropDur: 0.7,             // 새 상자가 내려앉는 높이·시간
      color: '#EFE4C8', glow: '#FFD98A',    // 선 색, 놓아주기 게이지가 찰수록 이 색으로
      opacity: 0.9,
      tremble: 0.035,                       // 게이지 가득일 때 탑 떨림 (m)
    }),
    release: Object.freeze({
      hold: 3.0,                            // [초안] 게이지가 차는 시간 (s) — m10.md §미정
      drain: 2.0,                           // 손을 떼면 차오른 속도의 이 배로 빠짐
      rise: 0.8, accel: 0.25,               // 떠오르는 속도 (m/s), 가속 (m/s²)
      spread: 0.6,                          // 바깥으로 흩어지는 속도 (m/s)
      stagger: 3.0,                         // 아래 상자일수록 늦게 떠남 (s)
      fade: 6.0,                            // 상자 하나가 사라지는 시간 (s)
      lightIn: 1.5,                         // 다 사라진 뒤 빛이 켜지는 시간 (s)
    }),
    light: Object.freeze({ color: '#FFD98A', glow: 1.6, core: 0.06 }),   // 작업대 위 작은 빛 (스프라이트 크기·핵 반지름 m)
    leaves: Object.freeze({
      count: 70, halfX: 9, zMin: -9, zMax: 9, top: 8,   // 낙엽 영역 (작품 로컬)
      fall: 0.55, drift: 0.45, size: 0.14,
      colors: Object.freeze(['#C8642A', '#A8432A', '#D89A3A', '#8A5A34']),
    }),
  }),

  // --- 11월 쇄신 작품 (design-works m11.md, wt-e) [초안] --------------------
  w11: Object.freeze({
    // 옛 작물 줄 (X 방향) — 쟁기는 x0 → x1로 지나감
    crops: Object.freeze({
      rows: Object.freeze([-3.2, -1.8, -0.4, 1.0, 2.4]),   // 줄 z
      xMin: -5, xMax: 5, step: 1.1,                       // 줄 안 간격
      jitter: 0.18, scaleMin: 0.85, scaleMax: 1.15, lean: 0.18,
      sinkDur: 0.9,                                       // 흙으로 돌아가는 시간 (s)
      leftover: 0.2,                                      // 끝내 남는 조각 비율 (아깝지만 버림)
    }),
    // 새 고랑 = 옛 줄 사이 (청사진 윤곽 → 쟁기 뒤로 실제 둔덕이 그려짐)
    furrows: Object.freeze({
      rows: Object.freeze([-2.5, -1.1, 0.3, 1.7]),
      xMin: -5.6, xMax: 5.6, width: 0.6, ridgeH: 0.2,
      soil: '#7A6654',                                    // 서리 낀 갓 뒤집은 흙 (꼭대기 밝게)
    }),
    grid: Object.freeze({ xMin: -8, xMax: 8, zMin: -5, zMax: 4, step: 0.5 }),   // 설계도 모눈
    blueprint: '#6FA8FF', blueprintDim: '#3E5F8A',       // 밝은 윤곽 / 모눈 (palette BLUEPRINT)
    gridOpacity: 0.32, outlineOpacity: 0.85,
    plow: Object.freeze({ x0: -7.5, x1: 7.5, z: 3.3, dur: 6.0, bob: 0.03 }),    // 맨 앞줄 앞을 지나감, 지나가는 시간 (s)
    sparkle: Object.freeze({ wait: 0.6, dur: 3.0, fade: 1.6, size: 0.7, color: '#CFE2FF' }),   // 남은 조각 반짝임
    rewind: 2.0,                                          // 되감기 속도 배수
    frost: Object.freeze({ count: 260, halfX: 9, zMin: -6, zMax: 6, top: 3.5, size: 0.09, color: '#E6F0FF', drift: 0.12 }),
    clickPx: 6,
  }),

  // --- 12월 여명 작품 (design-works m12.md, wt-e) [초안] --------------------
  w12: Object.freeze({
    plot: Object.freeze([0, 0, 4]),         // 작은 새 밭 (m12_plot.glb, 3.4 × 2.4 m) — 관람자 쪽으로 당겨 둠
    ridgeTop: 0.16,                         // 둔덕 꼭대기 높이 (m12_plot.py와 같은 값)
    ridgeZ: Object.freeze([-0.81, -0.27, 0.27, 0.81]),   // 둔덕 줄 z — 앞줄(마지막)은 내년 씨앗 자리
    cropX: Object.freeze([-1.2, -0.4, 0.4, 1.2]),
    // 작물 배치: 뒤 3줄 × 4 (이름 = m12_crops.glb 노드)
    cropKinds: Object.freeze(['m12_cabbage', 'm12_carrot', 'm12_barley', 'm12_radish']),
    stages: 3,                              // 클릭 한 번 = 한 단계, 3단계면 다 자람
    growDur: 0.55, growStagger: 0.05,       // 타임랩스: 단계 하나가 자라는 시간, 포기마다 늦게
    // 해 (마우스를 위로 올릴수록 떠오름)
    sun: Object.freeze({
      dist: 230, x: 18,                     // 밭 바깥쪽(-Z) 거리, 옆으로 비킴 (m)
      elevMin: -6, elevMax: 12,             // 해 고도 (°) — 12°면 착지 시점 화면 위 끝 안쪽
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
    snow: Object.freeze({ count: 320, halfX: 7, zMin: -5, zMax: 7, top: 6, fall: 0.5, drift: 0.25, size: 0.07, color: '#F4F6F8' }),
    dew: Object.freeze({ count: 90, size: 0.05, color: '#E8F6FF', from: 0.45, to: 0.85 }),   // 해 진행 from→to에서 나타남
    wish: Object.freeze({
      maxLen: 20,                           // [초안] 글자 수 제한 (저장 안 함)
      max: 4,                               // 앞줄 씨앗 자리 수
      slotX: Object.freeze([-1.05, -0.35, 0.35, 1.05]),
      floatY: 2.0, floatDur: 1.6, dropDur: 1.1, plantDur: 0.8,
      textH: 0.42,                          // 떠오른 글자 높이 (m)
      color: '#FFE9C2', seedGlow: '#FFD98A',
      seedScale: 1.7, seedGlowSize: 0.8,    // 소원 씨앗 크기 배수(glb 9 cm 기준), 빛 스프라이트 (m)
    }),
    clickPx: 6,
  }),
});
