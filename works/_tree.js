// 1학기 공용 나무 키트 (배치 3 계약) — 3·4·5·6월 "한 그루 이야기"가 같은 씨앗·나무껍질·잎을 쓴다.
// SoT = design-works §2 배치 3 재기획, m03~m06.md §배치 3 재기획. 수치 = CONFIG.tree
// 소유 wt-a(3·4월): 함수 추가만, 아래 시그니처는 바꾸지 않는다. 다른 wt(5·6월)는 import만.
//
//   loadSeed(ctx)                       → Promise<Object3D>  m03_seed 복제 (재질도 복제, 빛 = CONFIG.tree.seed)
//   barkMaterial(THREE, cfg, state)     → MeshStandardMaterial  state = 'fresh' | 'dry' | 'dead'
//   leafMaterial(THREE, cfg, state)     → MeshStandardMaterial  (양면, 인스턴스 색 사용)
//   createBranches(THREE, cfg, { capacity, material })
//       → { mesh, set(segments), count }   segments = [{ a:[x,y,z], b:[x,y,z], r }] (작품 로컬, r = 반지름 m)
//   createLeaves(THREE, cfg, { capacity, material })
//       → { mesh, setAt(i, pos, dir, scale = 1, tint = 0), hide(i), setCount(n), commit() }
//         dir = 잎이 향하는 방향(Vector3, 정규화 안 해도 됨) · tint = 0..1 (fresh → dead 쪽 색 섞기)
// cfg = ctx.config.tree. 만든 쪽이 dispose 한다 (mesh.geometry · material).
const STATES = ['fresh', 'dry', 'dead'];

function pickState(state) {
  if (!STATES.includes(state)) throw new Error(`[tree] unknown state: ${state}`);
  return state;
}

/** m03_seed.glb 복제. 재질을 복제해 다른 달과 공유하지 않음 */
export async function loadSeed(ctx) {
  const cfg = ctx.config.tree;
  const root = await ctx.loadGLB(cfg.seed.path);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.name === 'm03_seed_glow') {
        m.emissive = new ctx.THREE.Color(cfg.seed.glow);
        m.emissiveIntensity = cfg.seed.glowIntensity;
      }
    }
  });
  return root;
}

export function barkMaterial(THREE, cfg, state = 'fresh') {
  return new THREE.MeshStandardMaterial({
    name: `tree_bark_${pickState(state)}`,
    color: cfg.bark[state],
    roughness: cfg.bark.roughness,
  });
}

export function leafMaterial(THREE, cfg, state = 'fresh') {
  return new THREE.MeshStandardMaterial({
    name: `tree_leaf_${pickState(state)}`,
    color: '#FFFFFF',                 // 실제 색 = 인스턴스 색 (setAt tint)
    roughness: cfg.leaf.roughness,
    side: THREE.DoubleSide,
  });
}

/** 가지 선분 → 원통 InstancedMesh. 원통 = 높이 1, 바닥이 원점, +Y 방향 */
export function createBranches(THREE, cfg, { capacity, material }) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, cfg.branch.radial, 1, false);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.count = 0;
  const up = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  const api = {
    mesh,
    get count() { return mesh.count; },
    set(segments) {
      const n = Math.min(segments.length, capacity);
      for (let i = 0; i < n; i++) {
        const seg = segments[i];
        a.fromArray(seg.a); b.fromArray(seg.b);
        d.subVectors(b, a);
        const len = d.length();
        const r = Math.max(cfg.branch.minR, seg.r);
        if (len > 1e-6) q.setFromUnitVectors(up, d.multiplyScalar(1 / len)); else q.identity();
        s.set(r, Math.max(len, 1e-6), r);
        m.compose(a, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
  return api;
}

/** 잎 한 장 = 끝이 뾰족한 마름모(길이 1, +Y 방향, 바닥이 원점) InstancedMesh */
export function createLeaves(THREE, cfg, { capacity, material }) {
  const L = cfg.leaf.size;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 0.22 * L, 0.45 * L, 0, 0, L, 0, -0.22 * L, 0.45 * L, 0,
  ], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0, 1, 0.45, 0.5, 1, 0, 0.45], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.count = capacity;
  const fresh = new THREE.Color(cfg.leaf.fresh), dry = new THREE.Color(cfg.leaf.dry), dead = new THREE.Color(cfg.leaf.dead);
  const col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const api = {
    mesh,
    /** tint 0 = fresh, 0.5 = dry, 1 = dead */
    setAt(i, pos, direction, scale = 1, tint = 0) {
      dir.copy(direction);
      if (dir.lengthSq() < 1e-9) dir.set(0, 1, 0);
      q.setFromUnitVectors(up, dir.normalize());
      s.setScalar(scale);
      m.compose(pos, q, s);
      mesh.setMatrixAt(i, m);
      if (tint <= 0.5) col.copy(fresh).lerp(dry, tint * 2); else col.copy(dry).lerp(dead, (tint - 0.5) * 2);
      const j = (rand() - 0.5) * cfg.leaf.jitter;
      col.offsetHSL(0, 0, j);
      mesh.setColorAt(i, col);
    },
    hide(i) { mesh.setMatrixAt(i, zero); },
    setCount(n) { mesh.count = Math.min(n, capacity); },
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
  for (let i = 0; i < capacity; i++) api.hide(i);
  api.commit();
  return api;
}

export const TREE_STATES = Object.freeze(STATES.slice());
