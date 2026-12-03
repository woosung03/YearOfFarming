// 6월 열의 — 한여름 노동 (배치 2 재기획: 해바라기). 설계 = .claude/skills/design-works/m06.md
// 밭 전체 = 해바라기 무리(Poisson Disk, 인스턴싱 — 바깥으로 갈수록 낮아져 아지랑이 속으로), 가운데쯤 주인공 두 송이.
//  주   Phyllotaxis(#04): 두 송이(어느 쪽이든)를 누르고 있으면 두 꽃판이 **동시에** 황금각 나선으로 채워짐
//       (n번째 씨앗 = 각 n·137.5°, 반지름 c·√n). 열 0 → 1, 놓으면 멈추고 식음. 열이 오르면 최근 씨앗이 주황 테두리.
//  보조 Particle System(#22): 이미터 = 두 꽃판, 누르는 동안 열에 따라 꽃가루·열기 방출(음의 중력·감쇠·수명), 과열 근처 폭주.
//  보조 Trigonometric Wave(#02): 고개 흔들림, 밤에 숙였다 새벽에 듦.
//  열 1(계속 누름 6 s) = 짧은 밤 4 s(1.5시간 수면): 하늘 밤 → 새벽(override), 입력 무시. 첫 짧은 밤이 끝나면 도장.
//  출처 패턴: 수업 갤러리 4 「Turmoil in Your Mind」(누르기 → 응축, 놓기 → 풀림).
// 상태별 비용: idle = 갱신 0 · focus = 꽃판이 느리게 조금 차고 고개 흔들림 · field = 인터랙션.
import { disposeTree, damp, additiveMaterial, glowTexture, clamp01, ownMaterials, easeInOut, instancedParts, part, materialsByName } from './_lib_d.js';
import { mulberry32 } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';

export const month = 6;

