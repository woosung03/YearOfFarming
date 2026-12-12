// 무대 모듈 계약 (배치 5 계약 커밋 — design-overview §2-6, 기획서 v3 §3). 무대는 이 ctx와 자기 scene만 만진다.
//
// stages/mXX.js  (배치 5 = 자리표시 한 줄 파일, 배치 6에서 달마다 교체):
//   export const month = 3;
//   export const assets = ['models/m03_hero.glb'];   // (선택) 이웃 달에 있을 때 미리 받아 둘 glb — 장면은 만들지 않음
//   export async function load(ctx) {                // DROP 시작에 호출. 허브 하강과 겹쳐 돈다. 끝나면 resolve
//     return {
//       scene,              // 무대 전용 THREE.Scene (허브 scene과 분리). 하늘·안개·조명도 여기에 (stages/_stage.js 프리셋)
//       camera: {
//         pose: { position: [x, y, z], target: [x, y, z] },   // 대표 구도 (무대 좌표) — 주인공이 화면 1/3~1/2
//         orbit: { minDistance, maxDistance, minPolar, maxPolar, azimuth, enabled },
//                           // (선택, 빠진 값 = CONFIG.stage.orbit) azimuth = 대표 구도 방향 기준 ±rad, 팬 없음
//       },
//       update(dt, t),      // 무대가 화면에 있을 때만 (미끄러져 들어오고 나가는 동안 포함)
//       onEnter?(), onExit?(),   // 착지 완료(카드가 뜸) / RISE·SWITCH 시작
//       onPointer?(ev),     // FIELD에서만. ev 아래 참고
//       onKey?(ev),         // FIELD에서만. 예약 키(Esc ← → Enter R)는 오지 않는다
//       render?(renderer, camera),   // (선택) 후처리 등 직접 그릴 때. 없으면 renderer.render(scene, camera)
//       resize?(w, h),      // (선택) render를 쓰면 창 크기 변경 때 (CSS px)
//       intro?,             // (선택) buildStage opts.intro로 만든 st.intro — 이전 달 → 이 달 진행 (tools/shot이 __yof.introK로 기다림)
//       warm?(renderer),    // (선택) 배치 8: 무대 장면 밖 재질(GPU 패스 등)을 덮개 동안 미리 컴파일 — Promise|null. 호스트가 4 s 안에서 기다림
//       dispose(),          // 이 무대가 만든 지오메트리·재질·텍스처·렌더 타깃·그림자 맵 전부 해제
//                           //   (loadGLB 캐시 원본은 건드리지 않음 — _stage.js createTracker가 대신 해 줌)
//     };
//   }
//
// 무대 좌표: 원점 = 가꾸는 밭 가운데 지면(y ≈ 0, 높이 = land.heightAt), +Z = 관람자 쪽(문으로 들어온 쪽), +X = 관람자 오른쪽, +Y = 위.
//
// onPointer ev = {
//   type: 'down' | 'up' | 'move',
//   button: 0(좌) | 2(우) | -1(move),
//   hit: THREE.Intersection | null,   // 무대 scene 레이캐스트 결과 (가장 가까운 것, raycast를 끈 메시는 빠짐) — 읽을 때만 계산 (안 읽으면 비용 0)
//   point: THREE.Vector3 | null,      // hit.point (무대 좌표)
//   ndc: THREE.Vector2, ray: THREE.Ray, native: PointerEvent,
// }
// 우클릭은 컨텍스트 메뉴가 막혀 있다. 좌드래그는 OrbitControls도 받는다 → 독점하려면 ctx.orbit(false).
//
// ctx.view(opts) — 무대 안 시점 이동. 이 달이 FIELD일 때만, 아니면 바로 resolve. returns Promise
//   opts = { target: [x,y,z] | Vector3 (무대 좌표), distance?, height?, dur? } | null(대표 구도 복귀)
//   이동 중 궤도 카메라는 꺼지고 끝나면 이전 상태로. 거리 제한은 distance를 담도록 넓혀지고 null·이탈 때 복원.
//   이동 중에도 Esc ← → 이탈은 받는다(이동을 끊고 약속을 resolve) → 무대는 onExit 뒤 then 콜백을 무시할 것.
//   이동 중에 ctx.view를 또 부르면 앞 이동은 끝점으로 순간이동한다 → 차례로 이을 때는 앞 약속의 then에서 부를 것 (9·10월).
// ctx.orbitLimits(o) — 궤도 한계를 잠깐 바꿈 (예: 3월 단면 시점에서 돌려 보기). o = { minPolar, maxPolar, azimuth,
//   minDistance, maxDistance } 일부 (빠진 값 = 무대 orbit) | null(되돌림). 방위각 기준 = 대표 구도 방향. 착지·이탈 때 저절로 비워짐.
//   ctx.view(target·distance) 전에 부르면 거리 한계도 이 값을 따름. 켜는 순간 튀지 않게 지금 시점이 한계 안인지 확인할 것.
// ctx.perf — 성능 예산(CPU 시뮬 ≤ 2 ms/프레임) 측정: const end = ctx.perf.time('rd'); …; end();
//   또는 ctx.perf.cpu('rd', ms). ?perf 오버레이·tools/shot --perf 표에 라벨별 평균 ms가 나온다.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { monthInfo } from './months.js';
import { loadGLB } from './loader.js';
import { indexOfMonth } from './layout.js';

