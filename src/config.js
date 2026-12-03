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
  sky: Object.freeze({
    introColor: '#3A4660',  // 중립 새벽색 [초안]
    // [하늘 위, 하늘 아래(지평선)] — 3개짜리 원본은 위·아래 두 색으로 줄임 [초안]
    colors: Object.freeze([
      ['#BFD6E8', '#F6C9A8'],   // 3 봄 아침
      ['#9AA0A6', '#B4B8BC'],   // 4 흐린 봄
      ['#C99A5E', '#D9A86C'],   // 5 늦봄 오후
      ['#FFF4DE', '#FFE9C2'],   // 6 한여름 한낮
      ['#5A4A7A', '#E07B4C'],   // 9 초가을 황혼
      ['#3E2A5A', '#6E4A8E'],   // 10 가을 저녁
      ['#070D1C', '#0E1A33'],   // 11 늦가을 밤
      ['#1B2A55', '#F2A6A0'],   // 12 겨울 새벽 (#FFD98A = 해 뜨는 쪽, 배치 1)
    ]),
    fogNear: 80, fogFar: 420,   // [초안]
    // 계절 태양 [초안]: 고도(°)·세기
    sunElev: Object.freeze([25, 35, 45, 70, 8, 4, -10, 2]),
    sunIntensity: Object.freeze([1.6, 0.9, 1.5, 2.2, 1.1, 0.6, 0.15, 0.5]),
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
    hemi: 0.55,
    key: 1.0, fill: 0.35, rim: 0.6,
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
