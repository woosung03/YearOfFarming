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
    select: Object.freeze({ dist: 90, y: 70 }),   // 마당 중심 축, 정면 밭 반대편
    rotateDur: 1.2,
    dragPxPerSector: 220,   // 드래그 이 픽셀만큼 = 45°
    drop: Object.freeze({
      prepDur: 0.4,
      steps: Object.freeze([40, 18, 7]),          // 70 → 40 → 18 → 7
      stepDur: 0.2, stepHold: 0.3,
      landDur: 0.6,
      shake: 0.35,          // 단계마다 미세 흔들림 (m)
    }),
    field: Object.freeze({
      back: 12,             // 밭 중심에서 마당 쪽으로 물러선 거리
      eyeY: 2.5, lookY: 1.2,
      minDist: 4, maxDist: 22,
      minPolar: 0.35, maxPolar: 1.45,   // rad
      maxAzimuth: 1.1,                  // 정면 기준 ±rad
      viewDur: 1.2,                     // ctx.view 기본 이동 시간 (s)
    }),
    switchY: 140,
    switchMoveDur: 0.8,
    desat: 0.25, blurPx: 2,             // 전환 중 캔버스 filter
    filterMs: 300,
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
});
