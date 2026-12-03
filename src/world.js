// 월드 자리표시: 마당 원판 + 8개 부채꼴 밭(계절색) + 방사형 흙길 + 지평선 바닥.
// 울타리·풀·팻말은 배치 1 (wt-b).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, SECTOR_RAD, headingOfIndex, polar, MID_R } from './layout.js';

const L = CONFIG.layout;
const G = CONFIG.ground;

export function createWorld(scene) {
  const group = new THREE.Group();
  group.name = 'world';
  scene.add(group);

  // 지평선 바닥 (밭 바깥)
  const far = new THREE.Mesh(
    new THREE.CircleGeometry(CONFIG.camera.far * 0.6, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: G.path, roughness: 1 }),
  );
  far.position.y = -0.05;
  far.receiveShadow = true;
  group.add(far);

  // 마당
  const yard = new THREE.Mesh(
    new THREE.CircleGeometry(L.yardR, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: G.yard, roughness: 1 }),
  );
  yard.name = 'yard';
  yard.receiveShadow = true;
  group.add(yard);

  // 부채꼴 밭
  const sectors = [];
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i);
    const geo = new THREE.RingGeometry(
      L.yardR, L.outerR, L.groundSegments, 1,
      Math.PI / 2 - h - SECTOR_RAD / 2, SECTOR_RAD,
    ).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: G.sectors[i], roughness: 1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `sector_${i}`;
    mesh.userData.pick = 'sector';
    mesh.userData.index = i;
    mesh.receiveShadow = true;
    group.add(mesh);
    sectors.push(mesh);
  }

  // 방사형 흙길 (부채꼴 경계)
  const pathLen = L.outerR - L.yardR;
  const pathMat = new THREE.MeshStandardMaterial({ color: G.path, roughness: 1 });
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i) + SECTOR_RAD / 2;
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(L.pathWidth, pathLen).rotateX(-Math.PI / 2),
      pathMat,
    );
    polar(h, L.yardR + pathLen / 2, 0.02, path.position);
    path.rotation.y = -h;
    path.receiveShadow = true;
    group.add(path);
  }

  let highlighted = -1;
  function setHighlight(index) {
    if (index === highlighted) return;
    sectors.forEach((m, i) => {
      m.material.emissive.set(i === index ? '#ffffff' : '#000000');
      m.material.emissiveIntensity = i === index ? G.highlight : 0;
    });
    highlighted = index;
  }

  return {
    group,
    sectors,
    setHighlight,
    midR: MID_R,
  };
}
