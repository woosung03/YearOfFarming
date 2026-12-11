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
//   fieldMatrices(THREE, spots, { scale:[a,b], tilt:[a,b], sink, seed, parts }) → Matrix4[]  밑동 = 자리, 방위 무작위, 기울기·배율 조금씩
//         (3라운드) parts = [] → 그루마다 { p, yaw, tilt, s } (기울기만 따로 움직일 때)
//   mergeBranches(THREE, segs, { radial | radial(seg), minR, extend, grow(seg) → [born, dur, r0/r] })
//       → BufferGeometry  가지 마디(treeAt 결과)를 뚜껑 없는 원통 하나로 — 작은 나무 템플릿(InstancedMesh 하나로 수십 그루).
//         grow가 있으면 aSegA·aSegB(vec3) · aGrow(vec4: 고리 t, born, dur, r0/r) — 셰이더가 나이만큼 드러냄 (6월)
//   mergeClumps(THREE, clumpGeo, items) → BufferGeometry  잎 뭉치 여럿을 하나로 (정점색 = 뭉치 정점색 × item.color).
//         items = [{ pos, rot:[x,y,z], scale:[x,y,z], color, size, track? }] · track = { pts:[4 × [x,y,z]], born, dur }이 하나라도 있으면
//         aT0..aT3(vec3) · aLeafG(vec4: born, dur, size, 0) — 셰이더가 자라는 가지 끝을 따라 뭉치를 옮기고 키움 (6월)
//
// 피드백 2라운드 추가 (사용자 2026-12-10 "이전 달 상태 → 이 달 상태로 변해야" — 착지 = 앞 달 끝 → intro.k로 이 달, 위 계약은 그대로):
//   treeBend(skel, { age, scale, lean, leanAz })  → treeAt이 쓰는 휨 함수 (밑동 → 위로 갈수록 leanAz 쪽, 셰이더 밖 CPU 계산용)
//   밭 작은 나무 자람 셰이더 (1라운드 6월 FIELD_* → 여기로, 4·5·6월 공용):
//   fieldGrowUniforms(THREE, { age0, age1, scale0, scale1, tint, tintLum }) → U  uFGrow 0..1 (그루마다 aLag 늦음) → 나이 age0 → age1 ·
//         템플릿 배율 scale0 → scale1 · uFDroop · uFTint/uFTintK(잎 색 = tint × 밝기 / tintLum 쪽으로 섞기)
//         · (3라운드) uFTintSpread 그루마다 차례 — CPU 거울 fieldTintOrder(aLag)
//   patchFieldGrow(sh, U, kind, depth)  kind = 'bark' | 'clump' — 다른 onBeforeCompile 안에서 마지막에 부름(begin_vertex 바로 뒤 = 먼저 돎)
//   fieldGrowMaterial(mat, U, kind, key) → mat (onBeforeCompile + 캐시 키 `${key}_${kind}`) · fieldGrowDepth(THREE, U, kind, key) → 그림자 재질
//   fieldGrowBranches(THREE, skel, tOpt, { age0, age1, radial, minR, extend }) → { geo, segs }  나이 age1 모습 템플릿 + aGrow
//         (age1에서 걸친 마디는 dur × 드러난 비율 → uFGrow 1 = 정지 모습과 같음)
//   clumpTrack(skel, sg, t, off, age1) · clumpTrackChain(skel, bySkel, sg, t, off, age1, t0) → mergeClumps item.track
//         (Chain = 나이 t0부터 밑동 → 그 자리까지 조상 마디 사슬 앞머리를 따라 — 어린 가지 끝에 모였다 갈라짐)
//   segParam(sg, p) → 0..1 마디 위 자리 · fieldLag(THREE, n, [a, b], seed) → { arr, attr() } 그루마다 aLag
//   bakeSprout(THREE, root) → BufferGeometry  m03_sprout 끝 모양(Shape Key stage2)을 구움 (4월 착지 = 3월 새싹 대역)
//   덩굴 (5월 주인공·밭 덩굴 → 여기로, 5·6월 공용):
//   buildPath(chain, step) · pathPoint(path, s, th, off, out, dir) — 가지 사슬을 따라 감아 오르는 길 · VINE_LEAF_POS/IDX 하트 잎
//   vineGeometry(THREE, segs, skel, FV, V, TC, groundY, rand, { s0, heightAt, lag, groundShare, bury }) → BufferGeometry  미리 만든 나선 덩굴
//         (정점색 + aVine(vec4: 뿌리 0 → 끝 1, 줄기마다 늦음, 땅 높이, 잎 1) + aVineC(vec4: 튜브 고리 가운데·반지름 / 잎 밑점))
//   vineMaterial(THREE, { grow, key, dead }) → mat  userData.U = { uVineK 드러남/걷힘, uVineRev 0 뿌리부터 드러남 · 1 끝부터 걷힘,
//         uVineWither 시든 색 섞기, uVineDead, (3라운드) uVineTip 자라는 끝 가늘게, uVineFall 끝부터 땅으로, uVineSink 묻힘, uVineSpread }
//         — InstancedMesh(aLag 필요). grow = fieldGrowUniforms → 나무와 같이 커짐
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

