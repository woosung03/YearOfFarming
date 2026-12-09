// 월드: 하늘 섬 윗면 = 흰 돌 마당 원판 + 8개 부채꼴 밭(계절색, 원 그래프) + 경계 돌 줄눈.
// 섬 테두리·기둥·밑동·구름 바다 = src/hub/island.js. 밭 팻말 = src/signs.js. 날씨 = src/weather.js.
// (사용자 2026-12-09: 문 뒤 밭·바깥 땅·풀·울타리 지움)
// 지면 층은 서로 겹치지 않게 만든다 (부감 높이에서 z-fighting 줄무늬가 생김 — design-sky-season §6).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT, SECTOR_RAD, headingOfIndex, polar, MID_R } from './layout.js';
import { applyFrost, FROST_INDEX } from './frost.js';

const L = CONFIG.layout;
const G = CONFIG.ground;
const W2 = CONFIG.world2;

/** 값 노이즈 (정점 색용, 부드러운 얼룩) */
function noise2(x, z) {
  const s = Math.sin(x * 0.37 + z * 0.11) * 0.5 + Math.sin(x * 0.13 - z * 0.29 + 1.7) * 0.3
    + Math.sin(x * 0.91 + z * 0.73 + 4.1) * 0.2;
  return s;   // 대략 -1..1
}

/** 지오메트리(수평, y=0)에 정점 색 노이즈: 1 ± amp. colorAt(x,z)가 있으면 그 색에 곱한다 */
function paintVertices(geo, amp, colorAt = null) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const v = 1 + noise2(x, z) * amp;
    if (colorAt) colorAt(x, z, c); else c.setRGB(1, 1, 1);
    col[i * 3] = c.r * v; col[i * 3 + 1] = c.g * v; col[i * 3 + 2] = c.b * v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

/**
 * 배경색 (sky.js가 매 프레임 채움): 하늘 돔 지평선 아래 · 구름 바다가 멀리서 번지는 색 (src/hub/island.js).
 */
export const BACKDROP = { color: { value: new THREE.Color() } };

export function createWorld(scene) {
  const group = new THREE.Group();
  group.name = 'world';
  scene.add(group);

  // ---------- 마당 ----------
  const yardGeo = new THREE.CircleGeometry(L.yardR, 64).rotateX(-Math.PI / 2);
  paintVertices(yardGeo, W2.groundNoise);
  const yard = new THREE.Mesh(
    yardGeo,
    new THREE.MeshStandardMaterial({ color: G.yard, roughness: 1, vertexColors: true }),
  );
  yard.name = 'yard';
  yard.receiveShadow = true;
  group.add(yard);

  // ---------- 부채꼴 밭 ----------
  const sectors = [];
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i);
    const geo = new THREE.RingGeometry(
      L.yardR, L.outerR, L.groundSegments, 10,
      Math.PI / 2 - h - SECTOR_RAD / 2, SECTOR_RAD,
    ).rotateX(-Math.PI / 2);
    paintVertices(geo, W2.groundNoise);
    const mat = new THREE.MeshStandardMaterial({ color: G.sectors[i], roughness: 1, vertexColors: true });
    if (i === FROST_INDEX) applyFrost(mat);   // 11월 서리 = DLA 성에 (src/frost.js)
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `sector_${i}`;
    mesh.userData.pick = 'sector';
    mesh.userData.index = i;
    mesh.receiveShadow = true;
    group.add(mesh);
    sectors.push(mesh);
  }

  // ---------- 부채꼴 경계 돌 줄눈 — polygonOffset으로 밭 위에 ----------
  const pathLen = L.outerR - L.yardR;
  const pathMat = new THREE.MeshStandardMaterial({
    color: G.path, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i) + SECTOR_RAD / 2;
    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(L.pathWidth, pathLen).rotateX(-Math.PI / 2),
      pathMat,
    );
    polar(h, L.yardR + pathLen / 2, 0.02, path.position);
    path.rotation.y = -h;
    path.receiveShadow = true;
    path.name = `path_${i}`;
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
