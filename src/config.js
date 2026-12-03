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
});
