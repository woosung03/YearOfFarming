// 3월 설렘 — 파종. 설계 = .claude/skills/design-works/m03.md §배치 2 퀄업
// 밭 전체(15~160 m) = 갓 갈아놓은 고랑(인스턴싱). 안쪽 1/3에 맥동하는 빛나는 씨앗 = L-System 공리.
// 씨앗 클릭 1번 = 문법 1세대(F → F[+F]F[-F]F) — 빛 가지가 이전 끝에서 0.8 s 동안 자라 나와 3세대에 바깥 호 근처까지.
// 가지 끝마다 작은 싹(새싹 glb 인스턴스). 꽃가루 빛 입자가 Curl Noise 장을 따라 방향 없이 떠오름(세대마다 수·밝기 ↑).
// focus = 씨앗 맥동 + (아직 안 자랐으면) 1세대 가지가 아주 느리게 그려짐. idle = 정지.
import {
  glowSprite, glowTexture, ringTexture, groundDecal, part, materialsByName, tagged,
  disposeTree, damp, heartbeat, easeOutCubic, clamp01,
} from './_lib_d.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';

export const month = 3;

// ---------- L-System (#09) ----------
function rewrite(axiom, rule, n) {
  let s = axiom;
  for (let i = 0; i < n; i++) s = s.replace(/F/g, rule);
  return s;
}

/** 위치·방향 해시 → [-1, 1]. 같은 자리에서의 꺾임은 늘 같은 값 → 다음 세대가 이전 세대 모양을 그대로 품음 */
function hashJitter(x, z, h) {
  let k = (Math.round(x * 64) * 73856093) ^ (Math.round(z * 64) * 19349663) ^ (Math.round(h * 512) * 83492791);
  k = Math.imul(k ^ (k >>> 13), 0x5bd1e995);
  k ^= k >>> 15;
  return ((k >>> 0) / 4294967296) * 2 - 1;
}

/**
 * 거북이 해석 (지면 xz, h = 진행 방향: 0 = 바깥 호 쪽 −Z). 괄호 = 가지.
 * returns { segs: [{x0,z0,x1,z1,d0,d1,depth}], tips: [{x,z,d}], length: 줄기 길이 }
 * d = 씨앗에서 경로 거리 (자라 나오는 순서). 부채꼴 밖 마디는 버린다(거북이는 계속 감).
 */
