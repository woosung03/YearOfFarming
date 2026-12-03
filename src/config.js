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
});
