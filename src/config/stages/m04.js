// 4월 무대 수치 (stages/m04.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[4]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[4] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m04.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽. [초안] = 사용자 눈 확인 전
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 0.78, con: 0.95, lift: 0.02, gain: 1.0, shadow: '#9AA4AE', highlight: '#D8D6CC', split: 0.08 },
  // 1학기 한 그루 골격 (stages/_tree.js treeSkeleton) — 4·5·6월이 이 값 하나를 읽고 나이(age)·배율(scale)만 다르게 → 같은 나무가 자람.
  //   5·6월 무대도 ctx.config.stages[4].oneTree를 읽는다 (같은 시드 = 같은 나무). 배율 1 = 다 자란 크기 (나이 4 ≈ 10.5 m)
  oneTree: {
    seed: 1301,
    trunkH: 3.6, trunkSeg: 5, trunkBend: 0.12,              // 줄기 길이 (m) · 마디 수 · 휨
    primaries: 4, trunkFrom: 0.5, trunkSpread: 0.85, leadTilt: 0.18,   // 큰 가지 수(마지막 = 꼭대기 이어짐) · 돋는 줄기 높이 비율부터 · 벌어짐 (rad)
    firstLen: 3.0, depth: 4, fork: [2, 3], childFrom: 0.45, spread: 0.7, lenK: 0.72,   // 첫 가지 길이 · 가지 깊이 · 갈래 수 · 자식 길이 비율
    segPer: 3, bend: 0.32, rise: 0.05,                       // 가지당 마디 · 굽음 · 위로 휨
    tipR: 0.045, exp: 2.1, maxR: 0.6, flare: 0.5, flareH: 1.2,   // 파이프 모델 굵기 (끝 반지름 m × 끝 수^(1/exp)) · 밑동 넓어짐
  },
  // 대표 구도 (착지) — design-overview §2-0 무대 구도 기준에서 출발: 카메라 x = 시선 x, 나무 ≈ 화면 높이 1/2, 가운데 ≈ 가로 45 %
  camera: {
    position: [1.3, 5.0, 12.6], target: [1.3, 2.2, 0],
    orbit: { minDistance: 7, maxDistance: 20, minPolar: 0.95, maxPolar: 1.45, azimuth: 0.55 },
  },
  // 어린 나무 = 한 그루 골격의 나이 2.45 (줄기 + 큰 가지 + 둘째 가지 45 %) × 0.62 → 키 ≈ 4.8 m, +X 쪽으로 기움
  tree: { age: 2.45, scale: 0.62, lean: 0.26, leanAz: 0.15, sink: 0.12 },   // sink = 밑동을 땅에 묻는 깊이 (m)
  // 마른 잎 뭉치 (덩어리 잎 — 종이 조각 금지). 잎 12장 뭉치 = 4 × 3 칸 → 벌레 마스크 아틀라스 칸 하나
  clumps: {
    leaves: 12, cols: 4, rows: 3, fold: 0.5,
    size: [0.36, 0.56], along: 0.6, extra: 16,              // 뭉치 반지름 (m) · 가는 마디에 더 달 확률 · 끝 둘레 덧뭉치 수
    tint: [0.32, 0.82], green: 0.1,                          // 색 0 싱싱 → 0.5 마름 → 1 죽음 · 아직 초록 남은 비율
    fallen: 9, fallenR: [0.8, 3.2], fallenFlat: 0.38,       // 땅에 떨어진 뭉치 (나무 밑, 납작하게)
  },
  // Random Walk (#44) 벌레: 잎 마스크 아틀라스(뭉치 하나 = 칸 하나) 위를 무작위로 걸으며 파먹음.
  //   (배치 9, 사용자 2026-12-12 ★) 속도 일정 (speed × k) · 구멍·갉힌 가장자리·벌레는 늘 보임 (reveal.show — 조금 흐리게)
  bugs: {
    count: 14, tile: 96, atlasCols: 8,                      // 벌레 수 · 뭉치 하나 마스크 칸 (px, 잎 칸 = tile/cols × tile/rows) · 아틀라스 열 수
    speed: 0.32, turn: 1.8, bite: 2.6,                      // 잎 칸 UV/s · 방향을 새로 고르는 빈도 (/s) · 파먹는 반지름 (px)
    k: 1.0,                                                 // 걸음 속도 배율 [초안] (배치 8까지: 어둠 1.6 · 등불 빛 안 0.3)
    preTrails: [1, 4], preSteps: [18, 70],                  // 처음부터 남아 있는 벌레 길 (잎마다 줄 수 · 걸음 수 — 죽은 잎일수록 많음)
    size: [0.07, 0.045, 0.03], color: '#241E18', uploadHz: 6,
  },
  // 갈라진 땅: Random Walk 균열(조각 타일 아님) — 나무 밑동에서 바깥으로 꺾이며 걷는 균열 + 갈래. (배치 9) 늘 보임 × reveal.show
  cracks: {
    radius: 4.8, res: 512,                                  // 원판 반지름 (m) · 텍스처 해상도
    seeds: 26, startR: 0.12, len: [90, 240], turn: 0.55, branch: 0.018, width: [1.9, 0.7], stopNear: 0.5,
    color: '#2E241A', dry: '#B09A76', dryAlpha: 0.28, y: 0.02,
  },
  // (배치 9, 사용자 2026-12-12 ★ "4월 등불 연출 → 나무를 건드리면 잎사귀가 우수수"): 등불(모델·빛·도장 번짐·등장 ④) 없앰.
  // 드러남 = 무대 전체 한 값 [초안]: show = 벌레 길(구멍·갉힌 가장자리)·균열·벌레가 보이는 정도 (늘 보이되 조금 흐리게 — 1 = 배치 8 등불 빛 한가운데) ·
  //   color = 채도 빠진 회색 → 제 색 몫 (0 = 배치 8 빛 밖 회색 그대로) · desat·dim = 회색 세기 · holeK·holeSoft = 구멍이 커지는 show 구간
  //   rim = 벌레 길 가장자리 깊이: r = 번짐 반경 (마스크 px) · k = 둘레 어둡게 · shadow = 한쪽(잎 위쪽) 안쪽 그림자 거리 (px) · shadowK = 그 세기
  //   bugShow = 벌레가 보이는 show [시작, 다 보임] (등장 끝에 크기로 서서히)
  reveal: {
    show: 0.62, color: 0.12, desat: 0.5, dim: 0.9, holeK: 0.3, holeSoft: 0.25,
    rim: { r: 2.5, k: 0.42, shadow: 1.6, shadowK: 0.3 },
    bugShow: [0.08, 0.3],
  },
  // (배치 9) 잎 떨어짐 [초안] — 마우스가 주인공 나무의 달린 잎 뭉치를 스치면(호버, 누름도) 그 뭉치가 떨어지고 낱잎이 우수수. 주인공만 (밭 나무는 안 떨어짐)
  //   goal = 도장까지 떨어뜨릴 뭉치 수 (달린 뭉치 42개 중) · reach = 판정 반지름 = 뭉치 크기 × reach + brush (m) · perMove = 포인터 한 번에 떨어지는 최대 수
  //   fall = 뭉치가 떨어짐: speed = 평균 낙하 (m/s → 시간 = 높이 / speed, [min, max] s) · drift = 옆으로 내려앉는 거리 [m] · sway = 옆 흔들림 (m) · spin = 뒤집힘 (rad)
  //   burst = 뭉치 하나가 흩날리는 낱잎 수 · leaf = 낱잎: pool 장 (다 쓰면 가장 오래 쌓인 잎부터 다시) · size (m 배율, 잎 길이 ≈ 0.95 × size) ·
  //     fallSpeed (m/s) · sway 폭 (m) · swayHz · spin (rad/s) · spread = 처음 옆 속도 (m/s) · drag = 옆 속도 줄어듦 (1/s) · jitter = 색 밝기 흔들림
  drop: {
    goal: 20, reach: 0.85, brush: 0.2, perMove: 2,
    fall: { speed: 2.2, min: 0.9, max: 2.4, drift: [0.3, 1.1], sway: 0.35, spin: 1.6 },
    burst: [8, 13],
    leaf: { pool: 360, size: [0.32, 0.46], fallSpeed: [0.55, 1.0], sway: [0.15, 0.35], swayHz: [0.5, 1.1], spin: [1.5, 4.5], spread: [0.3, 1.1], drag: 1.2, jitter: 0.08,
      tone: [0.5, 0.7] },   // 낱잎 밝기 배율 — 1이면 뭉치보다 확 밝아 보임 (배치 9 PC 포스터)
  },
  // (배치 8) 마른 잎 뭉치 바람 [초안] — 정점 셰이더 (m04.js windVert). 뭉치마다 위상 = 자리 해시 (밭 나무는 + 템플릿 안 뭉치 자리)
  //   amp = 큰 흔들림 (m, 월드) · flutter = 잎 떨림 (m) · speed = 시간 배 · field = 밭 작은 나무 세기 배 · dir = 바람 방향 (월드, 정규화함)
  //   땅에 떨어진 뭉치는 안 흔들림. 벌레도 달린 뭉치의 큰 흔들림을 따라감 (CPU 같은 식)
  wind: { amp: 0.045, flutter: 0.012, speed: 1.3, field: 0.6, dir: [1, 0, 0.35] },
  // 밭 작은 나무 (피드백 1라운드, 사용자 2026-12-10 "3월처럼 밭 이랑 새싹 자리에도 그 달 주인공"): 이랑 꼭대기에 작은 기운 나무 수십 그루 —
  //   같은 한 그루 골격(oneTree)을 줄인 템플릿 하나(InstancedMesh 가지 1 + 잎 뭉치 1). 재질 = 주인공 가지·잎 재질 공유 → 벌레 길 구멍이 함께 보임 (배치 9: 잎은 안 떨어짐).
  //   자리 = _tree.js fieldSpots (시드 고정 · 주인공 둘레 rMin 안 비움 · 대표 구도 카메라 → 주인공 사이 부채꼴 비움). 템플릿 단위 = 배율 1 (키 ≈ 7.7 m)
  fieldTrees: {
    count: 64, seed: 4141, rMin: 4.4, rMax: 13.8, minDist: 2.0, maskMin: 0.75,
    view: { half: 0.32, pad: 9, near: 3.5 },                  // 부채꼴 반각 (rad) · 주인공 뒤로 더 (m) · 카메라 둘레 (m)
    age: 2.45, lean: 0.26, scale: [0.2, 0.3], tilt: [0.04, 0.22], sink: 0.05,   // 키 ≈ 1.5~2.3 m · 기울기 (rad) · 밑동 묻힘 (m)
    radial: 5, minR: 0.08, extend: 0.3,                     // 가지 원통 (템플릿 단위)
    clumps: { leaves: 6, size: [0.85, 1.2], along: 0.5, extra: 3 },   // 잎 뭉치 (템플릿 단위, 주인공보다 조금 크게 — 작아도 덩어리로 읽히게 · 잎 6장 = 그림자까지 tri 예산)
    fallen: [0, 2], fallenR: [0.25, 0.8], fallenSize: 0.5,  // 그루마다 발치에 떨어진 뭉치 (m · 주인공 뭉치 크기 배) — 주인공 뭉치 InstancedMesh에 덧붙임
    barkJitter: 0.08, leafJitter: 0.1,
  },
  // 이전 달 → 이 달 (피드백 2라운드, 사용자 2026-12-10 ★ "착지 = 앞 달 끝 모습 → onEnter 뒤 자동으로 이 달 모습 → 그다음 인터랙션"):
  //   착지 = 3월 끝(이랑에 새싹 · 봄 초록 땅). 새싹 = 3월 m03_sprout 끝 모양(stage2)을 구운 대역 — 배율은 3월과 같게 (심은 새싹 1.3 · 밭 새싹 0.55~0.8)
  // (피드백 3라운드, 사용자 2026-12-10 ★ "단계로 한 번에 하나씩 · 공허함 = 희망차게 자라던 것이 조용히 비어 가는 것"):
  //   ① 자람 grow ≈ 4 s → ② 머무름 ≈ 1 s → ③ 비어 감 ≈ 3 s → ④ 벌레 길·균열 드러남 (배치 9 — 등불 대신). [a, b] = intro.raw 구간 (시간 비례 0 → 1 = dur 초, 착지 뒤 CONFIG.stage.intro.delay 기다림)
  intro: {
    dur: 9,
    grow: [0.04, 0.47],                                                         // ① 주인공 자람 (새싹 → 곧은 초록 어린 나무)
    sprout: { scale: 1.3, sink: 0.02, yaw: 0.6, sinkK: [0.05, 0.17], depth: 0.04 },   // 주인공 자리 새싹: 땅으로 가라앉는 구간 · 다 가라앉을 때 더 묻는 깊이 (m)
    tree: { age0: 0.12, scale0: 0.3, slow: 1.6, lean: [0.62, 0.92] },          // 나이 age0 → tree.age · 배율 scale0 → tree.scale (slow = 끝으로 갈수록 천천히 — 잎 돋는 나이에 시간을 더) · ③ 기움 0 → tree.lean
    leaves: { tint0: 0.04, ao: 0.85, age0: 0.35, dry: [0.6, 0.86], stagger: 0.55 },   // 잎 싱싱(tint0) → 제 색 — ③ 뭉치마다 차례로 (stagger = 늦음이 차지하는 몫) · ao = 뭉치 정점색 평균 그늘
                                                                                //   age0 = 잎 뭉치가 어린 나무 끝에 돋는 나이 → 자라는 가지 끝을 따라 제 자리로
    fallen: { k: [0.66, 0.92], stagger: 0.6, drift: 0.35 },                    // ③ 마른 뭉치가 가지(작은 나무는 수관)에서 떨어져 내려앉음 · 옆으로 흔들림 (m)
    field: { k: [0.06, 0.5], lag: [0, 0.3], age0: 0.12, scale0: 0.55, sprout: [0.55, 0.8], sinkK: [0, 0.25], tintSpread: 1.5 },   // 밭 작은 나무 ① 셰이더 자람 (템플릿 배율 scale0 → 1) · 그루마다 늦음 · 새싹 배율 · 제 나무 진행 기준 가라앉음 · ③ 그루마다 차례로 마름
    weeds: { k: [0.62, 0.92], from: '#8CCB5A' },                                // ③ 밭 잡초가 돋음 (키 0 → 제 키 · 색 3월 새싹 초록 → 4월)
    ring: { k: [0.6, 0.9], from: '#A9C46E' },                                   // ③ 둘레 풀 색 3월 → 4월
    env: [0.6, 0.88],                                                           // ③ 땅·하늘·안개·먼 나무·빛 3월 → 4월 (공용 intro 섞기를 이 구간으로)
    desat: [0.6, 0.86],                                                         // ③ 채도 빠짐 (reveal.desat·dim) — 자라는 동안은 제 색
    show: [0.8, 0.98],                                                          // ④ (배치 9) 벌레 길·균열·벌레가 드러남 0 → reveal.show
  },
  timeScale: 0.3,                                          // 벌레 걸음 = 0.3배 시간 (공허함 — 배치 1 원칙)
  // 하늘·빛: 흐린 회색 (해는 약하게, 하늘 반사광 쪽으로)
  light: { hemi: 1.4, key: 1.5, rim: 0.7 },
  clear: { r: 3.2 },                                        // 나무 둘레 잡초 비움 (m)
  // 땅 풀 층 덮어쓰기 (CONFIG.land.months[4].tufts 대신 — 밭 잡초를 낮고 성기게: 나무·떨어진 잎이 묻히지 않게)
  land: {
    tufts: [
      { mode: 'field', count: 380, h: [0.12, 0.36], colors: ['#7E8460', '#8E8A66', '#6E7254', '#8A8262'] },
      { mode: 'ring', count: 500, h: [0.2, 0.5], r: [18, 55], colors: ['#7C8460', '#8E8C68'] },
    ],
  },
  // 배치 12 (사용자 2026-12-12 피드백): 도장 뒤 밭 나무 물결 — 도장 delay초 뒤 주인공 나무(원점)에서 speed m/s로 퍼짐:
  //   그루마다 grow초에 배율 1 → scale (서서히) → 다 커진 뒤 잎 뭉치가 바람에 날아감 (뭉치마다 stagger초 안에서 늦게 출발, fly초 동안
  //   돌며 바람 쪽 dist m · 위로 rise m · 옆 소용돌이 swirl m · 돎 spin rad, 작아지며 흩어져 사라짐) → 앙상한 가지만 남음 (그 무대 동안 유지)
  //   dir = 바람 방향 (수평, 정규화) = wind.dir
  fieldFly: Object.freeze({
    delay: 2, speed: 4, scale: 1.3, grow: 3,
    fly: 4, stagger: 1.8,
    dir: Object.freeze([1, 0, 0.35]), dist: 4.5, rise: 2.6, swirl: 0.5, spin: 5,
  }),
};
