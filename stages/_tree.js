// 1학기 공용 나무 키트 (배치 3 계약) — 3·4·5·6월 "한 그루 이야기"가 같은 씨앗·나무껍질·잎을 쓴다.
// 배치 5: works/_tree.js → stages/_tree.js 이동 (C안 무대가 import, 옛 works/m03~m06·m12는 경로만 고침). 배치 6 소유 = wt-a(4·5·6월 — 3월은 1단계)
// SoT = design-works §2 배치 3 재기획, m03~m06.md §배치 3 재기획. 수치 = CONFIG.tree
// 소유 wt-a: 함수 추가만, 아래 시그니처는 바꾸지 않는다. 다른 wt(12월 wt-c — loadSeed)는 import만.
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
//
// 배치 6 wt-a 추가 (C안 4·5·6월 "한 그루" — design-works m04~m06.md §배치 6 구현, 위 계약은 그대로):
//   treeSkeleton(T)                     → { segs, T }  시드 T.seed 하나로 다 자란 골격 (원점 = 밑동, 배율 1)
//       segs[i] = { a, b, depth, born, dur, parent, kids }  born = 드러나기 시작하는 나이 (줄기 0..1 · 깊이 d 가지 d..d+1)
//   treeAt(skel, { age, scale, lean, leanAz, tipR, exp, maxR, flare, out })
//       → [{ a, b, r, depth, tips, i }]  나이 age만큼만 드러난 같은 골격 (걸친 마디는 잘림) × scale, 굵기 = 파이프 모델,
//         lean = 밑동에서 위로 갈수록 leanAz 방향으로 휨 (rad). 4·5·6월이 같은 skel에 나이만 다르게 → 같은 나무가 자람
//   tipSpots(segs, { rand, minDepth, along })  → [{ pos:[x,y,z], dir:[x,y,z], seg }]  잎 뭉치 자리 (가지 끝 + 바깥 마디 일부)
//   leafClumpGeometry(THREE, { leaves, cols, rows, fold, seed })
//       → BufferGeometry  잎 뭉치 하나 (반지름 ≈ 1): 접힌 잎 여러 장이 둥글게 — 종이 조각 대신 덩어리 잎(진단 금지 목록).
//         법선 = 면 법선 + 뭉치 바깥 방향 섞음(덩어리로 음영), 정점색 = 안쪽 어둡게. uv = 잎 j가 [cols × rows] 칸 j에 (벌레 마스크 아틀라스용)
//         geometry.userData.leaves = [{ c, along, across, normal, len, wid, fold }] (잎 로컬 → 뭉치 좌표, 벌레 자리 계산)
//   clumpLeafPoint(frame, u, v, lift)   → [x, y, z]  잎 한 장 위 (u, v) 자리 (뭉치 좌표)
//   clumpMaterial(THREE, cfg, opts)     → MeshStandardMaterial (정점색·인스턴스 색·양면, 뒷면도 바깥 법선 — 덩어리 음영)
//   patchClumpNormal(shader)            → clumpMaterial 법선 패치만 (다른 onBeforeCompile 안에서)
//   createBranches(…, { radial, open }) — 원통 둘레 분할·뚜껑 없음 덮어쓰기 (기본 = cfg.branch.radial · 뚜껑 있음)
//   createBranches(…).writeAt(i, seg) · .commit(n) — 범위만 다시 쓰기 (경계 구 계산 없음 — 자라는 나무는 frustumCulled = false)
//
// 피드백 1라운드 추가 (사용자 2026-12-10 "3월처럼 밭 이랑 새싹 자리에도 그 달 주인공" — 4·5·6월 밭의 작은 나무들, 위 계약은 그대로):
//   fieldSpots(land, { count, seed, rMin, rMax, minDist, maskMin, avoid, view })
//       → [{ x, y, z, k }]  그 달 땅 이랑 꼭대기 자리 (시드 고정). view = { from:[x,z], to:[x,z], half, pad, near } 대표 구도
//         카메라 → 주인공 사이 부채꼴과 카메라 둘레는 비움 · k = 0..1 무작위 (크기 등)
//   fieldMatrices(THREE, spots, { scale:[a,b], tilt:[a,b], sink, seed }) → Matrix4[]  밑동 = 자리, 방위 무작위, 기울기·배율 조금씩
//   mergeBranches(THREE, segs, { radial | radial(seg), minR, extend, grow(seg) → [born, dur, r0/r] })
//       → BufferGeometry  가지 마디(treeAt 결과)를 뚜껑 없는 원통 하나로 — 작은 나무 템플릿(InstancedMesh 하나로 수십 그루).
//         grow가 있으면 aSegA·aSegB(vec3) · aGrow(vec4: 고리 t, born, dur, r0/r) — 셰이더가 나이만큼 드러냄 (6월)
//   mergeClumps(THREE, clumpGeo, items) → BufferGeometry  잎 뭉치 여럿을 하나로 (정점색 = 뭉치 정점색 × item.color).
//         items = [{ pos, rot:[x,y,z], scale:[x,y,z], color, size, track? }] · track = { pts:[4 × [x,y,z]], born, dur }이 하나라도 있으면
//         aT0..aT3(vec3) · aLeafG(vec4: born, dur, size, 0) — 셰이더가 자라는 가지 끝을 따라 뭉치를 옮기고 키움 (6월)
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
export function createBranches(THREE, cfg, { capacity, material, radial = cfg.branch.radial, open = false }) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, radial, 1, open);   // (배치 6) radial·open(뚜껑 없음 — 삼각형 절반) 덮어쓰기
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.count = 0;
  const up = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  function write(i, seg) {
    a.fromArray(seg.a); b.fromArray(seg.b);
    d.subVectors(b, a);
    const len = d.length();
    const r = Math.max(cfg.branch.minR, seg.r);
    if (len > 1e-6) q.setFromUnitVectors(up, d.multiplyScalar(1 / len)); else q.identity();
    s.set(r, Math.max(len, 1e-6), r);
    m.compose(a, q, s);
    mesh.setMatrixAt(i, m);
  }
  const api = {
    mesh,
    get count() { return mesh.count; },
    set(segments) {
      const n = Math.min(segments.length, capacity);
      for (let i = 0; i < n; i++) write(i, segments[i]);
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
    /** (배치 6) 인스턴스 i 하나만 — 많이 쓴 뒤 commit(n) */
    writeAt(i, seg) { if (i < capacity) write(i, seg); },
    /** (배치 6) count = n, 업로드 (경계 구 계산 없음 → 자라는 나무는 mesh.frustumCulled = false) */
    commit(n = mesh.count) {
      mesh.count = Math.min(n, capacity);
      mesh.instanceMatrix.needsUpdate = true;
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

// ---------- 배치 6 wt-a 추가: 1학기 한 그루 (C안 4·5·6월 — 같은 시드 골격을 나이만큼 드러냄) ----------
const TAU = Math.PI * 2;
const GOLD = Math.PI * (3 - Math.sqrt(5));   // 황금각 — 가지·잎 방위가 겹치지 않게

/** 시드 고정 난수 [0, 1) (mulberry32 — src/algo/noise.js와 같은 식, 이 파일은 의존 없이) */
function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** d를 ang만큼 기울인 방향 (az = d 둘레 방위) */
function tiltDir(d, ang, az) {
  const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3(cross3(d, ref)), w = cross3(d, u);
  const c = Math.cos(ang), s = Math.sin(ang), ca = Math.cos(az), sa = Math.sin(az);
  return norm3([
    d[0] * c + (u[0] * ca + w[0] * sa) * s,
    d[1] * c + (u[1] * ca + w[1] * sa) * s,
    d[2] * c + (u[2] * ca + w[2] * sa) * s,
  ]);
}

/**
 * 다 자란 골격 (시드 결정적). T = { seed, trunkH, trunkSeg, trunkBend, primaries, trunkFrom, trunkSpread, leadTilt,
 *   firstLen, depth, fork:[min,max], childFrom, spread, lenK, segPer, bend, rise }
 * 가지마다 마디 segPer개, 자식은 가지 [from, 1) 사이에서 돋고 마지막 자식은 끝에서 이어짐(leadTilt).
 * born = 깊이 + 가지 안 순서 → 나이 age까지 드러내면 어린 나무 ⊂ 자란 나무 (부모 마디 index < 자식)
 */
export function treeSkeleton(T) {
  const rand = rng32(T.seed);
  const segs = [];
  function grow(p, dir, len, nSeg, depth, parent) {
    let d = dir.slice(), q = p.slice(), par = parent;
    const pts = [q], dirs = [d], ids = [];
    const bend = depth === 0 ? T.trunkBend : T.bend;
    for (let k = 0; k < nSeg; k++) {
      d = norm3([
        d[0] + (rand() - 0.5) * bend,
        d[1] + (rand() - 0.5) * bend + (depth === 0 ? 0 : T.rise),
        d[2] + (rand() - 0.5) * bend,
      ]);
      const L = len / nSeg;
      const nq = [q[0] + d[0] * L, q[1] + d[1] * L, q[2] + d[2] * L];
      segs.push({ a: q, b: nq, depth, born: depth + k / nSeg, dur: 1 / nSeg, parent: par, kids: 0 });
      if (par >= 0) segs[par].kids++;
      par = segs.length - 1;
      ids.push(par); pts.push(nq); dirs.push(d);
      q = nq;
    }
    if (depth >= T.depth) return;
    const trunk = depth === 0;
    const nb = trunk ? T.primaries : T.fork[0] + Math.floor(rand() * (T.fork[1] - T.fork[0] + 1));
    const from = trunk ? T.trunkFrom : T.childFrom;
    const az0 = rand() * TAU;
    for (let j = 0; j < nb; j++) {
      const last = j === nb - 1;
      const f = last ? 1 : from + (1 - from) * (j + 0.25 + 0.5 * rand()) / nb;
      const k = Math.min(nSeg, Math.max(1, Math.round(f * nSeg)));
      const ang = last ? T.leadTilt : (trunk ? T.trunkSpread : T.spread) * (0.75 + rand() * 0.5);
      const cd = tiltDir(dirs[k], ang, az0 + j * GOLD * 2 + (rand() - 0.5) * 0.6);
      const cl = (trunk ? T.firstLen : len * T.lenK) * (0.85 + rand() * 0.3);
      grow(pts[k], cd, cl, T.segPer, depth + 1, ids[k - 1]);
    }
  }
  grow([0, 0, 0], [0, 1, 0], T.trunkH, T.trunkSeg, 0, -1);
  return { segs, T };
}

/**
 * 나이 age만큼 드러난 골격 → 그릴 마디. opts = { age, scale = 1, lean = 0 (rad), leanAz = 0 (rad, +X = 0 · +Z = π/2),
 *   tipR, exp, maxR, flare = 0 (밑동 굵기 배율 +), flareH = 1 (m, 배율 1 기준), out }
 * returns [{ a, b, r, depth, tips, end, i }]  end = 드러난 끝 마디(잎 자리) · i = skel 마디 index
 */
export function treeAt(skel, opts) {
  const { age, scale = 1, lean = 0, leanAz = 0, tipR = 0.02, exp = 2.2, maxR = 1, flare = 0, flareH = 1 } = opts;
  const out = opts.out ?? [];
  out.length = 0;
  const segs = skel.segs, n = segs.length;
  const vis = new Float32Array(n), tips = new Float32Array(n), kid = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const s = segs[i];
    vis[i] = Math.min(1, Math.max(0, (age - s.born) / s.dur));
    if (vis[i] > 0 && s.parent >= 0) kid[s.parent] = 1;
  }
  for (let i = n - 1; i >= 0; i--) {
    if (vis[i] <= 0) continue;
    if (!kid[i]) tips[i] += 1;
    const p = segs[i].parent;
    if (p >= 0) tips[p] += tips[i];
  }
  // 휨: 높이 y에서 각 lean × (y / H)^1.4 만큼 leanAz 방향으로 (밑동 기준 회전)
  let H = 0;
  for (let i = 0; i < n; i++) if (vis[i] > 0) H = Math.max(H, segs[i].b[1]);
  const ax = [-Math.sin(leanAz), 0, Math.cos(leanAz)];          // 회전축 (수평, 기우는 방향에 수직)
  const bendP = (p) => {
    let v = p;
    if (lean) v = rotate(p, ax, -lean * Math.min(1, Math.max(0, p[1]) / Math.max(H, 1e-6)) ** 1.4);
    return [v[0] * scale, v[1] * scale, v[2] * scale];
  };
  for (let i = 0; i < n; i++) {
    const f = vis[i];
    if (f <= 0) continue;
    const s = segs[i];
    const b = f >= 1 ? s.b : [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f, s.a[2] + (s.b[2] - s.a[2]) * f];
    let r = Math.min(maxR, tipR * tips[i] ** (1 / exp));
    if (s.depth === 0 && flare > 0) r *= 1 + flare * Math.max(0, 1 - s.a[1] / flareH) ** 2;
    if (f < 1) r *= 0.4 + 0.6 * f;                                // 자라는 끝은 가늘게
    out.push({ a: bendP(s.a), b: bendP(b), r: r * scale, depth: s.depth, tips: tips[i], end: !kid[i], i });
  }
  return out;
}

/**
 * 잎 뭉치 자리: 드러난 끝 마디의 끝 + (along 확률로) 가는 마디(끝 수 ≤ 3, 깊이 ≥ minDepth) 가운데.
 * returns [{ pos:[x,y,z], dir:[x,y,z], seg }] — dir = 마디 방향 + 위 (정규화)
 */
export function tipSpots(segs, { rand = Math.random, minDepth = 1, along = 0 } = {}) {
  const out = [];
  for (const s of segs) {
    if (s.depth < minDepth) continue;
    const d = norm3([s.b[0] - s.a[0], s.b[1] - s.a[1] + 0.6, s.b[2] - s.a[2]]);
    if (s.end) out.push({ pos: s.b.slice(), dir: d, seg: s });
    else if (s.tips <= 3 && rand() < along) {
      const k = 0.4 + rand() * 0.5;
      out.push({ pos: [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k, s.a[2] + (s.b[2] - s.a[2]) * k], dir: d, seg: s });
    }
  }
  return out;
}

/** 잎 한 장 윤곽 (u 가로 0..1, v 길이 0..1): 밑동·왼쪽 둘·끝·오른쪽 둘·가운데 잎맥 둘 */
const LEAF_UV = [[0.5, 0], [0.12, 0.28], [0.05, 0.62], [0.5, 1], [0.88, 0.28], [0.95, 0.62], [0.5, 0.28], [0.5, 0.62]];
const LEAF_TRI = [0, 6, 1, 1, 6, 7, 1, 7, 2, 2, 7, 3, 0, 4, 6, 4, 5, 7, 4, 7, 6, 5, 3, 7];

/** 잎 뭉치 하나 (반지름 ≈ 1, 원점 = 가운데) — 머리 주석 참고 */
export function leafClumpGeometry(THREE, { leaves = 8, cols = 4, rows = 2, fold = 0.5, len = 0.95, wid = 0.55, shell = 0.55, seed = 11 } = {}) {
  const rand = rng32(seed);
  const pos = [], nrm = [], col = [], uv = [], idx = [], frames = [];
  for (let j = 0; j < leaves; j++) {
    // 피보나치 구 방향 (아래쪽은 조금 덜 — 뭉치 밑이 비지 않게 살짝만)
    const y = 1 - 2 * (j + 0.5) / leaves;
    const rr = Math.sqrt(Math.max(0, 1 - y * y));
    const ph = j * GOLD + (rand() - 0.5) * 0.5;
    const out = norm3([Math.cos(ph) * rr, y * 0.85 + 0.1, Math.sin(ph) * rr]);
    const ref = Math.abs(out[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t1 = norm3(cross3(out, ref)), t2 = cross3(out, t1);
    const roll = rand() * TAU;
    const along = norm3([t1[0] * Math.cos(roll) + t2[0] * Math.sin(roll), t1[1] * Math.cos(roll) + t2[1] * Math.sin(roll), t1[2] * Math.cos(roll) + t2[2] * Math.sin(roll)]);
    const across = norm3(cross3(out, along));
    const normal = norm3(cross3(along, across));               // ≈ out
    const c = [out[0] * shell, out[1] * shell, out[2] * shell];
    const L = len * (0.85 + rand() * 0.3), W = wid * (0.85 + rand() * 0.3);
    const fd = fold * (0.7 + rand() * 0.6);
    frames.push({ c, along, across, normal, len: L, wid: W, fold: fd });
    const base = pos.length / 3;
    const cu = j % cols, cv = Math.floor(j / cols) % rows;
    for (const [u, v] of LEAF_UV) {
      const e = Math.abs(u - 0.5) * W * fd;                    // 접힘: 가장자리가 바깥으로 들림
      const p = [
        c[0] + along[0] * (v - 0.5) * L + across[0] * (u - 0.5) * W + normal[0] * e,
        c[1] + along[1] * (v - 0.5) * L + across[1] * (u - 0.5) * W + normal[1] * e,
        c[2] + along[2] * (v - 0.5) * L + across[2] * (u - 0.5) * W + normal[2] * e,
      ];
      pos.push(...p);
      const rad = norm3(p);                                    // 덩어리 음영: 면 법선 35 % + 뭉치 바깥 65 %
      nrm.push(...norm3([normal[0] * 0.35 + rad[0] * 0.65, normal[1] * 0.35 + rad[1] * 0.65, normal[2] * 0.35 + rad[2] * 0.65]));
      const r = Math.hypot(p[0], p[1], p[2]);
      const ao = 0.5 + 0.5 * Math.min(1, Math.max(0, (r - 0.2) / 0.8)) + 0.08 * p[1];
      col.push(ao, ao, ao);
      uv.push((cu + u) / cols, (cv + v) / rows);
    }
    for (const k of LEAF_TRI) idx.push(base + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.userData.leaves = frames;
  g.userData.grid = [cols, rows];
  return g;
}

/** 잎 한 장 위 (u, v) → 뭉치 좌표 [x, y, z] (벌레 자리) */
export function clumpLeafPoint(frame, u, v, lift = 0.01) {
  const { c, along, across, normal, len, wid, fold } = frame;
  const e = Math.abs(u - 0.5) * wid * fold + lift;
  return [
    c[0] + along[0] * (v - 0.5) * len + across[0] * (u - 0.5) * wid + normal[0] * e,
    c[1] + along[1] * (v - 0.5) * len + across[1] * (u - 0.5) * wid + normal[1] * e,
    c[2] + along[2] * (v - 0.5) * len + across[2] * (u - 0.5) * wid + normal[2] * e,
  ];
}

/** 잎 뭉치 재질: 정점색(안쪽 어둡게) × 인스턴스 색, 양면이지만 뒷면도 바깥 법선 (덩어리로 음영). opts = MeshStandardMaterial 덮어쓰기 */
export function clumpMaterial(THREE, cfg, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    name: 'tree_clump', color: '#FFFFFF', vertexColors: true, roughness: cfg.leaf.roughness, side: THREE.DoubleSide, ...opts,
  });
  m.onBeforeCompile = (sh) => { patchClumpNormal(sh); };
  m.customProgramCacheKey = () => 'tree_clump';
  return m;
}
/** clumpMaterial의 법선 패치만 (다른 onBeforeCompile 안에서 부를 때) */
export function patchClumpNormal(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\n  normal = normalize( vNormal ); nonPerturbedNormal = normal;');
}

// ---------- 피드백 1라운드 (사용자 2026-12-10): 밭 이랑 자리의 작은 나무들 — 4·5·6월 ----------
// 한 그루 골격을 줄인 템플릿 하나(가지 geometry + 잎 뭉치 geometry)를 InstancedMesh로 수십 그루. 자리 = 그 달 땅 이랑 꼭대기.

/** 머리 주석 참고. land = createLand 결과 (state.furrow · fieldMask · heightAt · fieldR) */
export function fieldSpots(land, opts) {
  const { count, seed = 1, rMin = 0, rMax = land.fieldR, minDist = 2, maskMin = 0.7, avoid = [], view = null } = opts;
  const F = land.state.furrow;
  const fc = Math.cos(F.angle), fs = Math.sin(F.angle);
  const rand = rng32(seed);
  const out = [];
  let vx = 0, vz = 0, vd = 1;
  if (view) {
    vx = view.to[0] - view.from[0]; vz = view.to[1] - view.from[1];
    vd = Math.hypot(vx, vz) || 1; vx /= vd; vz /= vd;
  }
  const cosHalf = view ? Math.cos(view.half) : 1;
  for (let t = 0; out.length < count && t < count * 120; t++) {
    const rr = Math.sqrt(rMin * rMin + rand() * (rMax * rMax - rMin * rMin));
    const a = rand() * TAU;
    let x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const u = x * fc + z * fs, w = -x * fs + z * fc;          // 이랑 꼭대기로 (_land.js rows·sprouts와 같은 식)
    const u2 = Math.round(u / F.spacing) * F.spacing;
    x = u2 * fc - w * fs; z = u2 * fs + w * fc;
    const r = Math.hypot(x, z);
    if (r < rMin || r > rMax || land.fieldMask(x, z) < maskMin) continue;
    if (avoid.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) continue;
    if (view) {
      const px = x - view.from[0], pz = z - view.from[1], pl = Math.hypot(px, pz) || 1;
      const along = px * vx + pz * vz;
      if (pl < (view.near ?? 0)) continue;
      if (along > 0 && along < vd + (view.pad ?? 0) && along / pl > cosHalf) continue;
    }
    if (out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < minDist * minDist)) continue;
    out.push({ x, y: land.heightAt(x, z), z, k: rand() });
  }
  return out;
}

/** 작은 나무 인스턴스 행렬 (spots 순서): 밑동 = 자리 − sink (m), 방위 무작위, 무작위 수평축으로 tilt (rad), 배율 = scale 보간 */
export function fieldMatrices(THREE, spots, { scale = [1, 1], tilt = [0, 0], sink = 0, seed = 7 } = {}) {
  const rand = rng32(seed);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qt = new THREE.Quaternion();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return spots.map((sp) => {
    const sc = scale[0] + (scale[1] - scale[0]) * (0.6 * sp.k + 0.4 * rand());
    const ta = rand() * TAU;
    q.setFromAxisAngle(up, rand() * TAU);
    qt.setFromAxisAngle(ax.set(Math.cos(ta), 0, Math.sin(ta)), tilt[0] + rand() * (tilt[1] - tilt[0]));
    q.premultiply(qt);
    return m.compose(p.set(sp.x, sp.y - sink, sp.z), q, s.setScalar(sc)).clone();
  });
}

/** 머리 주석 참고. 원통 = 마디 a → b, 반지름 max(minR, seg.r), 양 끝을 반지름 × extend만큼 늘림 (꺾인 곳 틈) */
export function mergeBranches(THREE, segs, { radial = 5, minR = 0, extend = 0, grow = null } = {}) {
  const radOf = typeof radial === 'function' ? radial : () => radial;    // 마디마다 둘레 분할 (가는 가지는 적게)
  const rads = segs.map((s) => radOf(s));
  const nv = rads.reduce((k, R) => k + R * 2, 0);
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3);
  const sa = grow ? new Float32Array(nv * 3) : null, sb = grow ? new Float32Array(nv * 3) : null, ga = grow ? new Float32Array(nv * 4) : null;
  const idx = new Uint32Array(nv * 3);
  let v = 0, ii = 0;
  for (const [si, s] of segs.entries()) {
    const radial = rads[si];
    let d = [s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    d = len > 1e-6 ? [d[0] / len, d[1] / len, d[2] / len] : [0, 1, 0];
    const r = Math.max(minR, s.r), e = r * extend;
    const A = [s.a[0] - d[0] * e, s.a[1] - d[1] * e, s.a[2] - d[2] * e];
    const B = [s.b[0] + d[0] * e, s.b[1] + d[1] * e, s.b[2] + d[2] * e];
    const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm3(cross3(d, ref)), w = cross3(d, u);
    const g = grow ? grow(s) : null;
    const v0 = v;
    for (let ring = 0; ring < 2; ring++) {
      const P = ring ? B : A;
      for (let j = 0; j < radial; j++) {
        const th = (j / radial) * TAU, c = Math.cos(th), sn = Math.sin(th);
        const nx = u[0] * c + w[0] * sn, ny = u[1] * c + w[1] * sn, nz = u[2] * c + w[2] * sn;
        pos[v * 3] = P[0] + nx * r; pos[v * 3 + 1] = P[1] + ny * r; pos[v * 3 + 2] = P[2] + nz * r;
        nrm[v * 3] = nx; nrm[v * 3 + 1] = ny; nrm[v * 3 + 2] = nz;
        if (g) {
          sa.set(A, v * 3); sb.set(B, v * 3);
          ga[v * 4] = ring; ga[v * 4 + 1] = g[0]; ga[v * 4 + 2] = g[1]; ga[v * 4 + 3] = g[2];
        }
        v++;
      }
    }
    for (let j = 0; j < radial; j++) {                          // 바깥에서 볼 때 반시계 (w × d = u)
      const j1 = (j + 1) % radial;
      const a0 = v0 + j, a1 = v0 + j1, b0 = v0 + radial + j, b1 = v0 + radial + j1;
      idx[ii++] = a0; idx[ii++] = a1; idx[ii++] = b1;
      idx[ii++] = a0; idx[ii++] = b1; idx[ii++] = b0;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (grow) {
    geo.setAttribute('aSegA', new THREE.BufferAttribute(sa, 3));
    geo.setAttribute('aSegB', new THREE.BufferAttribute(sb, 3));
    geo.setAttribute('aGrow', new THREE.BufferAttribute(ga, 4));
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

/** 머리 주석 참고. clumpGeo = leafClumpGeometry 결과 (position · normal · color · uv · index) */
export function mergeClumps(THREE, clumpGeo, items) {
  const P = clumpGeo.attributes.position.array, N = clumpGeo.attributes.normal.array;
  const CC = clumpGeo.attributes.color.array, UV = clumpGeo.attributes.uv.array, I = clumpGeo.index.array;
  const nv = P.length / 3, ni = I.length, n = items.length;
  const pos = new Float32Array(n * nv * 3), nrm = new Float32Array(n * nv * 3), col = new Float32Array(n * nv * 3);
  const uv = new Float32Array(n * nv * 2), idx = new Uint32Array(n * ni);
  const track = items.some((it) => it.track);
  const T = track ? [0, 1, 2, 3].map(() => new Float32Array(n * nv * 3)) : null;
  const G = track ? new Float32Array(n * nv * 4) : null;
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3();
  items.forEach((it, k) => {
    m.compose(p.fromArray(it.pos), q.setFromEuler(e.set(it.rot[0], it.rot[1], it.rot[2])), s.fromArray(it.scale));
    nm.getNormalMatrix(m);
    const o = k * nv, c = it.color;
    for (let i = 0; i < nv; i++) {
      const j = o + i;
      v.fromArray(P, i * 3).applyMatrix4(m).toArray(pos, j * 3);
      v.fromArray(N, i * 3).applyMatrix3(nm).normalize().toArray(nrm, j * 3);
      col[j * 3] = CC[i * 3] * c.r; col[j * 3 + 1] = CC[i * 3 + 1] * c.g; col[j * 3 + 2] = CC[i * 3 + 2] * c.b;
      uv[j * 2] = UV[i * 2]; uv[j * 2 + 1] = UV[i * 2 + 1];
      if (track) {
        const tr = it.track;
        for (let t = 0; t < 4; t++) T[t].set(tr ? tr.pts[t] : it.pos, j * 3);
        G[j * 4] = tr ? tr.born : -100; G[j * 4 + 1] = tr ? tr.dur : 1; G[j * 4 + 2] = it.size ?? 1; G[j * 4 + 3] = 0;
      }
    }
    for (let i = 0; i < ni; i++) idx[k * ni + i] = I[i] + o;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (track) {
    T.forEach((a, t) => geo.setAttribute(`aT${t}`, new THREE.BufferAttribute(a, 3)));
    geo.setAttribute('aLeafG', new THREE.BufferAttribute(G, 4));
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}
