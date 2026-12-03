// 원 그래프 배치: 방향(heading) h는 위에서 볼 때 -Z(12시)에서 시계방향 라디안.
// dir(h) = (sin h, 0, -cos h). 밭 인덱스 i의 중심 heading = i * 45°.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const L = CONFIG.layout;
export const SECTOR_RAD = THREE.MathUtils.degToRad(L.sectorDeg);
export const SECTOR_COUNT = L.months.length;
export const MID_R = (L.yardR + L.outerR) / 2;

export function indexOfMonth(month) {
  return L.months.indexOf(month);
}

export function monthOfIndex(i) {
  return L.months[((i % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT];
}

export function headingOfIndex(i) {
  return i * SECTOR_RAD;
}

/** heading(라디안) → 가장 가까운 밭 인덱스 (0..7) */
export function indexOfHeading(h) {
  const i = Math.round(h / SECTOR_RAD);
  return ((i % SECTOR_COUNT) + SECTOR_COUNT) % SECTOR_COUNT;
}

/** 수평 위치: heading h 방향으로 s만큼 (s<0이면 반대편) */
export function polar(h, s, y = 0, out = new THREE.Vector3()) {
  return out.set(Math.sin(h) * s, y, -Math.cos(h) * s);
}

/** 월드 x,z → heading (0..2π) */
export function headingOfPoint(x, z) {
  const h = Math.atan2(x, -z);
  return h < 0 ? h + Math.PI * 2 : h;
}

/**
 * 작품 로컬 좌표계 (design-overview §2-5):
 *   원점 = 밭 중심(반지름 MID_R) 지면, +Z = 마당 쪽(관람자 쪽), +X = 관람자 오른쪽, +Y = 위.
 *   glb 정면(+Z)이 그대로 관람자를 본다.
 */
export function sectorFrame(index) {
  const heading = headingOfIndex(index);
  const center = polar(heading, MID_R);
  const half = SECTOR_RAD / 2;
  return Object.freeze({
    index,
    month: monthOfIndex(index),
    heading,
    span: SECTOR_RAD,
    innerR: L.yardR,
    outerR: L.outerR,
    center,                     // 월드 Vector3 (읽기 전용으로 쓸 것)
    rotationY: -heading,        // 작품 group에 ctx가 넣는 회전
    /** 로컬 (x, z)가 이 부채꼴 안인가 */
    contains(x, z) {
      const wx = center.x + Math.cos(heading) * x - Math.sin(heading) * z;
      const wz = center.z + Math.sin(heading) * x + Math.cos(heading) * z;
      const r = Math.hypot(wx, wz);
      if (r < L.yardR || r > L.outerR) return false;
      let d = headingOfPoint(wx, wz) - heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      return Math.abs(d) <= half;
    },
  });
}
