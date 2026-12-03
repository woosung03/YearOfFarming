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
