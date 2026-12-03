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
//   우클릭(button 2)은 컨텍스트 메뉴가 막혀 있다. 좌드래그는 OrbitControls도 받는다 —
//   작품이 드래그를 독점해야 하면 ctx.orbit(false)로 잠깐 끈다.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { monthInfo } from './months.js';
import { loadGLB } from './loader.js';

/**
 * @param {object} deps { scene, frame (layout.sectorFrame), sky, ui, controls }
 */
export function createCtx({ scene, frame, sky, ui, controls }) {
  const info = monthInfo(frame.month);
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
    audio: null,              // 사운드 미정 (project-state)
    // scene은 일부러 주지 않는다: 작품은 자기 group만 만진다
  });
}

/** main이 쓰는 배치 헬퍼: 작품 group을 밭 중심·방향에 놓는다 */
export function placeWork(group, frame) {
  group.position.copy(frame.center);
  group.rotation.set(0, frame.rotationY, 0);
}
