// 5월 무대 수치 (stages/m05.js 전용 — 배치 6, 사용자 2026-12-09 "달별 수치 파일 분리" ★ 승인).
// CONFIG.stages[5]로 읽음 (ctx.config.stages[ctx.month]). 땅 손질은 CONFIG.land.months[5] 위에 createLand opts로 덮어씀.
// 이 파일은 그 달 무대 담당만 고친다. 다른 달 파일·src/config.js 본문은 건드리지 않는다.
// SoT = design-works/m05.md §C안 무대 + §배치 6 구현. 무대 좌표: 원점 = 밭 가운데 지면, +Z = 관람자 쪽. [초안] = 사용자 눈 확인 전
export default {
  // 배치 7 §12-1 색보정 (OutputPass 뒤 sRGB): gain·lift → 채도 → 대비 → split-tone
  grade: { sat: 0.9, con: 1.06, lift: 0, gain: 1.0, shadow: '#7A5A3A', highlight: '#F2C27A', split: 0.12 },
  // 대표 구도 (착지) — 나무(≈9 m)가 화면 높이 ≈ 0.6, 땅을 기는 덩굴이 앞쪽에 굵게 (넓은 밭에 작은 나무 금지)
  camera: {
    position: [1.2, 5.4, 17.5], target: [1.2, 4.1, 0],
    orbit: { minDistance: 9, maxDistance: 26, minPolar: 0.95, maxPolar: 1.48, azimuth: 0.55 },
  },
  // 같은 나무 = ctx.config.stages[4].oneTree 골격의 나이 3.4 × 0.95 → 키 ≈ 9 m (4월보다 자람, 잎 성김 — 가뭄)
  tree: { age: 3.4, scale: 0.95, lean: 0.1, leanAz: 0.15, sink: 0.15, bark: 'dry' },
  clumps: {
    leaves: 10, fold: 0.45, size: [0.5, 0.78], along: 0.25,
    tint: [0.38, 0.66], green: 0.25,                        // 0 싱싱 → 0.5 마름 (누런 잎이 많고 초록 조금)
    fallen: 0, fallenR: [1.2, 5.5], fallenFlat: 0.34,         // 땅에 떨어진 뭉치 — 피드백 3라운드(사용자 2026-12-10 ★ "땅 위 마른 잎 덩어리가 어색") 22 → 0
  },
  // Differential Growth (#12) 덩굴 — 굵은 튜브 (실 같은 덩굴 금지). 땅 위에서만 DG 힘(스프링·정렬·반발 + 마디 끼우기),
  //   줄기에 닿으면 줄기 → 큰 가지를 따라 나선으로 감아 오름 (감긴 부분은 굳음)
  vine: {
    count: 12, maxVines: 14, ringR: [5, 8.5],            // 처음 줄기 수 · 살아 있는 상한 · 뿌리 둘레 반지름 (m)
    radius: 0.15, taper: 9, lift: 0.85,                     // 튜브 반지름 (m) · 끝이 가늘어지는 점 수 · 땅 위 높이 (반지름 배)
    capRadial: 8, capRings: 1,                              // (배치 7 a5) 마디 = 둥근 끝 원통: 둘레 · 반구 고리 수 (1 = 45°) — 마디당 48 tri (예전 원통 32)
    bury: [3, 2.4], growTip: [0.15, 5],                     // (피드백 3라운드) 뿌리 끝 점 수만큼 흙 속으로 (반지름 배) · 변화 중 자라는 끝 가늘기 (끝 반지름 비 · 점 수)
    restLen: 0.45, maxEdge: 0.72,                           // 이웃 점 쉬는 길이 / 이보다 길면 점 끼움
    repelR: 1.0, repel: 0.45, attract: 0.35, align: 0.16, maxStep: 0.07,
    relax: 0.5,   // 배치 11 (사용자 2026-12-12 "덩굴이 서로 충돌해 부들거림"): 한 걸음에 힘의 이만큼만 옮김. 1이면 반발·스프링이 매 걸음 넘쳐 덩굴 전체가 두 모양 사이를 오감(땅 점 87%가 걸음마다 0.07 m 왕복) → 0.5면 멈춤
    growRate: 1.4, nodeRate: 3.0, growZone: 30, tipShare: 0.65,   // 초당 끼우는 점 · 점 예산 · 생장점 가까이 비율
    groundMax: 110, active: 80,                            // 땅 점 상한 · 활성 구간 (생장점에서 이만큼, 그 뒤는 굳음)
    tipSpeed: 0.9, steer: 0.7, wander: 1.0, wanderFreq: 0.12,
    startLen: 2.2, preSim: 34,                              // 처음 길이 (m) · 시작 전 미리 자란 시간 (s)
    reach: 0.25, climbSpeed: 1.0, helix: 0.55, climbTop: [0.6, 0.97],   // 줄기에 닿는 거리 · 감는 속도 (m/s) · 나선 기울기 (rad) · 길 비율까지
    pathTo: [0.25, 0.75],                                   // 감는 길 끝: 줄기 꼭대기(0.25) / 큰 가지 끝(0.75) 비율 (나머지 = 둘째 가지)
    color: '#55682A', dead: '#7A6040', tint: 0.035,
    leafChance: 0.3, leafScale: 0.8, leafTint: [0.05, 0.3], maxLeaves: 1400,
    shake: { dur: 0.7, amp: 0.4, hz: 3.2, attack: 0.12 },   // attack = 흔들림이 차오르는 비율 (배치 10: 첫 프레임 최대 X)
    bornDur: 1.6,                                        // (배치 10) 새로 돋은 덩굴이 뿌리부터 자라 나오는 시간 (s)
    sim: { dt: 1 / 30, maxSub: 1 },                     // 프레임당 최대 1걸음 (밀리면 느려질 뿐)
  },
  // 붉은 꽃 = 급한 일. 컵 모양 꽃잎 5장 + 노란 가운데, 크게 (지름 m)
  flower: {
    color: '#D8261A', inner: '#8E0E0A', core: '#FFD35A', emissive: '#3A0503', emissiveK: 0.6,
    size: 1.1, per: 4, max: 60, bloomDur: 0.8, face: 0.55, climbShare: 0.5,   // 땅 꽃은 관람자 쪽으로 기울임(rad) · 감긴 쪽에 피는 비율
    startUrgent: 3, every: 6, maxUrgent: 3, minNodes: 16,    // 처음 급한 줄기 · FIELD에서 every초마다 하나 (동시에 maxUrgent까지)
  },
  // (배치 7 a3) 도장 순간 (공용 stampBeat 블룸과 같은 프레임): 줄기 꼭대기(≈ 3.4 m) 앞에 꽃 한 송이가 피어오름 — 급한 붉은 꽃과 다른 따뜻한 흰빛.
  //   color·inner·core = 꽃잎 끝·안쪽·가운데 · size = 지름 (m) · out = 줄기 겉에서 관람자 쪽 (m) · y = 높이 더함 · face = 얼굴을 관람자 쪽으로 (0 위 · 1 정면)
  //   dur = 피는 시간 (s) · pop = 피는 동안 부풂 · rise = 줄기 쪽에서 밀려 나오는 거리 (m) · spin = 돌며 핌 (rad) · glow = emissive [남는 값, 꼭짓점] · glowDur = 빛 0 → 꼭짓점 → 남는 값 (s)
  stampFx: {
    color: '#FFF1D6', inner: '#F2A65A', core: '#FFD35A', emissive: '#FFB866',
    size: 1.7, out: 0.35, y: -0.1, face: 0.8, dur: 1.6, pop: 0.18, rise: 0.4, spin: 1.2, glow: [0.15, 0.9], glowDur: 1.4,
  },
  // 밭 작은 나무 (피드백 1라운드, 사용자 2026-12-10 "3월처럼 밭 이랑 새싹 자리에도 그 달 주인공"): 이랑 꼭대기에 4월보다 자란 작은 나무들,
  //   그루마다 굵은 덩굴이 땅에서 기어 와 줄기 → 가지로 감겨 있음 (사용자 "나무가 있으면 덩굴로 감싸게 — 나무 한 그루 = 내가 작업하는 하나의 로직,
  //   나무 덩굴 = 버그나 트러블"). 시뮬 없음 = 미리 만든 나선 튜브(주인공 감기와 같은 나선 식). 붉은 꽃 없음(끊을 수 있는 급한 덩굴 = 주인공 덩굴만).
  //   주인공 덩굴이 자라는 둘레(ringR 8.5 m) 밖에만. 템플릿 단위 = 배율 1 (나이 3.0 → 키 ≈ 8.9 m)
  fieldTrees: {
    count: 56, seed: 5151, rMin: 9.6, rMax: 14, minDist: 2.3, maskMin: 0.75,
    view: { half: 0.42, pad: 9, near: 6 },                  // 대표 구도 카메라 → 주인공 사이 부채꼴 (rad) · 주인공 뒤로 더 (m) · 카메라 둘레 (m) — 앞 모서리 큰 나무 비움
    age: 3.0, lean: 0.1, scale: [0.27, 0.34], tilt: [0, 0.04], sink: 0.05,   // 키 ≈ 2.4~3 m
    radial: 5, minR: 0.07, extend: 0.3,
    clumps: { leaves: 6, size: [0.8, 1.15], along: 0.25 },
    vines: {
      per: 3, variants: 2, radius: 0.2, radial: 5, step: 0.3,    // 그루마다 덩굴 수 · 모양 종류(InstancedMesh 하나씩) · 튜브 반지름·둘레·점 간격 (템플릿 단위) — 그림자 안 드리움(tri 예산)
      ground: [3.2, 5.5], wiggle: [0.3, 0.75],              // 땅에서 기어 오는 거리 · 구불거림
      top: [0.6, 0.95], pathTo: [0.25, 0.75], taper: 7,      // 감는 길 끝 비율 · 줄기 꼭대기 / 큰 가지 / 둘째 가지 (주인공 pathTo와 같은 뜻) · 끝 가늘어지는 점 수
      leafEvery: 2, leafChance: 0.45, leafSize: 1.0,         // 덩굴 잎 (주인공 덩굴 잎 모양)
    },
    barkJitter: 0.08, leafJitter: 0.1,
  },
  // 이전 달 → 이 달 (피드백 2라운드, 사용자 2026-12-10 ★ "착지 = 앞 달 끝 모습 → onEnter 뒤 자동으로 이 달 모습 → 그다음 인터랙션"):
  //   착지 = 4월 끝(기운 어린 나무들 — stages[4].tree · fieldTrees의 나이·배율 · 마른 잎 · 덩굴 없음 · 균열 없음)
  // (피드백 3라운드, 사용자 2026-12-10 ★ "단계로 한 번에 하나씩 · 인내의 시간 = 느리고 끈질기게 감아 오르는 시간 — 빠르지 않게, 버티며 올라감"):
  //   ① 나무 ≈ 2 s → ② 가뭄 ≈ 1.5 s → ③ 덩굴 ≈ 5.5 s (땅 짧게 → 밑동부터 천천히 감아 오름) → ④ 꽃 ≈ 1.4 s.
  //   [a, b] = intro.raw 구간 (시간 비례 0 → 1 = dur 초)
  intro: {
    dur: 10,
    tree: { k: [0.03, 0.22] },                                // ① 주인공 나이·배율·기울기 4월 → 5월
    leaves: { k: [0.05, 0.22], from: 0.62, ao: 0.85 },        // ① 잎 색 4월 끝(색 0.62 — 마름) → 제 색 · ao = 뭉치 정점색 평균 그늘 (밭 잎 색 바꿈 기준)
    field: { k: [0.03, 0.22], lag: [0, 0.25], scale0: 0.82, leafT0: 1.45 },   // ① 밭 작은 나무 (셰이더 — 템플릿 배율 4월/5월 ≈ 0.82 → 1) · 잎 뭉치가 가지 끝을 따라 나서는 나이
    env: [0.22, 0.37],                                        // ② 땅·하늘·안개·먼 나무·빛 4월 → 5월 (공용 intro 섞기를 이 구간으로)
    cracks: [0.23, 0.4],                                      // ② 균열 폭 0 → 제 폭 (벌어짐)
    ring: { k: [0.22, 0.37], from: '#7C8460' },              // ② 둘레 풀 색 4월 → 5월
    // ③ 주인공 덩굴 (미리 자란 DG): 땅 부분 crawl 구간에 둘레 → 밑동 · 감긴 부분 climb 구간에 밑동부터 (모든 줄기 같은 빠르기)
    //   lag = 줄기마다 늦음 (raw) · 멈칫멈칫 = 빠르기 1 ± pulse, pulses번
    vines: { crawl: [0.36, 0.5], climb: [0.47, 0.9], lag: 0.035, pulse: 0.6, pulses: 3 },
    fieldVines: { k: [0.38, 0.9], lag: 0.3, ground: 0.25 },   // ③ 밭 덩굴: 그루마다(나무와 같은 늦음) · 덩굴마다 늦게 뿌리부터 · 땅 부분 몫 (나머지 = 감아 오름)
    flowers: [0.86, 1], flowerStagger: 0.6,                   // ④ 붉은 꽃이 하나씩 핌 (꽃마다 늦음이 차지하는 몫)
  },
  // 클릭: 광선 ↔ 덩굴 점 거리 (m), 급한 덩굴은 거리 × urgentBias (조금 더 잘 잡힘)
  cut: {
    goal: 5, pickR: 0.8, urgentBias: 0.7, tipDur: 1.8, rootDur: 4, respawn: 7, fadeOut: 0.5,   // tipDur·rootDur = 시드는 시간 (배치 8: 떨어진 뒤 rope.*Delay부터) · fadeOut = 지우기 전 가늘어지는 시간 (배치 10)
    // (배치 8) 끊는 손맛 [초안] — 섬유질: 잘린 자리에서 per개 튐 (GPU 탄도, 풀 pool개를 돌려 씀). 속도 m/s · 수명 s · 길이·폭 m · 돎 rad/s ·
    //   up = 위로 더함 · spread = 무작위 퍼짐 · stagger = 튀는 시각 흩어짐 (s) · g = 중력. 땅에 닿으면 멈추고 사라짐
    fibers: {
      pool: 160, per: 30, speed: [1.4, 3.4], up: 0.45, spread: 0.9, stagger: 0.06, life: [0.55, 1.2],
      len: [0.05, 0.13], wid: [0.008, 0.016], spin: [5, 16], g: 9.8,
      colors: ['#A9C46E', '#D6DFA6', '#6E8A3C', '#E8E2BC', '#8FA85A'],
    },
    // 잘린 덩굴 = 줄 (verlet). sub = 고정 걸음 (s) · maxSub = 프레임당 상한 걸음 · iters = 길이 맞춤 반복 · damp = 속도 남김 · friction = 땅 미끄럼 줄임
    //   잘린 쪽: 감긴 점이 잘린 끝부터 peel점/s로 떨어짐 (tipFree점까지 — 그 너머는 감긴 채 시듦) · 뿌리 쪽: 잘린 끝 rootFree점만 처짐
    //   recoil = 잘린 끝 튕김 (m/s, recoilN점에 걸쳐 줄어듦) + recoilUp · tipDelay·rootDelay = 떨어지는 시간 (그 뒤 시듦)
    rope: {
      sub: 1 / 60, maxSub: 3, iters: 4, g: 9.8, damp: 0.99, friction: 0.55,
      peel: 18, peelJitter: 0.05, tipFree: 14, rootFree: 4,
      recoil: 2.2, recoilUp: 0.3, recoilN: 5, tipDelay: 1.4, rootDelay: 0.9,
    },
  },
  // (배치 8) 가뭄 땅 아지랑이 (사용자 2026-12-12 ★ 확정 — composer 패스 방식, 수치는 초안): 화면 아래 band(비율)에서 위로 옅어짐 · amp = 일렁임 px (화면 높이 1080 기준 — 아주 옅게) ·
  //   wave = [촘촘함 (화면 높이당), 오르는 빠르기, 시간 배] · ② 가뭄 단계(intro.env)와 함께 차오름. on: false = 끔 (패스도 안 그림)
  haze: { on: true, amp: 1.0, band: 0.34, wave: [9, 0.55, 1] },
  // 덩굴 땅 높이 격자 (land.heightAt 미리 구움 — 시뮬마다 노이즈 안 부름)
  heightGrid: { half: 15, step: 0.25 },
  // 배치 12 (사용자 2026-12-12 피드백): 도장 뒤 밭 나무 물결 — 도장 delay초 뒤 주인공 나무(원점)에서 speed m/s로 퍼짐:
  //   그루마다 grow초에 배율 1 → scale (서서히) → 다 커진 뒤 잎 뭉치가 바람에 날아감 (뭉치마다 stagger초 안에서 늦게 출발, fly초 동안
  //   돌며 바람 쪽 dist m · 위로 rise m · 옆 소용돌이 swirl m · 돎 spin rad, 작아지며 흩어져 사라짐) → 앙상한 가지만 남음 (그 무대 동안 유지)
  //   dir = 바람 방향 (수평, 정규화) (5월엔 바람 흔들림 없음 — 날림 방향만)
  fieldFly: Object.freeze({
    delay: 2, speed: 4, scale: 1.3, grow: 3,
    fly: 4, stagger: 1.8,
    dir: Object.freeze([1, 0, 0.35]), dist: 4.5, rise: 2.6, swirl: 0.5, spin: 5,
  }),
};