const SHIMMER_VS = /* glsl */`
  uniform float uTime; varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.x += sin(p.y * 0.6 + uTime * 2.0) * 0.25;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const SHIMMER_FS = /* glsl */`
  uniform float uTime; uniform float uStrength; uniform vec3 uColor; varying vec2 vUv;
  void main() {
    float band = 0.5 + 0.5 * sin(vUv.y * 30.0 - uTime * 3.0 + sin(vUv.x * 7.0 + uTime) * 2.2);
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
               * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    gl_FragColor = vec4(uColor, band * band * edge * uStrength);
  }`;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w06;
  const P = C.phyllo;
  const group = new THREE.Group();
  group.name = 'work_m06';
  const rand = mulberry32(C.seed);
  const rnd = (a, b) => a + rand() * (b - a);

  const [crowdSrc, ...heroSrc] = await Promise.all([
    ctx.loadGLB('models/m06_sunflower.glb'),
    ctx.loadGLB('models/m06_sunflower.glb'),
    ctx.loadGLB('models/m06_sunflower.glb'),
  ]);
  /** glb → { stalk(머리 뗀 줄기 root), head } — 머리는 따로 움직이고 크기도 따로 */
  function split(root) {
    const stalk = part(root, 'm06_sunflower');
    const head = part(root, 'm06_sunflower_head');
    head.parent.remove(head);
    head.position.set(0, 0, 0);
    head.updateMatrixWorld(true);
    stalk.position.set(0, 0, 0);
    stalk.updateMatrixWorld(true);
    return { stalk, head };
  }

  // ---------- 좌표 ----------
  const S = ctx.sector;
  const MID = (S.innerR + S.outerR) / 2;
  const HALF = S.span / 2;
  const heroMid = new THREE.Vector3(
    (C.heroes[0][0] + C.heroes[1][0]) / 2, 0, (C.heroes[0][1] + C.heroes[1][1]) / 2,
  );
  /** 마당 쪽(0) → 바깥 호(1) */
  const depth01 = (x, z) => clamp01((Math.hypot(x, MID - z) - S.innerR) / (S.outerR - S.innerR));
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  const compose = (x, y, z, rx, ry, sx, sy, sz) => _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, 'YXZ')), _s.set(sx, sy, sz));

  // ---------- 배경 해바라기 무리 (Poisson Disk) ----------
  const W = C.crowd;
  const sampler = new PoissonSampler({
    minDist: W.minDist,
    bounds: { minX: -S.outerR * Math.sin(HALF), maxX: S.outerR * Math.sin(HALF), minZ: MID - S.outerR, maxZ: MID - S.innerR * Math.cos(HALF) },
    contains: (x, z) => {
      if (!S.contains(x, z)) return false;
      const r = Math.hypot(x, MID - z);
      if (r < S.innerR + W.edge || r > S.outerR - W.edge) return false;
      if (Math.abs(Math.atan2(x, MID - z)) > HALF - W.edge / r) return false;   // 옆 흙길
      return C.heroes.every(([hx, hz]) => Math.hypot(x - hx, z - hz) > W.heroClear);
    },
    seed: C.seed,
  });
  const pts = sampler.fill({ maxPoints: W.maxCount });
  const crowd = [];
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i]; const z = pts[i + 1];
    const s = THREE.MathUtils.lerp(W.sNear, W.sFar, depth01(x, z)) * rnd(0.88, 1.1);
    crowd.push({
      x, z, s, yaw0: rnd(-W.yawJitter, W.yawJitter), stalkYaw: rnd(0, 6.283),
      toHero: Math.atan2(heroMid.x - x, heroMid.z - z), ph: rnd(0, 6.283),
    });
  }
  const crowdBound = new THREE.Sphere(new THREE.Vector3(0, 2, 0), MID + 10);
  const cs = split(crowdSrc);
  const stalkInst = instancedParts(THREE, cs.stalk, crowd.length, crowdBound);
  const headInst = instancedParts(THREE, cs.head, crowd.length, crowdBound);
  // 배경 꽃판 = 작은 나선 텍스처 (같은 Phyllotaxis, 정적)
  const diskTex = (() => {
    const N = 128;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const g = cv.getContext('2d');
    g.fillStyle = P.brown;
    g.beginPath(); g.arc(N / 2, N / 2, N / 2, 0, Math.PI * 2); g.fill();
    const c = (N / 2 - 3) / Math.sqrt(W.seedDots);
    for (let n = 1; n <= W.seedDots; n++) {
      const a = n * THREE.MathUtils.degToRad(P.angle);
      const r = c * Math.sqrt(n);
      g.fillStyle = n > W.seedDots * 0.8 ? '#7A4A22' : P.dark;
      g.beginPath(); g.arc(N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r, c * 0.55, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const diskFace = new THREE.InstancedMesh(
    new THREE.CircleGeometry(C.diskR * 0.98, 20).translate(0, 0, C.diskT + 0.008),
    new THREE.MeshStandardMaterial({ map: diskTex, roughness: 1 }),
    crowd.length,
  );
  diskFace.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  diskFace.boundingSphere = crowdBound.clone();
  const headMeshes = [...headInst.meshes, diskFace];
  for (const im of [...stalkInst.meshes, ...headMeshes]) { im.castShadow = false; im.receiveShadow = false; group.add(im); }
  for (let i = 0; i < crowd.length; i++) {
    const f = crowd[i];
    stalkInst.set(i, compose(f.x, 0, f.z, 0, f.stalkYaw, f.s, f.s, f.s));
  }
  stalkInst.commit();

  // ---------- 주인공 두 송이 ----------
  const heroes = C.heroes.map(([x, z, yaw], k) => {
    const { stalk, head } = split(heroSrc[k]);
    ownMaterials(stalk); ownMaterials(head);
    stalk.position.set(x, 0, z);
    stalk.rotation.y = yaw + 1.1 * k;
    stalk.scale.fromArray(C.heroStalk);
    const pivot = new THREE.Object3D();
    pivot.position.set(x, C.stemH * C.heroStalk[1], z);
    head.scale.setScalar(C.heroHead);
    pivot.add(head);
    group.add(stalk, pivot);
    for (const o of [stalk, head]) o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    // 씨앗 (Phyllotaxis) — 머리 자식이라 함께 숙임. 단위 = glb (머리 배율이 곱해짐)
    const cGold = (C.diskR * P.fillR) / Math.sqrt(P.max);
    const seedMat = new THREE.MeshStandardMaterial({ roughness: 0.75, color: '#FFFFFF', emissive: new THREE.Color(P.sparkle), emissiveIntensity: 0 });
    const seeds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), seedMat, P.max);
    seeds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const brown0 = new THREE.Color(P.brown);
    for (let i = 0; i < P.max; i++) seeds.setColorAt(i, brown0);
    seeds.count = 0;
    seeds.castShadow = false;
    seeds.frustumCulled = false;   // count가 바뀌어 경계 구가 낡음
    head.add(seeds);
    const petals = materialsByName(head).m06_petal;
    return { x, z, yaw, stalk, pivot, head, seeds, seedMat, c: cGold, petals, toGroup: new THREE.Matrix4(), normal: new THREE.Vector3() };
  });
  for (const h of heroes) if (h.petals) { h.petals.emissive = new THREE.Color(P.hot); h.petals.emissiveIntensity = 0; }
  // 레이캐스트는 직접 (main이 인스턴스 수백 개를 돌지 않게)
  group.traverse((o) => { if (o.isMesh || o.isPoints) o.raycast = () => {}; });

  // ---------- 씨앗 채우기 ----------
  let nSeeds = 0;            // 꽃판 하나에 찬 알 (두 송이 같음, 소수)
  let shown = 0;             // 행렬을 쓴 알 수
  let done = false;
  const golden = THREE.MathUtils.degToRad(P.angle);
  const brown = new THREE.Color(P.brown);
  const darkC = new THREE.Color(P.dark);
  const hotC = new THREE.Color(P.hot);
  const _col = new THREE.Color();
  const seedSize = (i) => (0.75 + 0.35 * Math.sqrt(i / P.max));   // 바깥 씨앗이 조금 큼
  function seedMatrix(h, i, pop) {
    const a = i * golden;
    const r = h.c * Math.sqrt(i + 0.5);
    const s = h.c * P.seedSize * seedSize(i) * pop;
    return _m.compose(_p.set(Math.cos(a) * r, Math.sin(a) * r, C.diskT + s * 0.4), _q.identity(), _s.set(s, s, s * 0.55));
  }
  /** 새 알 쓰기 + 막 돋는 알 크기 갱신 */
  function writeSeeds(rate) {
    const target = Math.floor(nSeeds);
    const popN = Math.ceil(Math.max(rate, 1) * P.popDur);
    const from = Math.max(0, Math.min(shown, target - popN));
    for (const h of heroes) {
      for (let i = from; i < target; i++) {
        const pop = clamp01((nSeeds - i) / Math.max(1, rate * P.popDur));
        h.seeds.setMatrixAt(i, seedMatrix(h, i, 0.2 + 0.8 * pop));
      }
      h.seeds.count = target;
      h.seeds.instanceMatrix.needsUpdate = true;
    }
    shown = target;
  }
  let lastTint = -1;
  function tintSeeds(heat) {
    // 열이 오르면 최근 hotBand개 알이 주황 테두리 (CPU 색 갱신은 열이 바뀔 때만)
    const key = Math.round(heat * 40) * 10000 + Math.floor(nSeeds / 8);
    if (key === lastTint) return;
    lastTint = key;
    const n = Math.floor(nSeeds);
    for (const h of heroes) {
      for (let i = 0; i < n; i++) {
        _col.copy(i % 3 === 0 ? darkC : brown);
        const k = clamp01(1 - (n - i) / P.hotBand) * heat;
        if (k > 0) _col.lerp(hotC, k);
        h.seeds.setColorAt(i, _col);
      }
      if (h.seeds.instanceColor) h.seeds.instanceColor.needsUpdate = true;
    }
  }

  // ---------- 입자 (Particle System) ----------
  const Q = C.particles;
  const qPos = new Float32Array(Q.count * 3).fill(-100);
  const qVel = new Float32Array(Q.count * 3);
  const qCol = new Float32Array(Q.count * 3);
  const qBase = new Float32Array(Q.count * 3);
  const qLife = new Float32Array(Q.count);
  const qMax = new Float32Array(Q.count).fill(1);
  const qGeo = new THREE.BufferGeometry();
  qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3));
  qGeo.setAttribute('color', new THREE.BufferAttribute(qCol, 3));
  const qMat = additiveMaterial(THREE, 'PointsMaterial', { color: '#FFFFFF', size: Q.size, map: glowTexture(THREE) });
  qMat.vertexColors = true;
  const points = new THREE.Points(qGeo, qMat);
  points.frustumCulled = false;
  points.raycast = () => {};
  group.add(points);
  const pollenC = new THREE.Color(Q.pollen);
  const heatC = new THREE.Color(Q.heat);
  let qNext = 0;
  let qAcc = 0;
  let qAlive = 0;
  const _v = new THREE.Vector3();
  function emit(h) {
    const i = qNext; qNext = (qNext + 1) % Q.count;
    // 꽃판 위 찬 자리 중 하나 (아직 비었으면 가운데 근처)
    const n = Math.max(30, Math.floor(nSeeds));
    const k = Math.floor(rand() * n);
    const a = k * golden;
    const r = h.c * Math.sqrt(k + 0.5);
    _v.set(Math.cos(a) * r, Math.sin(a) * r, C.diskT + 0.02).applyMatrix4(h.toGroup);
    qPos.set([_v.x, _v.y, _v.z], i * 3);
    const sp = Q.speed * rnd(0.5, 1.2);
    qVel[i * 3] = h.normal.x * sp + rnd(-1, 1) * Q.spread;
    qVel[i * 3 + 1] = h.normal.y * sp + rnd(0, 1) * Q.spread;
    qVel[i * 3 + 2] = h.normal.z * sp + rnd(-1, 1) * Q.spread;
    const col = rand() < Q.heatShare * (0.5 + heat) ? heatC : pollenC;
    qBase.set([col.r, col.g, col.b], i * 3);
    qMax[i] = qLife[i] = Q.life * rnd(0.6, 1);
    qAlive = Q.life;
  }
  function stepParticles(dt, rate) {
    qAcc += rate * dt;
    while (qAcc >= 1) { qAcc -= 1; emit(heroes[qNext % 2]); }
    if (qAlive <= 0) return;
    qAlive -= dt;
    const drag = Math.exp(-Q.drag * dt);
    for (let i = 0; i < Q.count; i++) {
      if (qLife[i] <= 0) continue;
      qLife[i] -= dt;
      if (qLife[i] <= 0) { qPos[i * 3 + 1] = -100; qCol.fill(0, i * 3, i * 3 + 3); continue; }
      qVel[i * 3 + 1] += Q.lift * dt;   // 음의 중력: 열기에 떠오름
      for (let k = 0; k < 3; k++) { qVel[i * 3 + k] *= drag; qPos[i * 3 + k] += qVel[i * 3 + k] * dt; }
      const f = Math.sin(Math.PI * (qLife[i] / qMax[i]));   // 가산 혼합: 검정 = 안 보임 → 나타났다 사라짐
      for (let k = 0; k < 3; k++) qCol[i * 3 + k] = qBase[i * 3 + k] * f;
    }
    qGeo.attributes.position.needsUpdate = true;
    qGeo.attributes.color.needsUpdate = true;
  }

  // ---------- 아지랑이 (작품 고유 판) ----------
  const shimmerMat = new THREE.ShaderMaterial({
    vertexShader: SHIMMER_VS, fragmentShader: SHIMMER_FS, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: C.shimmer.base }, uColor: { value: new THREE.Color(C.shimmer.color) } },
  });
  const shimmers = C.shimmer.planes.map(([x, y, z, w, hgt]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt, 8, 12), shimmerMat);
    m.position.set(x, y, z);
    m.raycast = () => {};
    m.renderOrder = 2;
    m.visible = false;
    group.add(m);
    return m;
  });

  // ---------- 상태 ----------
  let heat = 0;
  let holding = false;
  let viewing = false;
  let closed = false;        // 이번 FIELD에서 가까이 봤나
  let night = 0;             // >0 = 짧은 밤 남은 시간
  let bow = 0;               // 밤 고개 숙임 0..1
  let doneBow = 0;
  let hintT = 0;
  let lastSky = -1;
  const skyNight = { top: new THREE.Color(), bottom: new THREE.Color(), sunElev: 0, sunIntensity: 1, weight: 0 };
  const N = C.night;
  const nTop = new THREE.Color(N.top); const nBot = new THREE.Color(N.bottom);
  const dTop = new THREE.Color(N.dawnTop); const dBot = new THREE.Color(N.dawnBottom);
  const white = new THREE.Color(C.sky.bottom);

  const hintBase = ctx.info.hint.replace(/[.。]\s*$/, '');
  function hint() {
    if (night > 0) ctx.ui.setHint('1.5시간 자고 일어나는 중…');
    else if (done) ctx.ui.setHint(`${hintBase} (꽃판 가득)`);
    else ctx.ui.setHint(`${hintBase} (열기 ${Math.round(heat * 100)}%)`);
  }
  function release() {
    if (!holding) return;
    holding = false;
    if (!viewing) ctx.orbit(true);
  }
  function startNight() {
    release();
    night = C.nightDur;
    for (let k = 0; k < Q.overheatBurst; k++) emit(heroes[k % 2]);
    hint();
  }
  /** 밤 진행 k(0..1) → 하늘 override: 밤으로 떨어졌다 새벽 → 원래 한낮 */
  function nightSky(k) {
    const fall = easeInOut(clamp01(k / 0.22));
    const dawn = easeInOut(clamp01((k - 0.45) / 0.3));
    const back = easeInOut(clamp01((k - 0.78) / 0.22));
    skyNight.top.copy(nTop).lerp(dTop, dawn);
    skyNight.bottom.copy(nBot).lerp(dBot, dawn);
    skyNight.sunElev = THREE.MathUtils.lerp(N.sunElev, N.dawnElev, dawn);
    skyNight.sunIntensity = THREE.MathUtils.lerp(N.sunIntensity, N.dawnIntensity, dawn);
    skyNight.weight = fall * (1 - back);
    return skyNight;
  }

  // ---------- 고개 (Trigonometric Wave + 돌림 + 숙임) ----------
  function poseHeads(t, swayOn) {
    const turn = C.turn * heat;
    const A = C.wave;
    const amp = swayOn ? A.amp + A.heatAmp * heat : 0;
    const nb = N.bow * bow;
    for (let i = 0; i < crowd.length; i++) {
      const f = crowd[i];
      const top = C.stemH * f.s;
      const wv = Math.sin(t * A.hz * 6.283 + f.x * A.k * 6.283 + f.z * A.k * 3.1 + f.ph * 0.3);
      let dy = f.toHero - f.yaw0;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const yaw = f.yaw0 + dy * turn + amp * 0.6 * wv;
      const pitch = W.pitch + nb + amp * Math.cos(t * A.hz * 5.1 + f.ph) * 0.5;
      const hs = f.s * W.headScale;
      const m = compose(f.x, top, f.z, pitch, yaw, hs, hs, hs);
      for (const im of headMeshes) im.setMatrixAt(i, m);
    }
    for (const im of headMeshes) im.instanceMatrix.needsUpdate = true;
    for (const h of heroes) {
      const wv = swayOn ? Math.sin(t * A.hz * 6.283 + h.x) * (A.amp * 0.4 + A.heatAmp * heat * 0.6) : 0;
      h.pivot.rotation.set(C.heroPitch + nb * 0.8 + doneBow + wv * 0.3, h.yaw + wv, 0, 'YXZ');
      h.pivot.updateMatrix();
      h.head.updateMatrix();
      h.toGroup.multiplyMatrices(h.pivot.matrix, h.head.matrix);
      h.normal.set(0, 0, 1).applyQuaternion(h.pivot.quaternion);
    }
  }

  // ---------- 고르기 (광선 ↔ 꽃 머리 구·줄기 선분) ----------
  const _inv = new THREE.Matrix4();
  const _ray = new THREE.Ray();
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const headR = 0.52 * C.heroHead;
  function hitsHero(ev) {
    group.updateWorldMatrix(true, false);
    _ray.copy(ev.ray).applyMatrix4(_inv.copy(group.matrixWorld).invert());
    return heroes.some((h) => _ray.distanceSqToPoint(h.pivot.position) < headR * headR
      || _ray.distanceSqToSegment(_a.set(h.x, 0, h.z), _b.copy(h.pivot.position)) < 0.8 * 0.8);
  }

  poseHeads(0, false);

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') {
        for (const m of shimmers) m.visible = false;
        return;   // 멀리: 지금 모습 그대로
      }
      const field = state === 'field';
      let rate = 0;
      if (night > 0) {
        night -= dt;
        const k = 1 - Math.max(0, night) / C.nightDur;
        bow = Math.sin(Math.PI * Math.min(1, k * 1.15));   // 숙였다가 해와 함께 듦
        heat = Math.max(0, heat - dt / (C.nightDur * 0.5));
        if (field) ctx.sky.override(nightSky(k));
        if (night <= 0) {
          night = 0; bow = 0; lastSky = -1;
          ctx.ui.stamp();   // 첫 짧은 밤이 끝나면 도장 (두 번째부터는 false)
          if (field) hint();
        }
      } else if (field && holding) {
        if (!done) {
          rate = P.rate;
          heat = Math.min(1, heat + dt / C.heatTime);
          if (heat >= 1) startNight();
        }
      } else {
        heat = Math.max(0, heat - dt / C.coolTime);
        if (state === 'focus' && nSeeds < P.focusMax) rate = P.focusRate;   // 미리보기: 꽃판이 느리게 조금
      }
      if (rate > 0 && !done) {
        nSeeds = Math.min(P.max, nSeeds + rate * dt);
        if (nSeeds >= P.max) { done = true; hint(); }
      }
      if (rate > 0 || shown < Math.floor(nSeeds)) writeSeeds(rate);
      tintSeeds(heat);
      doneBow = damp(doneBow, done ? P.doneBow : 0, 1.5, dt);
      const sparkle = done ? (holding ? 0.9 : 0.35) * (0.5 + 0.5 * Math.sin(t * P.sparkleHz * 6.283)) : 0;
      for (const h of heroes) {
        h.seedMat.emissiveIntensity = sparkle;
        if (h.petals) h.petals.emissiveIntensity = 0.35 * heat * heat;
      }
      poseHeads(t, true);

      // 입자: 누르는 세기(누르는 중) × 열, 과열 근처 폭주. 완성 뒤 누르면 반짝임 + 꽃가루만
      let emitRate = 0;
      if (field && holding) emitRate = Q.rate * (0.3 + heat) * (heat > Q.burstHeat ? Q.burst : 1);
      else if (state === 'focus' && rate > 0) emitRate = Q.rate * 0.06;
      stepParticles(dt, emitRate);

      for (const m of shimmers) m.visible = true;
      shimmerMat.uniforms.uTime.value = t * C.shimmer.speed;
      shimmerMat.uniforms.uStrength.value = C.shimmer.base + C.shimmer.hot * heat;
      if (!field) return;
      if (night <= 0) {
        const w = Math.round(heat * 20) / 20;
        if (w !== lastSky) { lastSky = w; ctx.sky.override(w > 0 ? { bottom: white, weight: C.sky.weight * w } : null); }
      }
      hintT += dt;
      if (hintT >= C.hintEvery) { hintT = 0; if (night <= 0 && !done && (holding || heat > 0)) hint(); }
    },
    onEnter() { lastSky = -1; closed = false; hint(); },
    onExit() {
      // 궤도 카메라·하늘은 main이 되돌림 → 상태만
      holding = false;
      viewing = false;
      lastSky = -1;
    },
    onPointer(ev) {
      if (ev.type === 'down' && ev.button === 0 && night <= 0 && hitsHero(ev)) {
        holding = true;
        ctx.orbit(false);   // 누르는 동안 드래그가 카메라를 돌리지 않게
        if (!closed) {
          // 첫 누름: 두 송이 가까이 (꽃판 나선이 읽히게). 끝나면 아직 누르고 있지 않을 때만 궤도 복구
          closed = true;
          viewing = true;
          const top = C.stemH * C.heroStalk[1];
          ctx.view({ target: [heroMid.x, top, heroMid.z], distance: C.closeView.distance, height: C.closeView.height, dur: C.closeView.dur })
            .then(() => { viewing = false; if (!holding) ctx.orbit(true); });
        }
      } else if (ev.type === 'up') {
        release();
      }
    },
    dispose() {
      disposeTree(group);
      diskTex.dispose();
      for (const im of [...stalkInst.meshes, ...headMeshes, ...heroes.map((h) => h.seeds)]) im.dispose();
    },
  };
}
