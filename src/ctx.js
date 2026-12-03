// 작품 모듈 계약 (design-overview §2-5). 작품은 이 ctx와 자기 group만 만진다.
//
// works/mXX.js:
//   export const month = 3;
//   export function createWork(ctx) {
//     return {
//       group,                // THREE.Group — 작품 로컬 좌표 (layout.js sectorFrame 주석). ctx가 배치한다
//       update(dt, t, state), // 매 프레임. state: 'idle'(멀리) | 'focus'(SELECT 정면) | 'field'(FIELD 안)
//       onEnter(), onExit(),  // FIELD 진입(착지 완료)·이탈(RISE 시작)
//       onPointer(ev),        // FIELD에서만. ev 아래 참고
//       onKey(ev),            // (선택) FIELD에서만. 예약 키(Esc ← → Enter R)는 오지 않는다
//       dispose(),
//     };
//   }
//
// onPointer ev = {
//   type: 'down' | 'up' | 'move',
//   button: 0(좌) | 2(우) | -1(move),
//   hit: THREE.Intersection | null,   // 이 작품 group 대상 레이캐스트 결과 (가장 가까운 것)
//   point: THREE.Vector3 | null,      // hit.point를 작품 로컬 좌표로
//   ndc: THREE.Vector2,               // 화면 정규좌표 (-1..1)
//   ray: THREE.Ray,                   // 월드 광선
//   native: PointerEvent,
// }
//
// ctx.view(opts) — FIELD 안 시점 이동 (배치 1 계약). 이 작품이 FIELD일 때만 동작, 아니면 바로 resolve.
//   opts = { target: [x,y,z] | Vector3 (작품 로컬), distance?, height?, dur? } | null(착지 시점 복귀)
//   distance = target까지 거리(기본 지금 거리), height = target 기준 카메라 높이(기본 지금 방향 유지)
//   이동 중 궤도 카메라는 꺼지고 끝나면 이전 상태로. 거리 제한은 distance를 담도록 넓혀지고 null이나 FIELD 이탈 때 복원.
//   onExit 뒤 정리는 main이 한다 (다음 착지는 늘 기본 시점). returns Promise
//   우클릭(button 2)은 컨텍스트 메뉴가 막혀 있다. 좌드래그는 OrbitControls도 받는다 —
//   작품이 드래그를 독점해야 하면 ctx.orbit(false)로 잠깐 끈다.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { monthInfo } from './months.js';
import { loadGLB } from './loader.js';

/**
 * @param {object} deps { scene, frame (layout.sectorFrame), sky, ui, controls, director }
 */
export function createCtx({ scene, frame, sky, ui, controls, director }) {
  const info = monthInfo(frame.month);
  const toWorld = (v) => {
    const p = Array.isArray(v) ? new THREE.Vector3(v[0], v[1], v[2]) : v.clone();
    return p.applyAxisAngle(THREE.Object3D.DEFAULT_UP, frame.rotationY).add(frame.center);
  };
  return Object.freeze({
    THREE,
    month: frame.month,
    info,                     // { month, keyword, text, stage, hint } — 읽기만
    sector: frame,            // { index, month, heading, span, innerR, outerR, center, rotationY, contains(x,z) }
    config: CONFIG,           // 읽기만 (frozen)
    loadGLB,                  // (path) => Promise<THREE.Object3D>
    sky: Object.freeze({
      /** { top?, bottom?, sunElev?, sunIntensity?, weight? } — FIELD에서만 의미, onExit에서 null로 */
      override: (params) => sky.override(params),
    }),
    ui: Object.freeze({
      /** 수확 도장 — 인터랙션을 한 번 끝냈을 때. 처음이면 true */
      stamp: () => ui.stamp(frame.month),
      hasStamp: () => ui.hasStamp(frame.month),
      /** 카드의 인터랙션 안내 줄 바꾸기 (예: "심은 칸 12 / 끝없음") */
      setHint: (text) => ui.setCardHint(text),
    }),
    /** FIELD 궤도 카메라 켜기/끄기 (드래그를 작품이 써야 할 때) */
    orbit: (enabled) => { controls.enabled = enabled; },
    /** FIELD 안 시점 이동 — 머리 주석 참고. returns Promise */
    view: (opts) => director.fieldView(frame.index, opts && {
      target: toWorld(opts.target), distance: opts.distance, height: opts.height, dur: opts.dur,
    }),
    audio: null,              // 사운드 미정 (project-state)
    // scene은 일부러 주지 않는다: 작품은 자기 group만 만진다
  });
}

/** main이 쓰는 배치 헬퍼: 작품 group을 밭 중심·방향에 놓는다 */
export function placeWork(group, frame) {
  group.position.copy(frame.center);
  group.rotation.set(0, frame.rotationY, 0);
}