const SKY = CONFIG.sky;

/** 그 달 하늘 팔레트 (CONFIG.sky — 허브 돔과 같은 값). 덮개 색 = horizon */
export function skyPalette(month) {
  const i = indexOfMonth(month);
  const [top, mid, horizon] = SKY.colors[i];
  return Object.freeze({
    top, mid, horizon,
    stars: SKY.stars[i],
    sunElev: SKY.sunElev[i],
    sunIntensity: SKY.sunIntensity[i],
  });
}

/**
 * @param deps { month, renderer, camera, ui, perf, controls, director }
 */
export function createStageCtx({ month, renderer, camera, ui, perf, controls, director }) {
  const info = monthInfo(month);
  const index = indexOfMonth(month);
  const toV = (v) => (Array.isArray(v) ? new THREE.Vector3(v[0], v[1], v[2]) : v.clone());
  return Object.freeze({
    THREE,
    month,
    info,                     // { month, keyword, text, stage, desc, hint, algo, algoNote } — 읽기만
    renderer,                 // 읽기·후처리용 (setSize·setPixelRatio·toneMapping 등 전역 설정은 바꾸지 않는다)
    camera,                   // 읽기·후처리용 (움직이려면 ctx.view)
    config: CONFIG,           // 읽기만 (frozen)
    loadGLB,                  // (path) => Promise<THREE.Object3D>  (캐시 원본의 clone)
    sky: Object.freeze({ palette: skyPalette(month) }),
    ui: Object.freeze({
      /** 수확 도장 — 인터랙션을 한 번 끝냈을 때. 처음이면 true */
      stamp: () => ui.stamp(month),
      hasStamp: () => ui.hasStamp(month),
      /** 카드의 관람 안내 줄 바꾸기 (예: "고랑 12 m / 끝없음") */
      setHint: (text) => ui.setCardHint(text),
    }),
    /** 무대 궤도 카메라 켜기/끄기 (드래그를 무대가 써야 할 때) */
    orbit: (enabled) => { controls.enabled = enabled; },
    /** 무대 궤도 한계 잠깐 바꾸기 — { minPolar, maxPolar, azimuth, minDistance, maxDistance } 일부 | null(되돌림). 착지·이탈 때 저절로 되돌아감 */
    orbitLimits: (o) => director.fieldOrbit(index, o),
    /** 무대 안 시점 이동 — 머리 주석 참고 */
    view: (opts) => director.fieldView(index, opts && {
      target: toV(opts.target), distance: opts.distance, height: opts.height, dur: opts.dur,
    }),
    perf: Object.freeze({ time: (label) => perf.time(label), cpu: (label, ms) => perf.cpu(label, ms) }),
    audio: null,              // 사운드 범위 밖 (project-state)
  });
}
