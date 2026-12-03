// 헛간 자리표시: 상자 몸통 + 박공지붕 + 창 3개. 월별 상태 부품은 배치 1 (wt-c, glb 이름 규칙 = design-barn).
// 문은 12시(3월, -Z) 쪽.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT } from './layout.js';

const B = CONFIG.barn;
// 월 인덱스별 창 밝기 [초안] (design-barn: 3 따뜻 · 4 흐림 · 6 전부 밝음 · 9 하나만 · 10 꺼짐)
const WINDOW_GLOW = [
  [1.0, 1.0, 1.0], [0.3, 0.3, 0.0], [0.6, 0.4, 0.4], [1.4, 1.4, 1.4],
  [0.0, 1.0, 0.0], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0], [0.6, 0.0, 0.6],
];

export function createBarn(scene) {
  const group = new THREE.Group();
  group.name = 'barn';

  const red = new THREE.MeshStandardMaterial({ color: '#A8322A', roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#403D3D', roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(B.width, B.wallH, B.depth), red);
  body.position.y = B.wallH / 2;
  body.name = 'barn_body';
  group.add(body);

  // 박공지붕: 삼각 단면을 깊이 방향으로 압출
  const shape = new THREE.Shape();
  shape.moveTo(-B.width / 2 - 0.4, 0);
  shape.lineTo(B.width / 2 + 0.4, 0);
  shape.lineTo(0, B.roofH);
  shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: B.depth + 0.8, bevelEnabled: false });
  roofGeo.translate(0, B.wallH, -(B.depth + 0.8) / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.name = 'barn_roof';
  group.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 4.2, 0.2),
    new THREE.MeshStandardMaterial({ color: '#664229', roughness: 0.9 }),
  );
  door.position.set(0, 2.1, -B.depth / 2 - 0.1);
  door.name = 'barn_door';
  group.add(door);

  const windows = [];
  for (let n = 0; n < 3; n++) {
    const w = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 1.2, 1.4),
      new THREE.MeshStandardMaterial({ color: '#2A2622', emissive: '#FFD98A', emissiveIntensity: 0 }),
    );
    w.position.set(B.width / 2 + 0.1, 3.6, -3.5 + n * 3.5);
    w.name = `barn_window_${n}`;
    group.add(w);
    windows.push(w);
  }

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.pick = 'barn';
    }
  });
  scene.add(group);

  /** f = 밭 인덱스(소수, 순환) — 회전 중 다음 달 상태로 보간 */
  function setBlend(f) {
    const n = SECTOR_COUNT;
    const i0 = ((Math.floor(f) % n) + n) % n;
    const i1 = (i0 + 1) % n;
    const k = f - Math.floor(f);
    windows.forEach((w, j) => {
      w.material.emissiveIntensity = THREE.MathUtils.lerp(WINDOW_GLOW[i0][j], WINDOW_GLOW[i1][j], k);
    });
  }

  return { group, setBlend };
}
