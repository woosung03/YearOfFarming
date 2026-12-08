// 1학기 공용 나무 키트 (배치 3 계약) — 3·4·5·6월 "한 그루 이야기"가 같은 씨앗·나무껍질·잎을 쓴다.
// 배치 5: works/_tree.js → stages/_tree.js 이동 (C안 무대가 import, 옛 works/m03~m06·m12는 경로만 고침). 배치 6 소유 = wt-a(3·4월)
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
//
// 추가 API (배치 3 wt-a — 3·4월이 써 보고 올림, 위 계약은 그대로):
//   lsystem(axiom, rules, n)            → string   rules = 'F…'(F 규칙) | { F: '…', X: '…' }
//   turtle(str, { origin, heading, normal, angle°, seg, jitter°, wobble°, tropism: { dir, k }, keep(a, b) })
//       → { segs: [{ a, b, d0, d1, depth, parent }], tips: [{ p, d, seg }] }  (+ − = normal 축 회전, & ^ = 평면 밖, [ ] 가지)
//         마디 길이 고정 + 상태 해시 흔들림 → G(n)의 그림이 G(n+1) 안에 그대로 남음 (중복 마디는 한 번만)
//   pipeRadii(segs, { tipR, exp = 2, maxR })   → segs (각 seg.r = tipR × 끝 개수^(1/exp), seg.leaves = 끝 개수)
//   revealSegments(segs, reveal, { out, rScale(seg, i), tipTaper })  → createBranches.set용 (경로 거리 reveal까지, 걸친 마디는 잘림)
//   leafSpots(THREE, segs, { count, rand, minDepth = 1, maxLeaves = 3, spread, up }) → [{ pos: Vector3, dir: Vector3, seg }]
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

// ---------- 배치 3 wt-a 추가 (3·4월이 써 보고 올림 — 시그니처 계약은 머리 주석 "추가 API") ----------
const DEG = Math.PI / 180;

/** L-System 다시 쓰기. rules = 'F[-F]F' (F 규칙 하나) 또는 { F: '…', X: '…' } */
export function lsystem(axiom, rules, n) {
  const map = typeof rules === 'string' ? { F: rules } : rules;
  let s = axiom;
  for (let i = 0; i < n; i++) {
    let o = '';
    for (const c of s) o += map[c] ?? c;
    s = o;
  }
  return s;
}

/** 거북이 상태 → [-1, 1] 해시. 같은 자리·같은 방향의 꺾임은 늘 같은 값 → G(n+1)의 앞부분이 G(n) 그림 그대로 */
function stateHash(x, y, z, hx, hy, hz, k) {
  let h = (Math.round(x * 256) * 73856093) ^ (Math.round(y * 256) * 19349663) ^ (Math.round(z * 256) * 83492791)
    ^ (Math.round((hx + hy * 3 + hz * 7) * 1024) * 2654435761) ^ (k * 374761393);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2d);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

function rotate(v, axis, ang) {   // 로드리게스 회전 (v, axis = [x,y,z], axis 단위)
  const c = Math.cos(ang), s = Math.sin(ang);
  const [x, y, z] = v, [ax, ay, az] = axis;
  const d = (ax * x + ay * y + az * z) * (1 - c);
  return [
    x * c + (ay * z - az * y) * s + ax * d,
    y * c + (az * x - ax * z) * s + ay * d,
    z * c + (ax * y - ay * x) * s + az * d,
  ];
}
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * 거북이 해석 (3D). 기호: F 한 마디 · + − 평면 안 회전(축 = normal) · & ^ 평면 밖 기울기 · [ ] 가지 · 그 밖은 무시.
 * opts = { origin, heading, normal: [x,y,z] · angle (°) · seg (m) · jitter (°, 꺾임마다 ±) · wobble (°, F마다 평면 밖 흔들림)
 *          tropism: { dir: [x,y,z], k } (F마다 heading을 dir 쪽으로 k만큼) · keep(a, b) → false면 그 마디를 버림(거북이는 계속) }
 * returns { segs: [{ a, b, d0, d1, depth, parent }], tips: [{ p, d, seg }] }  — d = 공리에서의 경로 거리(m), parent = 앞 마디 index | −1
 * 마디 길이 고정 + 상태 해시 흔들림 → G(n+1) = G(n)[…]… 의 앞부분이 G(n) 그림과 같음 (세대가 늘어도 이전 모양 유지)
 */