/**
 * (배치 7 a5) 둥근 끝 원통 — 덩굴 마디 이음매 없애기. 옆면(높이 1, 바닥 = 원점, +Y) + 바닥 납작 뚜껑 + 위 반구.
 * 반구 정점은 y = 1에 두고 aCap = 위로 솟는 높이(반지름 배) → roundCapMaterial이 셰이더에서 인스턴스 반지름/길이로 펴서
 * 길게 늘인 마디에서도 둥근 반구. 다음 마디(반지름 ≤ 이 마디 — 끝으로 갈수록 가늘어짐)의 납작 바닥은 이 반구 안에 숨음.
 * rings = 적도와 극 사이 고리 수 (1 = 45°)
 */
export function roundCapGeometry(THREE, radial = 8, rings = 1) {
  const pos = [], nor = [], cap = [], idx = [];
  const ring = (y, rr, ny, a) => {
    const base = pos.length / 3;
    for (let j = 0; j < radial; j++) {
      const th = (j / radial) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      pos.push(c * rr, y, s * rr); nor.push(c * Math.sqrt(Math.max(0, 1 - ny * ny)), ny, s * Math.sqrt(Math.max(0, 1 - ny * ny))); cap.push(a);
    }
    return base;
  };
  const band = (b0, b1) => {
    for (let j = 0; j < radial; j++) {
      const j1 = (j + 1) % radial;
      idx.push(b0 + j, b1 + j, b0 + j1, b0 + j1, b1 + j, b1 + j1);
    }
  };
  const fan = (b, c, flip) => {
    for (let j = 0; j < radial; j++) { const j1 = (j + 1) % radial; if (flip) idx.push(c, b + j, b + j1); else idx.push(c, b + j1, b + j); }
  };
  // 옆면
  const r0 = ring(0, 1, 0, 0), r1 = ring(1, 1, 0, 0);
  band(r0, r1);
  // 바닥 납작 뚜껑 (아래 = −Y)
  const d0 = ring(0, 1, -1, 0);
  pos.push(0, 0, 0); nor.push(0, -1, 0); cap.push(0);
  fan(d0, pos.length / 3 - 1, true);
  // 위 반구
  let prev = r1;
  for (let k = 1; k <= rings; k++) {
    const ph = (k / (rings + 1)) * Math.PI / 2;
    const cur = ring(1, Math.cos(ph), Math.sin(ph), Math.sin(ph));
    band(prev, cur);
    prev = cur;
  }
  pos.push(0, 1, 0); nor.push(0, 1, 0); cap.push(1);
  fan(prev, pos.length / 3 - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aCap', new THREE.Float32BufferAttribute(cap, 1));
  g.setIndex(idx);
  return g;
}
/** roundCapGeometry용 재질 패치 (onBeforeCompile — 인스턴스 행렬의 반지름/길이 비로 반구를 펴고 법선을 고침). 그림자 깊이는 원통 그대로 */
export function roundCapMaterial(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.vertexShader = 'attribute float aCap;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          float yofCapK = length( instanceMatrix[ 0 ].xyz ) / max( length( instanceMatrix[ 1 ].xyz ), 1e-6 );
        #else
          float yofCapK = 0.0;
        #endif
        objectNormal.y /= max( yofCapK, 1e-3 );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += aCap * yofCapK;`);
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `${key ? key() : ''}|yofRoundCap`;
  return mat;
}

/** 가지 선분 → 원통 InstancedMesh. 원통 = 높이 1, 바닥이 원점, +Y 방향. geometry = 그 모양으로 바꿔 씀 (배치 7 — roundCapGeometry) */
export function createBranches(THREE, cfg, { capacity, material, radial = cfg.branch.radial, open = false, geometry = null }) {
  const geo = geometry || new THREE.CylinderGeometry(1, 1, 1, radial, 1, open);   // (배치 6) radial·open(뚜껑 없음 — 삼각형 절반) 덮어쓰기
  if (!geometry) geo.translate(0, 0.5, 0);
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
      const hj = Math.sin((i + 1) * 12.9898) * 43758.5453;   // (배치 7 MAY) 잎 i마다 같은 흔들림 — 다시 써도 색이 깜빡이지 않게
      const j = (hj - Math.floor(hj) - 0.5) * cfg.leaf.jitter;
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
  const bendP = treeBend(skel, { age, scale, lean, leanAz });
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
 * (피드백 2라운드) treeAt과 같은 휨·배율: 골격 좌표 p → 그린 좌표 (밑동 원점). 높이 y에서 lean × (y / H)^1.4 만큼 leanAz 방향으로
 * (밑동 기준 회전, H = 나이 age까지 드러난 마디 끝 높이 최대). 잎 뭉치를 자라는 가지에 붙여 옮길 때
 */
export function treeBend(skel, { age, scale = 1, lean = 0, leanAz = 0 }) {
  let H = 0;
  for (const s of skel.segs) if (age > s.born) H = Math.max(H, s.b[1]);
  const ax = [-Math.sin(leanAz), 0, Math.cos(leanAz)];          // 회전축 (수평, 기우는 방향에 수직)
  return (p) => {
    let v = p;
    if (lean) v = rotate(p, ax, -lean * Math.min(1, Math.max(0, p[1]) / Math.max(H, 1e-6)) ** 1.4);
    return [v[0] * scale, v[1] * scale, v[2] * scale];
  };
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
export function fieldMatrices(THREE, spots, { scale = [1, 1], tilt = [0, 0], sink = 0, seed = 7, parts = null } = {}) {
  const rand = rng32(seed);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qt = new THREE.Quaternion();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return spots.map((sp) => {
    const sc = scale[0] + (scale[1] - scale[0]) * (0.6 * sp.k + 0.4 * rand());
    const ta = rand() * TAU;
    q.setFromAxisAngle(up, rand() * TAU);
    qt.setFromAxisAngle(ax.set(Math.cos(ta), 0, Math.sin(ta)), tilt[0] + rand() * (tilt[1] - tilt[0]));
    // (피드백 3라운드) parts = [] → 그루마다 { p, yaw, tilt, s } (기울기를 따로 움직일 때 — 4월 곧게 자람 → 기움)
    if (parts) parts.push({ p: new THREE.Vector3(sp.x, sp.y - sink, sp.z), yaw: q.clone(), tilt: qt.clone(), s: sc });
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

// ---------- 피드백 2라운드 (사용자 2026-12-10 ★): 이전 달 → 이 달 — 밭 작은 나무가 셰이더로 자람 (4·5·6월 공용) ----------
// 1라운드 6월 것(m06.js FIELD_*)을 옮겨 4·5월도 씀. CPU = uniform 몇 개 (인스턴스 수십 그루 × 마디 수백 개를 다시 쓰지 않음).
//   U = fieldGrowUniforms(o): uFGrow 0 → 1 (그루마다 aLag만큼 늦게) 동안 나이 uFAge0 → uFAge1 · 배율 uFScale0 → uFScale1 (템플릿 기준)
//       uFDroop = 잎 처짐 (6월 밤) · uFTint·uFTintK·uFTintLum = 잎 색을 uFTint 쪽으로 (밝기 비율은 남김, 0 = 그대로)
const FIELD_PARS = /* glsl */`
  attribute float aLag;
  uniform float uFGrow, uFAge0, uFAge1, uFScale0, uFScale1, uFDroop;
  float fieldG() { return clamp((uFGrow - aLag) / max(1.0 - aLag, 1e-3), 0.0, 1.0); }`;
const FIELD_BARK = /* glsl */`
  { float g = fieldG(); float age = mix(uFAge0, uFAge1, g);
    float f = clamp((age - aGrow.y) / aGrow.z, 0.0, 1.0);
    vec3 axisP = mix(aSegA, aSegB, aGrow.x);
    float rk = f > 0.0 ? mix(aGrow.w, 1.0, g) * (0.4 + 0.6 * f) : 0.0;     // 자라는 끝은 가늘게, 어릴 땐 굵기도 어리게
    transformed = aSegA + (aSegB - aSegA) * (aGrow.x * f) + (transformed - axisP) * rk;
    transformed *= mix(uFScale0, uFScale1, g); }`;
const FIELD_CLUMP = /* glsl */`
  { float g = fieldG(); float age = mix(uFAge0, uFAge1, g);
    float s = clamp((age - aLeafG.x) / aLeafG.y, 0.0, 1.0) * 3.0;           // 자라는 가지 끝을 따라 (점 4개 = 구간 3개)
    vec3 tip = s < 1.0 ? mix(aT0, aT1, s) : (s < 2.0 ? mix(aT1, aT2, s - 1.0) : mix(aT2, aT3, s - 2.0));
    float gs = age > aLeafG.x ? 0.3 + 0.7 * s / 3.0 : 0.0;
    vec3 loc = (transformed - aT3) * gs;
    loc.y *= 1.0 - 0.3 * uFDroop;                                            // 밤: 처짐 (6월 주인공 뭉치와 같은 방향)
    transformed = tip + loc - vec3(0.0, uFDroop * 0.35 * aLeafG.z * gs, 0.0);
    transformed *= mix(uFScale0, uFScale1, g); }`;

/** 머리 주석 참고. 같은 객체를 가지·잎·그림자 재질이 같이 씀 (값만 바꿈) */
export function fieldGrowUniforms(THREE, { age0, age1, scale0 = 1, scale1 = 1, tint = null, tintLum = 0.35 }) {
  return {
    uFGrow: { value: 0 }, uFAge0: { value: age0 }, uFAge1: { value: age1 }, uFScale0: { value: scale0 }, uFScale1: { value: scale1 },
    uFDroop: { value: 0 }, uFTint: { value: new THREE.Color(tint ?? '#FFFFFF') }, uFTintK: { value: 0 }, uFTintLum: { value: tintLum },
    uFTintSpread: { value: 0 },   // (피드백 3라운드) 잎 색 바꿈을 그루마다 늦게 (0 = 다 같이) — 그루 순서 = aLag 해시
  };
}

/**
 * 셰이더 패치만 (다른 onBeforeCompile 안에서). kind = 'bark'(mergeBranches grow) | 'clump'(mergeClumps track).
 * 다른 패치의 begin_vertex·color_fragment 덧붙임 **뒤에** 부르면 그보다 먼저 들어감 (자란 자리·바뀐 색을 그 패치가 씀).
 * depth = 그림자 깊이 재질 (색 패치 없음)
 */
export function patchFieldGrow(sh, U, kind, depth = false) {
  Object.assign(sh.uniforms, U);
  const attrs = kind === 'bark' ? 'attribute vec3 aSegA, aSegB; attribute vec4 aGrow;' : 'attribute vec3 aT0, aT1, aT2, aT3; attribute vec4 aLeafG;';
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${FIELD_PARS}\n${attrs}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${kind === 'bark' ? FIELD_BARK : FIELD_CLUMP}`);
  if (kind === 'clump' && !depth) {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFLag;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFLag = fract(aLag * 13.7 + 0.31);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFTint; uniform float uFTintK, uFTintLum, uFTintSpread; varying float vFLag;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float tk = clamp(uFTintK * (1.0 + uFTintSpread) - vFLag * uFTintSpread, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, uFTint * dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) / uFTintLum, tk); }`);
  }
}

/** 재질 하나를 자라는 밭 나무용으로 (잎 뭉치면 법선 패치도). key = 프로그램 캐시 이름 앞부분 (달마다) */
export function fieldGrowMaterial(mat, U, kind, key) {
  mat.onBeforeCompile = (sh) => {
    if (kind === 'clump') patchClumpNormal(sh);
    patchFieldGrow(sh, U, kind);
  };
  mat.customProgramCacheKey = () => `${key}_${kind}`;
  return mat;
}

/** 그림자 깊이 재질 (자란 만큼만 그림자) — mesh.customDepthMaterial. 장면 추적기가 못 보므로 만든 쪽이 dispose */
export function fieldGrowDepth(THREE, U, kind, key) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => patchFieldGrow(sh, U, kind, true);
  m.customProgramCacheKey = () => `${key}_${kind}_depth`;
  return m;
}

/**
 * 자라는 밭 나무 가지 템플릿: treeAt(age1) 마디를 mergeBranches(grow)로 — 나이 age1에서 걸친 마디는 dur을 드러난 비율만큼 줄여
 * uFGrow = 1일 때 1라운드 정지 모습과 같음. r0 = 나이 age0 굵기 비율. returns { geo, segs (treeAt age1 결과) }
 */
export function fieldGrowBranches(THREE, skel, tOpt, { age0, age1, radial = 5, minR = 0, extend = 0 }) {
  const segs = treeAt(skel, { ...tOpt, age: age1 });
  const r0 = new Map(treeAt(skel, { ...tOpt, age: age0 }).map((sg) => [sg.i, sg.r]));
  const rr = (r) => Math.max(minR, r);
  const geo = mergeBranches(THREE, segs, {
    radial, minR, extend,
    grow: (sg) => {
      const S = skel.segs[sg.i];
      const vis = Math.min(1, Math.max(1e-3, (age1 - S.born) / S.dur));
      return [S.born, S.dur * vis, Math.min(1, rr(r0.get(sg.i) ?? 0) / rr(sg.r))];
    },
  });
  return { geo, segs };
}

/**
 * 잎 뭉치 하나를 자라는 가지에 붙이는 track (mergeClumps item.track): 마디 sg(treeAt age1 결과)의 비율 t 자리 + off로
 * 마디가 그 자리까지 자라는 동안 밑에서 따라 올라감. age1 = 템플릿 나이 (fieldGrowBranches와 같게)
 */
export function clumpTrack(skel, sg, t, off, age1) {
  const S = skel.segs[sg.i];
  const vis = Math.min(1, Math.max(1e-3, (age1 - S.born) / S.dur));
  const at = (k) => [
    sg.a[0] + (sg.b[0] - sg.a[0]) * t * k + off[0],
    sg.a[1] + (sg.b[1] - sg.a[1]) * t * k + off[1],
    sg.a[2] + (sg.b[2] - sg.a[2]) * t * k + off[2],
  ];
  return { pts: [at(0), at(1 / 3), at(2 / 3), at(1)], born: S.born, dur: Math.max(1e-3, S.dur * vis * t) };
}

/**
 * 위와 같지만 밑동부터: 시각 t0에 줄기 끝에서 돋아, 자라는 가지 끝(성장 앞머리)을 따라 밑동 → 마디 sg의 비율 t 자리까지 옮겨 감
 * (어린 나무 때도 잎이 달림 — 어린 나무 끝에 모인 뭉치가 가지가 뻗으며 갈라짐). bySkel = Map(skel index → treeAt age1 결과 마디).
 * track 점 4개 = 시각 t0 … (자리에 닿는 시각)을 3등분한 시각의 앞머리 자리
 */
export function clumpTrackChain(skel, bySkel, sg, t, off, age1, t0) {
  const chain = [];
  for (let i = sg.i; i >= 0; i = skel.segs[i].parent) chain.unshift(bySkel.get(i));
  const S = skel.segs[sg.i];
  const vis = (i) => Math.min(1, Math.max(1e-3, (age1 - skel.segs[i].born) / skel.segs[i].dur));
  const tA = S.born + S.dur * vis(sg.i) * t;
  if (tA <= t0 + 1e-3 || chain.some((c) => !c)) return clumpTrack(skel, sg, t, off, age1);
  const front = (T) => {
    for (let k = chain.length - 1; k >= 0; k--) {
      const c = chain[k], s = skel.segs[c.i];
      if (T <= s.born && k > 0) continue;
      const f = Math.min(k === chain.length - 1 ? t : 1, Math.max(0, (T - s.born) / (s.dur * vis(c.i))));
      return [0, 1, 2].map((j) => c.a[j] + (c.b[j] - c.a[j]) * f + off[j]);
    }
    return null;
  };
  const d = (tA - t0) / 3;
  return { pts: [front(t0), front(t0 + d), front(t0 + 2 * d), front(tA)], born: t0, dur: tA - t0 };
}

/** 점 p가 마디 sg(a → b) 위 어디쯤인지 (0..1, 투영) */
export function segParam(sg, p) {
  const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], dz = sg.b[2] - sg.a[2];
  const l2 = dx * dx + dy * dy + dz * dz;
  if (l2 < 1e-12) return 1;
  return Math.min(1, Math.max(0, ((p[0] - sg.a[0]) * dx + (p[1] - sg.a[1]) * dy + (p[2] - sg.a[2]) * dz) / l2));
}

/** 그루마다 늦게 자라는 정도 (InstancedBufferAttribute aLag, 0..1) — 값 배열도 돌려줌 (CPU 쪽 새싹 등) */
/** (피드백 3라운드) 셰이더 잎 색 바꿈 그루 순서와 같은 값 (patchFieldGrow vFLag) — CPU 쪽에서 그 그루가 언제 바뀌는지 알 때 */
export const fieldTintOrder = (lag) => { const v = lag * 13.7 + 0.31; return v - Math.floor(v); };

export function fieldLag(THREE, n, [a, b], seed) {
  const rand = rng32(seed);
  const arr = new Float32Array(n);
  for (let i = 0; i < n; i++) arr[i] = a + rand() * (b - a);
  return { arr, attr: () => new THREE.InstancedBufferAttribute(arr.slice(), 1) };
}

/**
 * 3월 새싹(m03_sprout) 끝 모습(stage2 = 떡잎 둘 + 본잎 눈)을 구운 geometry — Shape Key 없이 (4월 착지 대역).
 * root = loadSeed 결과. 밑동 = 원점 (가로 가운데, 바닥 y 0). 없으면 null
 */
export function bakeSprout(THREE, root) {
  const sprout = root.getObjectByName('m03_sprout');
  if (!sprout?.isMesh) return null;
  root.updateMatrixWorld(true);
  const src = sprout.geometry;
  const g = new THREE.BufferGeometry();
  const rel = src.morphTargetsRelative;
  for (const name of ['position', 'normal']) {
    const base = src.attributes[name];
    if (!base) continue;
    const out = new Float32Array(base.count * 3);
    const m = src.morphAttributes[name]?.[1];                // stage2
    for (let i = 0; i < base.count; i++) {
      for (let c = 0; c < 3; c++) {
        const b = base.getComponent(i, c);
        out[i * 3 + c] = m ? (rel ? b + m.getComponent(i, c) : m.getComponent(i, c)) : b;
      }
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv.clone());
  if (src.index) g.setIndex(src.index.clone());
  g.applyMatrix4(sprout.matrixWorld);
  if (g.attributes.normal) g.normalizeNormals(); else g.computeVertexNormals();
  g.computeBoundingBox();
  const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// ---------- 피드백 2라운드 (사용자 2026-12-10 ★): 감긴 덩굴 — 5월 m05.js에서 옮김 (5월 주인공 DG 감기 · 밭 덩굴 · 6월 걷히는 덩굴 대역) ----------
//   buildPath(chain, step) → { P, N, B, R, n, step, len }  마디 사슬 → 감는 길 (평행 이동 틀)
//   pathPoint(path, s, th, off, out, dir?) → out  길 위 s, 각 θ, 바깥 여유 off 자리 (+ 바깥 방향)
//   vineGeometry(THREE, segs, skel, FV, V, TC, groundY, rand, opts) → BufferGeometry  (아래 주석)
//   vineMaterial(THREE, { grow, key }) → MeshStandardMaterial  aVine로 드러남·걷힘 + 시듦 (U = .userData.U)
const vClamp01 = (k) => Math.min(1, Math.max(0, k));
const vLerp = (a, b, k) => a + (b - a) * k;

/** 감는 길: 마디 사슬(밑동 → 끝)을 step 간격으로 다시 뽑고 평행 이동 틀(N, B) — 나선 자리 = P + (cosθ N + sinθ B)(r + 덩굴 r) */
export function buildPath(chain, step) {
  const pts = [chain[0].a, ...chain.map((s) => s.b)];
  const rs = [chain[0].r, ...chain.map((s) => s.r)];
  const cum = [0];
  for (let k = 1; k < pts.length; k++) {
    cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]));
  }
  const len = cum[cum.length - 1];
  const n = Math.max(2, Math.ceil(len / step) + 1);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), B = new Float32Array(n * 3), R = new Float32Array(n);
  let seg = 1;
  for (let k = 0; k < n; k++) {
    const s = Math.min(len, k * step);
    while (seg < pts.length - 1 && cum[seg] < s) seg++;
    const f = vClamp01((s - cum[seg - 1]) / Math.max(1e-6, cum[seg] - cum[seg - 1]));
    for (let c = 0; c < 3; c++) P[k * 3 + c] = vLerp(pts[seg - 1][c], pts[seg][c], f);
    R[k] = vLerp(rs[seg - 1], rs[seg], f);
  }
  // 평행 이동 틀
  let nx = 1, ny = 0, nz = 0;
  for (let k = 0; k < n; k++) {
    const k0 = Math.max(0, k - 1), k1 = Math.min(n - 1, k + 1);
    let tx = P[k1 * 3] - P[k0 * 3], ty = P[k1 * 3 + 1] - P[k0 * 3 + 1], tz = P[k1 * 3 + 2] - P[k0 * 3 + 2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const d = nx * tx + ny * ty + nz * tz;
    nx -= d * tx; ny -= d * ty; nz -= d * tz;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    N[k * 3] = nx; N[k * 3 + 1] = ny; N[k * 3 + 2] = nz;
    B[k * 3] = ty * nz - tz * ny; B[k * 3 + 1] = tz * nx - tx * nz; B[k * 3 + 2] = tx * ny - ty * nx;
  }
  return { P, N, B, R, n, step, len };
}
/** 길 위 s, 각 θ, 바깥 여유 off → out [x, y, z] (+ 바깥 방향 dir) */
export function pathPoint(path, s, th, off, out, dir) {
  const f = vClamp01(s / path.len) * (path.n - 1);
  const k = Math.min(path.n - 2, Math.floor(f)), w = f - k;
  const c = Math.cos(th), sn = Math.sin(th);
  const r = vLerp(path.R[k], path.R[k + 1], w) + off;
  for (let a = 0; a < 3; a++) {
    const p = vLerp(path.P[k * 3 + a], path.P[k * 3 + 3 + a], w);
    const d = c * vLerp(path.N[k * 3 + a], path.N[k * 3 + 3 + a], w) + sn * vLerp(path.B[k * 3 + a], path.B[k * 3 + 3 + a], w);
    out[a] = p + d * r;
    if (dir) dir[a] = d;
  }
  return out;
}

/** 덩굴 잎 = 끝이 뾰족한 하트 (+Y 방향, 바닥 = 원점) — 주인공 덩굴 잎과 같은 모양 */
export const VINE_LEAF_POS = [0, 0, 0, 0.2, 0.18, 0.02, 0.24, 0.42, 0.05, 0, 0.75, 0, -0.24, 0.42, 0.05, -0.2, 0.18, 0.02, 0, 0.36, -0.06];
export const VINE_LEAF_IDX = [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6];

/**
 * 감긴 덩굴 geometry (5월 피드백 1라운드 밭 덩굴 → 피드백 2라운드 _tree.js로): 땅에서 구불구불 기어 와 줄기 → 가지 끝 쪽으로 감긴 굳은 튜브
 * + 덩굴 잎, 정점색 geometry 하나. 감는 길·나선 = 5월 주인공 감기와 같은 식 (buildPath · pathPoint · 한 걸음 s += sin(helix),
 * θ += cos(helix) / (R + r)). 시뮬 없음. segs = treeAt 결과(밑동 = (0, ?, 0)), groundY = 땅 높이(덩굴 축).
 * opts = { s0 = groundY (감기 시작 = 길 위 거리), heightAt(x, z) (땅 덩굴 높이 — 없으면 groundY), lag = 0.3 (덩굴마다 늦음 최대),
 *          groundShare = null (피드백 3라운드: 땅 부분이 차지하는 aVine.x 몫 — 0.25면 땅 기어 오기 25 % · 감아 오르기 75 %, null = 점 순서 그대로),
 *          bury = null ([점 수, 반지름 배] — 뿌리 끝 점들을 흙 속으로: 덩굴이 땅에서 나옴) }
 * aVine(vec4) = (뿌리 0 → 끝 1, 덩굴마다 늦음, 그 자리 땅 덩굴 축 높이, 잎 1 / 튜브 0) · aVineC(vec4) = (튜브 축 점 | 잎 밑점, 튜브 반지름)
 *   — vineMaterial이 드러남(자라는 끝 가늘게·잎 펼침) · 마름·떨어짐·가라앉음에 씀
 */
export function vineGeometry(THREE, segs, skel, FV, V, TC, groundY, rand, { s0 = groundY, heightAt = null, lag = 0.3, groundShare = null, bury = null } = {}) {
  const lerp2 = (a, b, k) => a + (b - a) * k;
  const bySkel = new Map(segs.map((s) => [s.i, s]));
  const isLast = (s) => !segs.some((o) => o.depth === s.depth && skel.segs[o.i].parent === s.i);
  const trunkTop = segs.filter((s) => s.depth === 0).pop();
  const ends1 = segs.filter((s) => s.depth === 1 && isLast(s));
  const ends2 = segs.filter((s) => s.depth === 2 && isLast(s));
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const chainTo = (end) => {
    const c = [];
    for (let i = end.i; i >= 0; i = skel.segs[i].parent) { const s = bySkel.get(i); if (s) c.push(s); }
    return c.reverse();
  };
  const pos = [], nrm = [], col = [], idx = [], av = [], ac = [];
  const vineC = new THREE.Color(V.color), lf = new THREE.Color(TC.leaf.fresh), ld = new THREE.Color(TC.leaf.dry), c = new THREE.Color();
  const vr = FV.radius, R = FV.radial, h = V.helix;
  const _t = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
  const _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _ln = new THREE.Vector3();
  for (let k = 0; k < FV.per; k++) {
    // 감는 길 (주인공 pathTo와 같은 비율)
    const u = rand();
    const end = u < FV.pathTo[0] || !ends1.length ? trunkTop : (u < FV.pathTo[1] || !ends2.length ? pick(ends1) : pick(ends2));
    const P = buildPath(chainTo(end), 0.1);
    // 땅: 둘레에서 줄기 밑동까지 구불구불 (양 끝은 곧게)
    const phi = ((k + 0.2 + rand() * 0.6) / FV.per) * Math.PI * 2;
    const d0 = lerp2(FV.ground[0], FV.ground[1], rand());
    const sx = Math.cos(phi) * d0, sz = Math.sin(phi) * d0;
    const th0 = Math.atan2(sx * P.B[0] + sz * P.B[2], sx * P.N[0] + sz * P.N[2]);
    const pts = [];
    const entry = pathPoint(P, s0, th0, vr * 0.95, [0, 0, 0]);
    const gy = heightAt ? (x, z) => heightAt(x, z) : () => groundY;
    const vlag = ((k * 0.618034) % 1) * lag;
    const gl = Math.hypot(entry[0] - sx, entry[2] - sz) || 1;
    const ng = Math.max(3, Math.ceil(gl / FV.step));
    const wig = lerp2(FV.wiggle[0], FV.wiggle[1], rand()), wf = 1.5 + rand() * 1.5, wp = rand() * Math.PI * 2;
    const dx = (entry[0] - sx) / gl, dz = (entry[2] - sz) / gl;
    for (let i = 0; i < ng; i++) {
      const f = i / ng;
      const w = Math.sin(f * wf * Math.PI + wp) * wig * Math.sin(f * Math.PI);
      const x = sx + (entry[0] - sx) * f - dz * w, z = sz + (entry[2] - sz) * f + dx * w;
      pts.push([x, gy(x, z) - (bury && i < bury[0] ? vr * bury[1] * (1 - i / bury[0]) : 0), z]);
    }
    const nGround = pts.length;
    // 감기: 나선
    const top = P.len * lerp2(FV.top[0], FV.top[1], rand());
    for (let sp = s0, th = th0; sp < top;) {
      pts.push(pathPoint(P, sp, th, vr * 0.95, [0, 0, 0]));
      const kk = Math.min(P.n - 1, Math.floor(sp / P.step));
      sp += FV.step * Math.sin(h);
      th += (FV.step * Math.cos(h)) / (P.R[kk] + vr);
    }
    const n = pts.length;
    // 뿌리 0 → 끝 1 (groundShare: 땅 부분을 앞 몫에, 감긴 부분을 나머지에 — 짧게 기어 와서 천천히 감아 오름)
    const tOf = groundShare == null ? (i) => i / (n - 1)
      : (i) => (i < nGround ? groundShare * i / nGround : groundShare + (1 - groundShare) * (i - nGround) / Math.max(1, n - 1 - nGround));
    const gOf = (x, z) => (heightAt ? heightAt(x, z) : groundY);   // 그 자리에서 땅에 누운 덩굴 축 높이 (떨어짐 목표)
    c.copy(vineC).offsetHSL(0, 0, (rand() - 0.5) * 2 * V.tint);
    // 튜브 (평행 이동 틀, 뚜껑 없음 — 땅 끝은 묻히고 감긴 끝은 가늘어짐)
    const base = pos.length / 3;
    let nx = 0, ny = 1, nz = 0, first = true;
    for (let i = 0; i < n; i++) {
      const ti = tOf(i), gi = gOf(pts[i][0], pts[i][2]);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      _t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (first) { _n.set(0, 1, 0); if (Math.abs(_t.y) > 0.9) _n.set(1, 0, 0); first = false; } else _n.set(nx, ny, nz);
      _n.addScaledVector(_t, -_n.dot(_t)).normalize();
      nx = _n.x; ny = _n.y; nz = _n.z;
      _b.crossVectors(_t, _n);
      const r = vr * Math.min(1, 0.35 + (n - 1 - i) / FV.taper);
      for (let j = 0; j < R; j++) {
        const th = (j / R) * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        _d.set(_n.x * cs + _b.x * sn, _n.y * cs + _b.y * sn, _n.z * cs + _b.z * sn);
        pos.push(pts[i][0] + _d.x * r, pts[i][1] + _d.y * r, pts[i][2] + _d.z * r);
        nrm.push(_d.x, _d.y, _d.z);
        col.push(c.r, c.g, c.b);
        av.push(ti, vlag, gi, 0);
        ac.push(pts[i][0], pts[i][1], pts[i][2], r);
      }
      if (i < n - 1) {
        for (let j = 0; j < R; j++) {
          const j1 = (j + 1) % R;
          const a0 = base + i * R + j, a1 = base + i * R + j1, b0 = a0 + R, b1 = a1 + R;
          idx.push(a0, a1, b1, a0, b1, b0);
        }
      }
    }
    // 덩굴 잎: 땅 = 옆·위로 / 감긴 = 줄기 바깥으로
    for (let i = 1; i < n - 2; i += FV.leafEvery) {
      if (rand() > FV.leafChance) continue;
      const p0 = pts[i], p1 = pts[i + 1];
      _t.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize();
      if (i < nGround) _d.set(-_t.z * (rand() < 0.5 ? -1 : 1), 0.55, _t.x).normalize();
      else {
        const sp = Math.min(P.len, s0 + (i - nGround) * FV.step * Math.sin(h));
        const ax = pathPoint(P, sp, 0, -P.R[Math.min(P.n - 1, Math.floor(sp / P.step))], [0, 0, 0]);   // 축 위 점
        _d.set(p0[0] - ax[0], p0[1] - ax[1] + 0.25, p0[2] - ax[2]).normalize();
      }
      _q.setFromUnitVectors(_up, _d).multiply(new THREE.Quaternion().setFromAxisAngle(_up, rand() * Math.PI * 2));
      const ls = FV.leafSize * (0.75 + rand() * 0.5) * Math.min(1, (n - 1 - i) / 4);
      c.copy(lf).lerp(ld, V.leafTint[0] + rand() * (V.leafTint[1] - V.leafTint[0]));
      const lb = pos.length / 3;
      _ln.set(0, 0, 1).applyQuaternion(_q);
      const bx = p0[0] + _d.x * vr * 0.8, by = p0[1] + _d.y * vr * 0.8, bz = p0[2] + _d.z * vr * 0.8;   // 잎 밑점
      const ti = tOf(i), gi = gOf(p0[0], p0[2]);
      for (let j = 0; j < VINE_LEAF_POS.length; j += 3) {
        _v.set(VINE_LEAF_POS[j], VINE_LEAF_POS[j + 1], VINE_LEAF_POS[j + 2]).multiplyScalar(ls).applyQuaternion(_q);
        pos.push(bx + _v.x, by + _v.y, bz + _v.z);
        nrm.push(_ln.x, _ln.y, _ln.z);
        col.push(c.r, c.g, c.b);
        av.push(ti, vlag, gi, 1);
        ac.push(bx, by, bz, vr);
      }
      for (const q of VINE_LEAF_IDX) idx.push(lb + q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aVine', new THREE.Float32BufferAttribute(av, 4));
  g.setAttribute('aVineC', new THREE.Float32BufferAttribute(ac, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/**
 * 감긴 덩굴 재질 (InstancedMesh + aLag 인스턴스 속성 필요). U.uVineK 0 → 1 동안 그루마다(aLag)·덩굴마다(aVine.y) 늦게:
 *   uVineRev = 0 → 뿌리부터 드러남 · 1 → 끝부터 걷힘. uVineWither = 시든 색(uVineDead) 쪽으로 (끝일수록 더).
 * (피드백 3라운드 — 갑자기 나타남·유령 걷힘 금지)
 *   드러나는 동안(uVineRev 0) 끝 uVineTip(aVine.x 단위) 안은 튜브가 축 쪽으로 가늘어지고 잎은 끝이 지나간 뒤 펼쳐짐 (자라나는 끝)
 *   uVineFall 0 → 1 = 마른 덩굴이 끝부터(uVineSpread) 땅(aVine.z)으로 떨어져 눕고 · uVineSink 0 → 1 = 흙 속으로 가라앉음.
 *   마름(uVineWither)만큼 가늘어짐. 둘 다 그루·덩굴마다 늦음 절반을 씀
 * grow = fieldGrowUniforms 결과 (주면 밭 나무와 같은 배율로 커짐 — 템플릿 좌표 덩굴). key = 프로그램 캐시 이름
 */
export function vineMaterial(THREE, { grow = null, key = 'vine', dead = '#7A6040' } = {}) {
  const U = {
    uVineK: { value: 0 }, uVineRev: { value: 0 }, uVineWither: { value: 0 }, uVineDead: { value: new THREE.Color(dead) },
    uVineTip: { value: 0.08 }, uVineFall: { value: 0 }, uVineSink: { value: 0 }, uVineSpread: { value: 1.2 },
  };
  const mat = new THREE.MeshStandardMaterial({ name: `${key}_vine`, vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    if (grow) Object.assign(sh.uniforms, grow);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        ${grow ? FIELD_PARS : 'attribute float aLag;'}
        attribute vec4 aVine, aVineC; uniform float uVineK, uVineRev, uVineTip, uVineFall, uVineSink, uVineSpread, uVineWither;
        varying float vVineT, vVineShow;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float g = clamp((uVineK - aLag) / max(1.0 - aLag, 1e-3), 0.0, 1.0);
          g = clamp((g - aVine.y) / max(1.0 - aVine.y, 1e-3), 0.0, 1.0);
          vVineShow = mix(g, 1.0 - g, uVineRev); vVineT = aVine.x;
          vec3 off = transformed - aVineC.xyz, cen = aVineC.xyz;
          // 자라는 끝: 튜브는 끝으로 가늘게 · 잎은 끝이 지나간 뒤 펼쳐짐 (다 드러나면 그대로)
          if (uVineRev < 0.5 && vVineShow < 1.0) {
            float fr = (vVineShow - aVine.x) / uVineTip;
            float on = 1.0 - smoothstep(0.92, 1.0, vVineShow);
            off *= mix(1.0, aVine.w > 0.5 ? smoothstep(0.4, 2.2, fr) : 0.3 + 0.7 * clamp(fr, 0.0, 1.0), on);
          }
          // 마름 → 떨어짐(끝부터, 중력) → 가라앉음
          float d = 0.5 * (aLag + aVine.y);
          float fv = clamp((uVineFall - d) / max(1.0 - d, 1e-3), 0.0, 1.0);
          float ft = clamp(fv * (1.0 + uVineSpread) - (1.0 - aVine.x) * uVineSpread, 0.0, 1.0);
          float sv = clamp((uVineSink - d) / max(1.0 - d, 1e-3), 0.0, 1.0);
          off *= 1.0 - 0.4 * uVineWither;
          off.y *= 1.0 - 0.6 * ft;
          cen.y = mix(cen.y, aVine.z, ft * ft) - sv * (aVineC.w * 4.0 + (aVine.w > 0.5 ? length(off) : 0.0));
          transformed = cen + off; }
        ${grow ? 'transformed *= mix(uFScale0, uFScale1, fieldG());' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uVineWither; uniform vec3 uVineDead; varying float vVineT, vVineShow;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vVineT > vVineShow + 1e-4 || vVineShow <= 0.0) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uVineDead, uVineWither * (0.55 + 0.45 * vVineT));`);
  };
  mat.customProgramCacheKey = () => `${key}_vine${grow ? '_grow' : ''}`;
  mat.userData.U = U;
  return mat;
}
