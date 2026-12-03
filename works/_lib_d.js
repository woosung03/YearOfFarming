// wt-d(3·4·5·6월 작품) 공용 헬퍼. 작품은 자기 group 안에서만 쓴다 (계약 = src/ctx.js 머리 주석).
// 빛 표현은 점광원 대신 가산 스프라이트·emissive (작품 8개가 한 씬 → 광원 수 = 모든 재질 셰이더 비용).

const texCache = new Map();

function canvasTexture(THREE, key, size, paint) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** 가운데가 밝고 가장자리로 사라지는 원 (흰색 — 색은 재질 color로) */
export function glowTexture(THREE) {
  return canvasTexture(THREE, 'glow', 64, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
}

/** 바깥쪽 띠만 밝은 고리 (퍼지는 빛 고리) */
export function ringTexture(THREE) {
  return canvasTexture(THREE, 'ring', 128, (g, s) => {
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.7, 'rgba(255,255,255,0.08)');
    grd.addColorStop(0.88, 'rgba(255,255,255,0.9)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  });
}

export function additiveMaterial(THREE, Kind, { color, opacity = 1, map, size } = {}) {
  const m = new THREE[Kind]({
    color, opacity, map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  if (size !== undefined) { m.size = size; m.sizeAttenuation = true; }
  return m;
}

/** 가산 혼합 빛 스프라이트 */
export function glowSprite(THREE, color, size, opacity = 1) {
  const s = new THREE.Sprite(additiveMaterial(THREE, 'SpriteMaterial', { color, opacity, map: glowTexture(THREE) }));
  s.scale.setScalar(size);
  return s;
}

/** 바닥에 눕힌 가산 평면 (glow·ring 텍스처) */
export function groundDecal(THREE, tex, color, opacity = 1) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: tex, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.raycast = () => {};   // 클릭 판정에서 빼기
  return m;
}

/**
 * 상자 안에 흩어진 점 입자. box = [sx, sy, sz], center = [x, y, z] (작품 로컬)
 * returns { points, pos(Float32Array), count, wrap(i) }
 */
export function boxParticles(THREE, { count, box, center, color, size, opacity }) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = center[0] + (Math.random() - 0.5) * box[0];
    pos[i * 3 + 1] = center[1] + (Math.random() - 0.5) * box[1];
    pos[i * 3 + 2] = center[2] + (Math.random() - 0.5) * box[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, additiveMaterial(THREE, 'PointsMaterial', {
    color, opacity, size, map: glowTexture(THREE),
  }));
  points.raycast = () => {};
  points.frustumCulled = false;
  const lo = center[1] - box[1] / 2;
  const hi = center[1] + box[1] / 2;
  return {
    points, pos, count,
    /** y를 반대쪽 끝으로 감기 */
    wrapY(i, up) {
      const y = pos[i * 3 + 1];
      if (up && y > hi) pos[i * 3 + 1] = lo;
      else if (!up && y < lo) pos[i * 3 + 1] = hi;
    },
    commit() { geo.attributes.position.needsUpdate = true; },
  };
}

/** glb 안에서 이름으로 찾기. 다중 재질이라 Group이 된 경우 그 Group을 돌려준다 */
export function part(root, name) {
  const o = root.getObjectByName(name);
  if (!o) throw new Error(`[wt-d] glb part not found: ${name}`);
  return o;
}

/**
 * glb 하나(root)를 인스턴스 모양으로: root 안의 Mesh마다 InstancedMesh 하나(재질이 여럿이면 여럿).
 * 같은 instanceId = 같은 포기. 안 쓰는 칸은 크기 0 행렬. bound = 레이캐스트·컬링용 고정 구 (작품 로컬)
 */
export function instancedParts(THREE, root, capacity, bound) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const meshes = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const im = new THREE.InstancedMesh(g, o.material, capacity);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.castShadow = true;
    im.receiveShadow = true;
    im.boundingSphere = bound.clone();   // 행렬이 매 프레임 바뀌므로 다시 계산하지 않게
    meshes.push(im);
  });
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const api = {
    meshes,
    set(i, m) { for (const im of meshes) im.setMatrixAt(i, m); },
    hide(i) { api.set(i, zero); },
    commit() { for (const im of meshes) im.instanceMatrix.needsUpdate = true; },
  };
  for (let i = 0; i < capacity; i++) api.hide(i);
  api.commit();
  return api;
}

/** o 아래 모든 Mesh 재질을 복제 (같은 glb를 두 번 쓰거나 색을 바꿀 때 캐시 공유 끊기) */
export function ownMaterials(o) {
  o.traverse((m) => {
    if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
  });
  return o;
}

/** o 아래 Mesh 재질 목록 (이름 → 재질) */
export function materialsByName(o) {
  const out = {};
  o.traverse((m) => {
    if (!m.isMesh) return;
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) out[x.name] = x;
  });
  return out;
}

/** 이 오브젝트가 marker(userData 키)를 가진 조상 아래에 있나 → 그 조상 */
export function tagged(obj, key) {
  for (let o = obj; o; o = o.parent) if (o.userData[key] !== undefined) return o;
  return null;
}

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (m.map && !m.map.userData.shared) m.map.dispose();
      m.dispose();
    }
  });
}

/** 지수 감쇠 (프레임률 무관): cur → target */
export function damp(cur, target, rate, dt) {
  return target + (cur - target) * Math.exp(-rate * dt);
}

/** 심장 박동 (쿵-쿵, 쉼) — phase 0..1 → 0..1 */
export function heartbeat(phase) {
  const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
  return Math.min(1, bump(phase, 0.12, 0.05) + 0.6 * bump(phase, 0.32, 0.06));
}

export const easeOutCubic = (k) => 1 - (1 - k) ** 3;
export const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
export const clamp01 = (k) => Math.min(1, Math.max(0, k));