export function turtle(str, opts) {
  const ang = (opts.angle ?? 25) * DEG, jit = (opts.jitter ?? 0) * DEG, wob = (opts.wobble ?? 0) * DEG;
  const L = opts.seg ?? 1;
  const T = opts.tropism ? norm3(opts.tropism.dir) : null, tk = opts.tropism?.k ?? 0;
  const N = norm3(opts.normal ?? [0, 0, 1]);
  const keep = opts.keep ?? null;
  let p = (opts.origin ?? [0, 0, 0]).slice(), h = norm3(opts.heading ?? [0, 1, 0]);
  let d = 0, depth = 0, parent = -1, moved = false;
  const stack = [], segs = [], tips = [];
  const seen = new Set();
  for (const c of str) {
    if (c === 'F') {
      if (wob) h = norm3(rotate(h, norm3(cross3(h, N)), wob * stateHash(p[0], p[1], p[2], h[0], h[1], h[2], 3)));
      const q = [p[0] + h[0] * L, p[1] + h[1] * L, p[2] + h[2] * L];
      const key = `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)},${Math.round(p[2] * 100)}>${Math.round(q[0] * 100)},${Math.round(q[1] * 100)},${Math.round(q[2] * 100)}`;
      if (!seen.has(key) && (!keep || keep(p, q))) {
        seen.add(key);
        segs.push({ a: p, b: q, d0: d, d1: d + L, depth, parent });
        parent = segs.length - 1;
      }
      p = q; d += L; moved = true;
      if (T) h = norm3([h[0] + T[0] * tk, h[1] + T[1] * tk, h[2] + T[2] * tk]);
    } else if (c === '+' || c === '-') {
      const s = c === '+' ? 1 : -1;
      h = norm3(rotate(h, N, s * ang + jit * stateHash(p[0], p[1], p[2], h[0], h[1], h[2], s + 2)));
    } else if (c === '&' || c === '^') {
      const s = c === '&' ? 1 : -1;
      h = norm3(rotate(h, norm3(cross3(h, N)), s * ang + jit * stateHash(p[0], p[1], p[2], h[0], h[1], h[2], s + 5)));
    } else if (c === '[') {
      stack.push([p, h, d, depth, parent]); depth += 1; moved = false;
    } else if (c === ']') {
      if (moved && parent >= 0) tips.push({ p, d, seg: parent });
      [p, h, d, depth, parent] = stack.pop(); moved = false;
    }
  }
  if (moved && parent >= 0) tips.push({ p, d, seg: parent });
  return { segs, tips };
}

/** 파이프 모델 굵기: 마디 r = tipR × (그 마디 아래 끝 개수)^(1/exp), maxR 상한. segs[i].r · segs[i].leaves(끝 개수) 채움 */
export function pipeRadii(segs, { tipR, exp = 2, maxR = Infinity }) {
  const cnt = new Float32Array(segs.length);
  const hasChild = new Uint8Array(segs.length);
  for (const s of segs) if (s.parent >= 0) hasChild[s.parent] = 1;
  for (let i = segs.length - 1; i >= 0; i--) {
    if (!hasChild[i]) cnt[i] += 1;
    const pa = segs[i].parent;
    if (pa >= 0) cnt[pa] += cnt[i];
  }
  segs.forEach((s, i) => { s.leaves = cnt[i]; s.r = Math.min(maxR, tipR * cnt[i] ** (1 / exp)); });
  return segs;
}

/**
 * 성장 표시: 경로 거리 reveal까지의 마디만, 걸친 마디는 잘라서 → createBranches.set(out)에 그대로.
 * rScale(seg, i) → 굵기 배율 (선택, 예: 세대 사이 굵기 보간). 자라는 끝은 가늘게(tipTaper m 동안)
 */
export function revealSegments(segs, reveal, { out = [], rScale = null, tipTaper = 0 } = {}) {
  out.length = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.d0 >= reveal) continue;
    const k = Math.min(1, (reveal - s.d0) / (s.d1 - s.d0));
    const b = k >= 1 ? s.b : [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k, s.a[2] + (s.b[2] - s.a[2]) * k];
    let r = s.r ?? 0;
    if (rScale) r *= rScale(s, i);
    if (tipTaper > 0) r *= Math.min(1, 0.25 + 0.75 * (reveal - s.d0) / tipTaper);
    out.push({ a: s.a, b, r });
  }
  return out;
}

/**
 * 잎 자리 흩뿌리기: 가는 마디(끝 개수 ≤ maxLeaves, 깊이 ≥ minDepth) 위 아무 데에 잎 count장.
 * rand = () => 0..1 (예: mulberry32). returns [{ pos: Vector3, dir: Vector3, seg }] — dir = 가지 바깥 + 위 섞음
 */
export function leafSpots(THREE, segs, { count, rand, minDepth = 1, maxLeaves = 3, spread = 0.08, up = 0.35 }) {
  const pool = segs.filter((s) => s.depth >= minDepth && (s.leaves ?? 1) <= maxLeaves);
  const src = pool.length ? pool : segs;
  const out = [];
  if (!src.length) return out;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const s = src[Math.floor(rand() * src.length)];
    a.fromArray(s.a); b.fromArray(s.b);
    t.subVectors(b, a).normalize();
    const pos = a.clone().lerp(b, 0.25 + rand() * 0.75);
    pos.x += (rand() - 0.5) * spread; pos.y += (rand() - 0.5) * spread; pos.z += (rand() - 0.5) * spread;
    // 가지에 대략 수직인 아무 방향 + 위로 조금
    const r = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5);
    r.addScaledVector(t, -r.dot(t)).normalize();
    const dir = r.addScaledVector(t, 0.5).add(new THREE.Vector3(0, up, 0)).normalize();
    out.push({ pos, dir, seg: s });
  }
  return out;
}
