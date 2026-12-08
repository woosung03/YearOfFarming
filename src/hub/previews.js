// 허브 정지 미리보기 (design-overview §2-0 허브 · 기획서 v3 §2-1): 부채꼴마다 그 달 주인공 실루엣 소품 1개.
// 배치 5 = 기본 도형 자리표시 (CONFIG.previews) — 배치 6에서 달마다 저폴리 glb로 교체.
// 매 프레임 CPU 갱신 0: 8달 소품을 메시 하나로 합쳐 행렬을 굳힘. 클릭 대상 아님.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';
import { indexOfMonth, sectorFrame } from '../layout.js';

const V = CONFIG.previews;

/** kind별 단위 높이 1 실루엣 (지오메트리 목록, 바닥 y = 0) */
function shapes(kind) {
  const out = [];
  const add = (geo, x, y, z) => { geo.translate(x, y, z); out.push(geo); };
  switch (kind) {
    case 'tree':
      add(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 6), 0, 0.25, 0);
      add(new THREE.IcosahedronGeometry(0.32, 0), 0, 0.68, 0);
      break;
    case 'post':        // 허수아비
      add(new THREE.CylinderGeometry(0.04, 0.04, 1, 5), 0, 0.5, 0);
      add(new THREE.BoxGeometry(0.7, 0.05, 0.05), 0, 0.72, 0);
      add(new THREE.SphereGeometry(0.09, 6, 4), 0, 0.95, 0);
      break;
    case 'box':         // 작업대 + 상자 탑
      add(new THREE.BoxGeometry(0.9, 0.25, 0.4), 0, 0.125, 0.35);
      add(new THREE.BoxGeometry(0.35, 0.35, 0.35), -0.15, 0.175, -0.2);
      add(new THREE.BoxGeometry(0.3, 0.3, 0.3), 0.1, 0.5, -0.2);
      add(new THREE.BoxGeometry(0.26, 0.26, 0.26), -0.05, 0.78, -0.18);
      break;
    case 'plow':        // 쟁기
      add(new THREE.BoxGeometry(0.2, 0.35, 0.7), 0, 0.175, 0);
      add(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 5).rotateX(-0.9), 0, 0.55, 0.45);
      break;
    case 'hut':         // 작은 새 헛간
      add(new THREE.BoxGeometry(0.8, 0.55, 0.8), 0, 0.275, 0);
      add(new THREE.ConeGeometry(0.62, 0.45, 4).rotateY(Math.PI / 4), 0, 0.775, 0);
      break;
    default:
      add(new THREE.BoxGeometry(0.6, 1, 0.6), 0, 0.5, 0);
  }
  return out;
}

export function createPreviews(scene) {
  // 8달 소품을 월드 좌표로 굳혀 메시 하나로 합침 (draw call 1 + 그림자 1 — 허브 예산 ≤ 120)
  const parts = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  for (const item of V.items) {
    const i = indexOfMonth(item.month);
    if (i < 0) continue;
    const frame = sectorFrame(i);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, frame.rotationY);
    m4.compose(frame.center, q, sc.setScalar(item.h));
    for (const geo of shapes(item.kind)) {
      const g = (geo.index ? geo.toNonIndexed() : geo).applyMatrix4(m4);
      g.deleteAttribute('uv');
      parts.push(g);
      if (g !== geo) geo.dispose();
    }
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ color: V.color, roughness: 0.9, flatShading: true }));
  mesh.name = 'hub_previews';
  mesh.castShadow = true;
  mesh.raycast = () => {};        // 클릭 대상 아님 (부채꼴 클릭이 먼저)
  mesh.matrixAutoUpdate = false;  // 정지 — 매 프레임 CPU 갱신 0
  mesh.updateMatrix();
  scene.add(mesh);
  return { mesh };
}