function turtle(str, L, x0, z0, contains) {
  const ang = THREE_DEG * L.angle;
  const jit = THREE_DEG * L.jitter;
  const stack = [];
  let x = x0, z = z0, h = 0, d = 0, depth = 0;
  const segs = [];
  const tips = [];
  let moved = false;
  for (const c of str) {
    if (c === 'F') {
      const nx = x + Math.sin(h) * L.seg, nz = z - Math.cos(h) * L.seg;
      if (contains(x, z) && contains(nx, nz)) segs.push({ x0: x, z0: z, x1: nx, z1: nz, d0: d, d1: d + L.seg, depth });
      x = nx; z = nz; d += L.seg; moved = true;
    } else if (c === '+' || c === '-') {
      h += (c === '+' ? ang : -ang) + jit * hashJitter(x, z, h + (c === '+' ? 1 : -1));
    } else if (c === '[') {
      stack.push([x, z, h, d, depth]); depth += 1; moved = false;
    } else if (c === ']') {
      if (moved && contains(x, z)) tips.push({ x, z, d });
      [x, z, h, d, depth] = stack.pop(); moved = false;
    }
  }
  if (moved && contains(x, z)) tips.push({ x, z, d });
  return { segs, tips };
}
const THREE_DEG = Math.PI / 180;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w03;
  const L = C.lsys;
  const group = new THREE.Group();
  group.name = 'work_m03';
  const contains = (x, z) => ctx.sector.contains(x, z);
  const MID = Math.hypot(ctx.sector.center.x, ctx.sector.center.z);   // 작품 로컬 (0,0,MID) = 마당 중심
  const [sx, , sz] = C.seedPos;

  const [ridgeRoot, seedRoot] = await Promise.all([
    ctx.loadGLB('models/m03_ridge.glb'),
    ctx.loadGLB('models/m03_seed.glb'),
  ]);

  // ---------- 밭 전체 고랑 (인스턴싱, 반지름 방향 줄) ----------
  const F = C.furrow;
  const half = ctx.sector.span / 2 - F.margin * THREE_DEG;
  const rowPlan = [];
  for (let j = 0; j < F.rows; j++) {
    const phi = -half + (j + 0.5) * (2 * half / F.rows);
    const r0 = j % 8 === 0 ? F.startR[0] : j % 4 === 0 ? F.startR[1] : j % 2 === 0 ? F.startR[2] : F.startR[3];
    const r1 = ctx.sector.outerR - 0.6;
    const n = Math.max(1, Math.round((r1 - r0) / F.seg));
    rowPlan.push({ phi, r0: Math.max(r0, ctx.sector.innerR + 0.6), r1, n });
  }
  const ridgeCount = rowPlan.reduce((a, r) => a + r.n, 0);
  const rnd = mulberry32(303);
  const ridgeMeshes = [];
  ridgeRoot.updateMatrixWorld(true);
  ridgeRoot.traverse((o) => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, ridgeCount);
    im.castShadow = false;
    im.receiveShadow = false;   // 160 m 밭에서 그림자 지도 해상도가 모자라 줄무늬가 생김
    im.frustumCulled = false;   // 밭 전체 — 늘 화면에 걸침
    im.raycast = () => {};
    ridgeMeshes.push(im);
    group.add(im);
  });
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    let k = 0;
    for (const row of rowPlan) {
      const dx = Math.sin(row.phi), dz = -Math.cos(row.phi);   // 마당 → 바깥 (작품 로컬)
      q.setFromAxisAngle(up, Math.atan2(dx, dz));
      const len = (row.r1 - row.r0) / row.n;
      const hs = 0.85 + rnd() * 0.3;                            // 줄마다 높이 (줄 안에서는 같음 → 이음매 없음)
      for (let i = 0; i < row.n; i++) {
        const r = row.r0 + (i + 0.5) * len;
        p.set(dx * r, 0, MID + dz * r);
        s.set(1, hs, len / F.seg);   // x 뒤집기 금지: InstancedMesh는 인스턴스별 음수 배율의 면 방향을 못 뒤집음
        m.compose(p, q, s);
        col.setScalar(1 - F.tint + rnd() * F.tint * 2);
        for (const im of ridgeMeshes) { im.setMatrixAt(k, m); im.setColorAt(k, col); }
        k++;
      }
    }
    for (const im of ridgeMeshes) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }

  // 흙 바닥: 부채꼴 판 (월드 바닥 위 살짝)
  {
    const N = 48, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const phi = -ctx.sector.span / 2 + (i / N) * ctx.sector.span;
      for (const r of [ctx.sector.innerR, ctx.sector.outerR]) pos.push(Math.sin(phi) * r, F.bedY, MID - Math.cos(phi) * r);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const nrm = new Float32Array(pos.length);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const bed = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      color: F.bedColor, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    bed.raycast = () => {};
    group.add(bed);
  }

  // ---------- 씨앗 (공리) ----------
  seedRoot.position.set(sx, 0, sz);
  seedRoot.scale.setScalar(C.seedScale);
  seedRoot.userData.m03Click = true;
  group.add(seedRoot);
  const sprout = part(seedRoot, 'm03_sprout');
  const seedMat = materialsByName(seedRoot).m03_seed_glow;
  seedMat.emissive = new THREE.Color(C.seedGlow);
  const sproutMat = materialsByName(sprout).m03_sprout;
  sproutMat.emissive = sproutMat.color.clone();
  sproutMat.emissiveIntensity = C.sproutGlow;
  const keys = sprout.morphTargetInfluences;   // [stage1, stage2, stage3] (절대 모양, 합 = 1로 섞음)

  const halo = glowSprite(THREE, C.haloColor, C.haloSize, C.haloOpacity);
  halo.position.set(sx, 0.9, sz);
  halo.userData.m03Click = true;
  group.add(halo);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(C.hitR, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(sx, 1, sz);
  hit.userData.m03Click = true;
  group.add(hit);

  const groundGlow = groundDecal(THREE, glowTexture(THREE), C.groundGlowColor, C.groundGlowOpacity);
  groundGlow.position.set(sx, C.ringY - 0.05, sz);
  group.add(groundGlow);
  const ring = groundDecal(THREE, ringTexture(THREE), C.ringColor, 0);
  ring.position.set(sx, C.ringY, sz);
  ring.visible = false;
  group.add(ring);

  // ---------- L-System 세대 0..3 (미리 계산 — 클릭 때는 geometry만 바꿈) ----------
  const gens = [];
  for (let n = 0; n <= C.stages; n++) {
    const t = turtle(rewrite(L.axiom, L.rule, n), L, sx, sz, contains);
    t.length = L.seg * 3 ** n;
    gens.push(t);
  }

  const branchUniforms = {
    uReveal: { value: 0 }, uAlpha: { value: L.opacity }, uTime: { value: 0 },
    uColor: { value: new THREE.Color(L.color) }, uFront: { value: 0 },
    uFlowSpeed: { value: L.flowSpeed }, uFlowAmp: { value: L.flowAmp },
  };
  const branchMat = new THREE.ShaderMaterial({
    uniforms: branchUniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aD; attribute float aU;
      varying float vD; varying float vU;
      void main() { vD = aD; vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uReveal, uAlpha, uTime, uFront, uFlowSpeed, uFlowAmp; uniform vec3 uColor;
      varying float vD; varying float vU;
      void main() {
        float vis = 1.0 - smoothstep(uReveal - 0.6, uReveal, vD);
        if (vis <= 0.0) discard;
        float core = exp(-vU * vU * 5.0);
        float head = uFront * exp(-pow((uReveal - vD) / 3.0, 2.0));          // 자라는 끝이 더 밝음
        float flow = 1.0 + uFlowAmp * sin(vD * 0.35 - uTime * uFlowSpeed * 0.35); // 씨앗 → 끝으로 흐르는 빛
        float a = uAlpha * vis * core * flow * (1.0 + head);
        gl_FragColor = vec4(uColor * (1.0 + 0.6 * core), a);
      }`,
  });

  function ribbonGeometry(gen) {
    const segs = gens[gen].segs;
    const pos = new Float32Array(segs.length * 12);
    const aD = new Float32Array(segs.length * 4);
    const aU = new Float32Array(segs.length * 4);
    const idx = new Uint32Array(segs.length * 6);
    segs.forEach((s, i) => {
      const w = L.width * L.widthDecay ** Math.max(0, s.depth - 1) * 0.5;
      const dx = s.x1 - s.x0, dz = s.z1 - s.z0, len = Math.hypot(dx, dz);
      const tx = dx / len, tz = dz / len, nx = -tz, nz = tx;
      const ex = tx * w * 0.6, ez = tz * w * 0.6;   // 이음매 덮기
      const P = [
        [s.x0 - ex + nx * w, s.z0 - ez + nz * w, s.d0, -1], [s.x0 - ex - nx * w, s.z0 - ez - nz * w, s.d0, 1],
        [s.x1 + ex + nx * w, s.z1 + ez + nz * w, s.d1, -1], [s.x1 + ex - nx * w, s.z1 + ez - nz * w, s.d1, 1],
      ];
      P.forEach(([x, z, d, u], k) => {
        pos.set([x, L.y + s.depth * 0.004, z], (i * 4 + k) * 3);
        aD[i * 4 + k] = d; aU[i * 4 + k] = u;
      });
      const b = i * 4;
      idx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aD', new THREE.BufferAttribute(aD, 1));
    g.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 120);
    return g;
  }
  const ribbonGeos = gens.map((_, n) => ribbonGeometry(n));
  const branches = new THREE.Mesh(ribbonGeos[1], branchMat);
  branches.raycast = () => {};
  branches.renderOrder = 2;
  branches.visible = false;
  group.add(branches);

  // 가지 끝: 지금 세대까지의 끝 전부(이전 세대 끝도 싹으로 남음)
  const TIP_MAX = 1024;
  const tipsByStage = [];
  {
    const seen = new Set();
    const acc = [];
    for (let n = 0; n <= C.stages; n++) {
      for (const tp of gens[n].tips) {
        const key = `${Math.round(tp.x * 10)},${Math.round(tp.z * 10)}`;
        if (seen.has(key) || n === 0) continue;
        seen.add(key);
        acc.push(tp);
      }
      tipsByStage.push(acc.slice(0, TIP_MAX));
    }
  }
  const allTips = tipsByStage[C.stages];
  // 끝 빛 점 (셰이더가 uReveal로 나타냄)
  const tipGeo = new THREE.BufferGeometry();
  tipGeo.setAttribute('position', new THREE.Float32BufferAttribute(allTips.flatMap((t) => [t.x, L.y + 0.4, t.z]), 3));
  tipGeo.setAttribute('aD', new THREE.Float32BufferAttribute(allTips.map((t) => t.d), 1));
  const T = C.tips;
  const tipUniforms = {
    uReveal: branchUniforms.uReveal, uAlpha: { value: 0 }, uSize: { value: T.glowSize },
    uScale: { value: 800 }, uColor: { value: new THREE.Color(T.glowColor) }, uMap: { value: glowTexture(THREE) },
  };
  const tipPoints = new THREE.Points(tipGeo, new THREE.ShaderMaterial({
    uniforms: tipUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aD; uniform float uReveal, uSize, uScale; varying float vK;
      void main() {
        vK = smoothstep(aD - 0.2, aD + 2.0, uReveal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uSize * uScale * vK / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; uniform vec3 uColor; uniform sampler2D uMap; varying float vK;
      void main() { if (vK <= 0.0) discard; gl_FragColor = vec4(uColor, uAlpha * vK * texture2D(uMap, gl_PointCoord).a); }`,
  }));
  tipPoints.frustumCulled = false;
  tipPoints.raycast = () => {};
  tipPoints.renderOrder = 3;
  group.add(tipPoints);

  // 끝마다 작은 싹 (새싹 glb 인스턴스, Shape Key = 지금 세대)
  sprout.updateMatrix();
  const sproutLocal = sprout.matrix.clone();   // 씨앗 root 기준 새싹 자리
  const tipSprouts = new THREE.InstancedMesh(sprout.geometry, sproutMat, allTips.length || 1);
  tipSprouts.frustumCulled = false;
  tipSprouts.raycast = () => {};
  tipSprouts.castShadow = false;
  group.add(tipSprouts);
  const tipScale = new Float32Array(allTips.length);   // 0..1 지금 크기
  const tipYaw = allTips.map(() => rnd() * Math.PI * 2);
  const morphDummy = new THREE.Mesh(sprout.geometry, sproutMat);
  morphDummy.morphTargetInfluences = [0, 0, 0];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  function writeSprouts(stageNow) {
    morphDummy.morphTargetInfluences.fill(0);
    if (stageNow >= 1) morphDummy.morphTargetInfluences[stageNow - 1] = 1;
    allTips.forEach((tp, i) => {
      const k = tipScale[i];
      _p.set(tp.x, L.y - 0.4, tp.z);
      _q.setFromAxisAngle(_up, tipYaw[i]);
      _s.setScalar(Math.max(1e-4, k * T.sproutScale));
      _m.compose(_p, _q, _s).multiply(sproutLocal);
      tipSprouts.setMatrixAt(i, _m);
      tipSprouts.setMorphAt(i, morphDummy);
    });
    tipSprouts.instanceMatrix.needsUpdate = true;
    if (tipSprouts.morphTexture) tipSprouts.morphTexture.needsUpdate = true;
  }

  // ---------- 꽃가루 (Curl Noise #07) ----------
  const P = C.pollen;
  const PMAX = P.counts[P.counts.length - 1];
  const noise = createNoise(37);
  const pPos = new Float32Array(PMAX * 3);
  const pAlpha = new Float32Array(PMAX);
  const pLife = new Float32Array(PMAX);
  const pAge = new Float32Array(PMAX);
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pollenGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
  const pollenUniforms = {
    uAlpha: { value: P.opacity[0] }, uSize: { value: P.size }, uScale: tipUniforms.uScale,
    uColor: { value: new THREE.Color(P.color) }, uMap: { value: glowTexture(THREE) },
  };
  const pollen = new THREE.Points(pollenGeo, new THREE.ShaderMaterial({
    uniforms: pollenUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aAlpha; uniform float uSize, uScale; varying float vA;
      void main() {
        vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.5, uSize * uScale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; uniform vec3 uColor; uniform sampler2D uMap; varying float vA;
      void main() { gl_FragColor = vec4(uColor, uAlpha * vA * texture2D(uMap, gl_PointCoord).a); }`,
  }));
  pollen.frustumCulled = false;
  pollen.raycast = () => {};
  pollen.renderOrder = 4;
  group.add(pollen);

  let stage = 0;          // 0 = 씨앗(공리), 1..3 = 세대 (FIELD를 떠나도 유지 — 자란 밭)
  let reveal = 0;         // 지금 보이는 경로 거리 (m)
  let revealFrom = 0, revealT = 1;   // 자라 나오는 중 진행
  /** 꽃가루 한 알을 다시 놓기: 보이는 가지 위 아무 데나 (없으면 씨앗 둘레) */
  function spawn(i, randomAge) {
    const segs = gens[stage].segs;
    let x, z;
    const s = stage > 0 && segs.length ? segs[Math.floor(rnd() * segs.length)] : null;
    if (s && s.d0 < reveal) {
      const k = rnd();
      x = s.x0 + (s.x1 - s.x0) * k + (rnd() - 0.5) * 2 * P.spawnR;
      z = s.z0 + (s.z1 - s.z0) * k + (rnd() - 0.5) * 2 * P.spawnR;
    } else {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * P.seedSpawnR;
      x = sx + Math.cos(a) * r; z = sz + Math.sin(a) * r;
    }
    pLife[i] = P.life[0] + rnd() * (P.life[1] - P.life[0]);
    pAge[i] = randomAge ? rnd() * pLife[i] : 0;
    pPos[i * 3] = x; pPos[i * 3 + 1] = 0.3 + (randomAge ? (pAge[i] / pLife[i]) * P.height : 0); pPos[i * 3 + 2] = z;
  }
  const curl = [0, 0];
  function stepPollen(dt, t) {
    const n = P.counts[stage];
    const ct = t * P.curlTime;
    for (let i = 0; i < n; i++) {
      pAge[i] += dt;
      if (pAge[i] >= pLife[i] || pPos[i * 3 + 1] > P.height) { spawn(i, false); }
      const o = i * 3;
      noise.curl2(pPos[o] * P.curlScale, pPos[o + 2] * P.curlScale, ct, 1e-3, curl);
      pPos[o] += curl[0] * P.curlAmp * dt;
      pPos[o + 2] += curl[1] * P.curlAmp * dt;
      pPos[o + 1] += P.rise * (0.6 + 0.4 * Math.abs(curl[0])) * dt;
      const k = pAge[i] / pLife[i];
      pAlpha[i] = Math.min(1, k * 5) * Math.min(1, (1 - k) * 3);
    }
    pollenGeo.attributes.position.needsUpdate = true;
    pollenGeo.attributes.aAlpha.needsUpdate = true;
  }
  function resetPollen() {
    for (let i = 0; i < PMAX; i++) spawn(i, true);
    stepPollen(0, 0);
    pollenGeo.setDrawRange(0, P.counts[stage]);
    pollenUniforms.uAlpha.value = P.opacity[stage];
  }
  resetPollen();

  // ---------- 봄비·안개 판 (FIELD/focus에서만) ----------
  const ambient = new THREE.Group();
  ambient.visible = false;
  group.add(ambient);
  const R = C.rain;
  const rainPos = new Float32Array(R.count * 6);
  for (let i = 0; i < R.count; i++) {
    const x = R.center[0] + (rnd() - 0.5) * R.box[0];
    const y = R.center[1] + (rnd() - 0.5) * R.box[1];
    const z = R.center[2] + (rnd() - 0.5) * R.box[2];
    rainPos.set([x, y, z, x, y + R.len, z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
    color: R.color, transparent: true, opacity: R.opacity, depthWrite: false,
  }));
  rain.raycast = () => {};
  rain.frustumCulled = false;
  ambient.add(rain);
  const FG = C.fog;
  const fogs = [];
  for (let i = 0; i < FG.count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(THREE), color: FG.color, opacity: FG.opacity, transparent: true, depthWrite: false,
    }));
    let x, z;
    do { x = (rnd() - 0.5) * 110; z = (rnd() - 0.5) * 140; } while (!contains(x, z) || z > FG.maxZ);
    s.userData.base = new THREE.Vector3(x, FG.y + rnd() * 3, z);
    s.userData.phase = rnd() * 6.283;
    s.position.copy(s.userData.base);
    s.scale.set(FG.size, FG.size * 0.4, 1);
    s.raycast = () => {};
    fogs.push(s);
    ambient.add(s);
  }

  // ---------- 상태 ----------
  let grow = 1;           // 가운데 새싹 Shape Key 교차 0..1
  let ringT = -1;         // 빛 고리 진행 (s), <0 = 없음
  let glowR = C.groundGlowR[0];
  let previewT = 0;       // focus 미리보기 시계 (stage 0일 때)
  let lastState = 'idle';

  function applyKeys() {
    keys.fill(0);
    const k = easeOutCubic(grow);
    if (stage >= 1) keys[stage - 1] = k;
    if (stage >= 2) keys[stage - 2] = 1 - k;
  }

  function hint() {
    ctx.ui.setHint(stage < C.stages
      ? `${ctx.info.hint} (새싹 ${stage} / ${C.stages})`
      : `가지가 밭 끝까지 뻗었습니다. (새싹 ${C.stages} / ${C.stages})`);
  }

  function showStage() {
    branches.geometry = ribbonGeos[Math.max(1, stage)];
    branches.visible = stage > 0;
    branchUniforms.uAlpha.value = L.opacity;
    tipUniforms.uAlpha.value = stage > 0 ? T.glowOpacity : 0;
    pollenGeo.setDrawRange(0, P.counts[stage]);
    pollenUniforms.uAlpha.value = P.opacity[stage];
  }

  function updateTips(dt) {
    let changed = false;
    allTips.forEach((tp, i) => {
      const target = stage > 0 && reveal >= tp.d - 0.01 ? 1 : 0;
      if (tipScale[i] !== target) {
        tipScale[i] = target > tipScale[i] ? Math.min(1, tipScale[i] + dt * T.pop) : 0;
        changed = true;
      }
    });
    return changed;
  }

  function nextGeneration() {
    if (stage >= C.stages) return;
    revealFrom = stage > 0 ? gens[stage].length : 0;
    stage += 1;
    reveal = revealFrom;
    revealT = 0;
    grow = 0;
    ringT = 0;
    ring.visible = true;
    showStage();
    // 새 꽃가루 칸은 씨앗 둘레에서 시작
    for (let i = P.counts[stage - 1]; i < P.counts[stage]; i++) spawn(i, true);
    hint();
    if (stage === C.stages) ctx.ui.stamp();
  }

  applyKeys();
  showStage();
  writeSprouts(stage);

  return {
    group,
    update(dt, t, state) {
      // 씨앗 맥동 (모든 상태 — 재질 값 몇 개라 가벼움)
      const hb = heartbeat((t / C.pulsePeriod) % 1);
      seedMat.emissiveIntensity = C.glowBase + C.glowAmp * hb;
      halo.scale.setScalar(C.haloSize * (1 + C.haloPulse * hb) * (1 + 0.15 * stage));
      groundGlow.scale.setScalar(glowR * (1 + 0.06 * hb));

      const entered = state !== lastState;
      lastState = state;
      ambient.visible = state === 'field';
      pollen.visible = state !== 'idle' || stage > 0;

      // 점 크기 = 화면 높이 기준 (gl_PointSize는 장치 픽셀)
      tipUniforms.uScale.value = window.innerHeight * 0.5 * Math.min(window.devicePixelRatio, 2) / Math.tan(THREE.MathUtils.degToRad(ctx.config.camera.fov / 2));

      if (state === 'idle') {
        if (stage === 0) { branches.visible = false; tipUniforms.uAlpha.value = 0; }
        return;   // 자란 가지는 그대로 멈춤
      }
      branchUniforms.uTime.value = t;

      if (state === 'focus') {
        if (stage === 0) {
          // 미리보기: 1세대가 아주 느리게 그려지고, 잠시 머물다 사라지고, 다시
          if (entered) previewT = 0;
          previewT += dt;
          const Pv = C.preview;
          const cyc = Pv.draw + Pv.hold + Pv.fade;
          const k = previewT % cyc;
          branches.geometry = ribbonGeos[1];
          branches.visible = true;
          branchUniforms.uReveal.value = gens[1].length * easeOutCubic(clamp01(k / Pv.draw)) + 0.6;
          branchUniforms.uAlpha.value = Pv.opacity * (k > Pv.draw + Pv.hold ? 1 - (k - Pv.draw - Pv.hold) / Pv.fade : 1);
          branchUniforms.uFront.value = 0.6;
        }
        return;
      }

      // ---- field ----
      if (entered) { showStage(); branchUniforms.uReveal.value = reveal; }
      if (grow < 1) { grow = Math.min(1, grow + dt / C.growDur); applyKeys(); }
      glowR = damp(glowR, C.groundGlowR[stage], 1.5, dt);
      if (revealT < 1) {
        revealT = Math.min(1, revealT + dt / L.growDur);
        reveal = revealFrom + (gens[stage].length + 0.6 - revealFrom) * easeOutCubic(revealT);
      } else if (stage > 0) reveal = gens[stage].length + 0.6;
      branchUniforms.uReveal.value = reveal;
      branchUniforms.uFront.value = revealT < 1 ? L.frontGlow * (1 - revealT) : 0;
      if (updateTips(dt)) writeSprouts(stage);

      if (ringT >= 0) {
        ringT += dt;
        const k = clamp01(ringT / C.ringDur);
        ring.scale.setScalar(0.5 + easeOutCubic(k) * gens[stage].length);
        ring.material.opacity = C.ringOpacity * (1 - k);
        if (k >= 1) { ringT = -1; ring.visible = false; }
      }

      stepPollen(dt, t);

      // 봄비
      const lo = R.center[1] - R.box[1] / 2;
      const fall = R.speed * dt;
      for (let i = 0; i < R.count; i++) {
        const o = i * 6;
        rainPos[o + 1] -= fall; rainPos[o + 4] -= fall;
        if (rainPos[o + 1] < lo) { rainPos[o + 1] += R.box[1]; rainPos[o + 4] += R.box[1]; }
      }
      rainGeo.attributes.position.needsUpdate = true;
      for (const s of fogs) {
        const p = s.userData.phase;
        s.position.set(
          s.userData.base.x + Math.sin(t * FG.drift + p) * 4,
          s.userData.base.y,
          s.userData.base.z + Math.cos(t * FG.drift * 0.7 + p) * 3,
        );
      }
    },
    onEnter() { hint(); },
    onExit() {
      // 진행 중인 연출만 끝낸다 (자란 세대는 유지)
      grow = 1; applyKeys();
      revealT = 1;
      if (stage > 0) reveal = gens[stage].length + 0.6;
      branchUniforms.uReveal.value = reveal;
      branchUniforms.uFront.value = 0;
      allTips.forEach((tp, i) => { tipScale[i] = stage > 0 && reveal >= tp.d - 0.01 ? 1 : 0; });
      writeSprouts(stage);
      glowR = C.groundGlowR[stage];
      ringT = -1; ring.visible = false;
    },
    onPointer(ev) {
      if (ev.type !== 'down' || ev.button !== 0 || !ev.hit) return;
      if (tagged(ev.hit.object, 'm03Click')) nextGeneration();
    },
    dispose() {
      for (const g of ribbonGeos) g.dispose();
      disposeTree(group);
    },
  };
}
