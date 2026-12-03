// 5월 인내의 시간 — 김매기·가뭄. 설계 = .claude/skills/design-works/m05.md (§배치 2 퀄업)
// 밭 전체(부채꼴 15~160 m)를 격자로 덮는다. 칸마다 작물 2줄·잡초·모래 알(미룬 일).
//  보조 Cellular Automata(#10): 잡초가 일정 주기로 이웃 칸으로 번짐 (이웃 잡초 ≥ caBirth → 확률 caP). 상한 = 한계
//  주   Abelian Sandpile(#36): 우클릭 미루기 = 그 칸 +1 → 값 ≥ 4면 무너져 이웃 4칸에 1씩, 연쇄(물결마다 한 번).
//       더미가 지나간 칸은 흙더미(높이 = 값)로 작물을 덮고, 지면에 값별 색 무늬가 남는다.
//  좌클릭 = 급한(붉은 꽃) 잡초만 뽑힘, 보통 잡초는 흔들리기만. 급한 잡초 n개 → 도장. 출처: 수업 갤러리 9 「시선의 무게」.
// 상태별 비용: idle = 갱신 0 · focus = CA 느리게 + 가끔 저절로 미룸 · field = 인터랙션.
import { instancedParts, disposeTree, damp, easeOutCubic, clamp01, glowTexture } from './_lib_d.js';
import { mulberry32 } from '../src/algo/noise.js';

export const month = 5;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w05;
  const G = C.grid;
  const group = new THREE.Group();
  group.name = 'work_m05';
  const rand = mulberry32(C.seed);
  const rnd = (a, b) => a + rand() * (b - a);

  const [cropSrc, weedSrc, urgentSrc] = await Promise.all([
    ctx.loadGLB('models/m05_crop.glb'),
    ctx.loadGLB('models/m05_weed.glb'),
    ctx.loadGLB('models/m05_weed_urgent.glb'),
  ]);

  // ---------- 부채꼴 격자 (작품 로컬: 마당 중심 = (0, 0, MID), +Z = 마당 쪽) ----------
  const S = ctx.sector;
  const MID = (S.innerR + S.outerR) / 2;
  const R0 = S.innerR + G.inGap;
  const R1 = S.outerR - G.outGap;
  const HALF = S.span / 2;
  const NR = G.nr;
  const NA = G.na;
  const N = NR * NA;
  /** (u 각 방향, v 반지름 방향) ∈ [0,1]² → 로컬 [x, z, φ, r]. 옆 여백은 흙길처럼 폭이 일정 (각 = gap / r) */
  function uvToLocal(u, v, out = []) {
    const r = R0 + v * (R1 - R0);
    const phi = (u - 0.5) * 2 * (HALF - G.sideGap / r);
    out[0] = r * Math.sin(phi); out[1] = MID - r * Math.cos(phi); out[2] = phi; out[3] = r;
    return out;
  }
  /** 로컬 (x, z) → 칸 번호 (밖이면 -1) */
  function cellAt(x, z) {
    const dz = MID - z;
    const r = Math.hypot(x, dz);
    const v = (r - R0) / (R1 - R0);
    const u = Math.atan2(x, dz) / (2 * (HALF - G.sideGap / r)) + 0.5;
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return -1;
    return Math.floor(v * NR) * NA + Math.floor(u * NA);
  }

  const cells = [];
  for (let ir = 0; ir < NR; ir++) {
    for (let ia = 0; ia < NA; ia++) {
      const [x, z, phi, r] = uvToLocal((ia + 0.5) / NA, (ir + 0.5) / NR);
      const arc = r * 2 * (HALF - G.sideGap / r) / NA;   // 칸 접선 폭 (m)
      const dr = (R1 - R0) / NR;
      cells.push({
        i: cells.length, ir, ia, x, z, phi, arc, dr,
        size: Math.min(1, Math.max(0.45, arc / 4)),       // 안쪽 칸은 작아서 잡초도 작게
        sand: 0, touched: false, h: 0, cover: 0,
        weed: 0, wState: null, wT: 0, wSeed: rand() * 1000,
        clumpOff: Array.from({ length: C.clumps }, () => [rnd(-0.3, 0.3), rnd(-0.22, 0.22), rnd(0, 6.283), rnd(0.85, 1.15)]),
        crops: [],
      });
    }
  }
  const nb4 = cells.map(({ ir, ia }) => [[ir - 1, ia], [ir + 1, ia], [ir, ia - 1], [ir, ia + 1]]
    .map(([r, a]) => (r >= 0 && r < NR && a >= 0 && a < NA ? r * NA + a : -1)));   // -1 = 밭 밖으로 떨어짐
  const nb8 = cells.map(({ ir, ia }) => {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) for (let da = -1; da <= 1; da++) {
      const r = ir + dr; const a = ia + da;
      if ((dr || da) && r >= 0 && r < NR && a >= 0 && a < NA) out.push(r * NA + a);
    }
    return out;
  });

  // ---------- 지면 무늬 (DataTexture: 이랑 줄·칸 경계·숨은 부담·무너진 자국) ----------
  const TX = C.tex;
  const TW = NA * TX;
  const TH = NR * TX;
  const texData = new Uint8Array(TW * TH * 4);
  const tex = new THREE.DataTexture(texData, TW, TH, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  const soil = new THREE.Color(C.soil);
  const soilDark = new THREE.Color(C.soilDark);
  const pileCols = C.pileColors.map((c) => new THREE.Color(c));
  const _col = new THREE.Color();
  const furrowRows = C.cropRows.map((f) => Math.floor(f * TX));
  function paintCell(c) {
    const noise = mulberry32(c.i * 7 + 3);
    for (let ty = 0; ty < TX; ty++) {
      for (let tx = 0; tx < TX; tx++) {
        const edge = tx === 0 || ty === 0;
        if (c.touched) {
          _col.copy(pileCols[Math.min(3, c.sand)]);
          if (edge) _col.multiplyScalar(1 - C.gridLine * 0.6);
        } else {
          _col.copy(soil);
          if (furrowRows.includes(ty)) _col.lerp(soilDark, C.furrow * 2);
          else if (furrowRows.some((f) => Math.abs(f - ty) === 1)) _col.lerp(soilDark, C.furrow * 0.6);
          _col.lerp(soilDark, C.loadTint * c.sand);   // 숨은 부담: 값이 클수록 살짝 어둡게
          if (edge) _col.multiplyScalar(1 - C.gridLine);
        }
        _col.multiplyScalar(0.94 + noise() * 0.1);
        const k = ((c.ir * TX + ty) * TW + c.ia * TX + tx) * 4;
        texData[k] = Math.min(255, _col.r * 255);
        texData[k + 1] = Math.min(255, _col.g * 255);
        texData[k + 2] = Math.min(255, _col.b * 255);
        texData[k + 3] = 255;
      }
    }
    tex.needsUpdate = true;
  }

  const ground = (() => {
    const SU = 32; const SV = 48;
    const pos = []; const uv = []; const idx = []; const p = [];
    for (let j = 0; j <= SV; j++) {
      for (let i = 0; i <= SU; i++) {
        uvToLocal(i / SU, j / SV, p);
        pos.push(p[0], 0.04, p[1]); uv.push(i / SU, j / SV);
      }
    }
    for (let j = 0; j < SV; j++) {
      for (let i = 0; i < SU; i++) {
        const a = j * (SU + 1) + i; const b = a + 1; const c = a + SU + 1; const d = c + 1;
        idx.push(a, b, c, b, d, c);   // 위(+Y)를 보게
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: tex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    });
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.name = 'm05_grid';
    return m;
  })();
  group.add(ground);

  // ---------- 인스턴스: 흙더미·작물·잡초 ----------
  const bound = new THREE.Sphere(new THREE.Vector3(0, 2, 0), MID + 10);
  // 흙더미 = 완만한 모래 더미 단면을 돌린 것 (반지름 1, 높이 1 — 인스턴스 크기로 칸에 맞춤)
  const moundGeo = new THREE.LatheGeometry(
    [[0, 1], [0.22, 0.95], [0.5, 0.7], [0.78, 0.32], [1, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 12,
  );
  const mounds = new THREE.InstancedMesh(moundGeo, new THREE.MeshStandardMaterial({ roughness: 1, color: '#FFFFFF' }), N);
  mounds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mounds.castShadow = true;
  mounds.receiveShadow = true;
  mounds.boundingSphere = bound.clone();
  mounds.name = 'm05_mounds';
  const pileTint = C.pileTint.map((c) => new THREE.Color(c));
  for (let i = 0; i < N; i++) { mounds.setColorAt(i, pileTint[0]); }
  mounds.count = 0;   // 더미가 지나간 칸만 차례로 자리를 받음 (안 쓰는 인스턴스는 그리지 않게)
  let moundN = 0;
  group.add(mounds);

  let cropCount = 0;
  for (const c of cells) {
    for (const fv of C.cropRows) {
      const v = (c.ir + fv) / NR;
      const n = Math.max(1, Math.round(c.arc / C.cropStep));
      for (let k = 0; k < n; k++) {
        const u = (c.ia + (k + 0.5) / n) / NA;
        const [x, z] = uvToLocal(u, v);
        c.crops.push({ slot: cropCount++, x, z, yaw: rnd(0, 6.283), s: C.cropScale * c.size * rnd(0.85, 1.1) });
      }
    }
  }
  const cropInst = instancedParts(THREE, cropSrc, cropCount, bound);
  const pools = {
    1: instancedParts(THREE, weedSrc, N * C.clumps, bound),
    2: instancedParts(THREE, urgentSrc, N * C.clumps, bound),
  };
  for (const p of [cropInst, pools[1], pools[2]]) {
    for (const im of p.meshes) im.castShadow = false;   // 이 거리에서 안 보이는 그림자 — 그림자 패스 비용만 큼
    group.add(...p.meshes);
  }
  for (const im of [...pools[1].meshes, ...pools[2].meshes]) im.count = 0;   // 잡초는 앞에서부터 빽빽이 채워 그림
  // 클릭 판정은 광선·격자 계산으로 직접 (main의 레이캐스트가 인스턴스 수천 개를 돌지 않게)
  group.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });

  // ---------- 흙먼지 (무너질 때) ----------
  const D = C.dust;
  const dPos = new Float32Array(D.count * 3).fill(-100);
  const dVel = new Float32Array(D.count * 3);
  const dLife = new Float32Array(D.count);
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({
    color: D.color, size: D.size, map: glowTexture(THREE), transparent: true, opacity: D.opacity, depthWrite: false,
  }));
  dust.frustumCulled = false;
  dust.raycast = () => {};
  group.add(dust);
  let dNext = 0;
  let dAlive = 0;
  function puff(c) {
    for (let k = 0; k < D.perTopple; k++) {
      const i = dNext; dNext = (dNext + 1) % D.count;
      dPos.set([c.x + rnd(-0.3, 0.3) * c.arc, c.h + 0.3, c.z + rnd(-0.3, 0.3) * c.dr], i * 3);
      const a = rnd(0, 6.283);
      dVel.set([Math.cos(a) * D.speed, D.speed * rnd(0.3, 0.9), Math.sin(a) * D.speed], i * 3);
      dLife[i] = D.life * rnd(0.6, 1);
    }
    dAlive = D.life;
  }
  function stepDust(dt) {
    if (dAlive <= 0) return;
    dAlive -= dt;
    for (let i = 0; i < D.count; i++) {
      if (dLife[i] <= 0) continue;
      dLife[i] -= dt;
      if (dLife[i] <= 0) { dPos[i * 3 + 1] = -100; continue; }
      const drag = Math.exp(-2.5 * dt);
      for (let k = 0; k < 3; k++) { dVel[i * 3 + k] *= drag; dPos[i * 3 + k] += dVel[i * 3 + k] * dt; }
    }
    dGeo.attributes.position.needsUpdate = true;
  }

  // ---------- 행렬 ----------
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  function compose(x, y, z, rx, ry, rz, sx, sy, sz) {
    return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
  }
  const dirtyPools = new Set();

  /** 칸 하나의 흙더미·작물 행렬을 지금 상태로 (잡초는 renderWeeds) */
  function renderCell(c) {
    // 흙더미: 칸 모양으로 완만한 더미, 높이 = 값 × grainH
    if (c.touched) {
      const h = Math.max(c.h, 0.001);
      mounds.setMatrixAt(c.mSlot, compose(c.x, 0.02, c.z, 0, -c.phi, 0, c.arc * C.moundFoot * (h > 0.02 ? 1 : 0), h, c.dr * C.moundFoot));
      mounds.setColorAt(c.mSlot, pileTint[Math.min(3, c.sand)]);
      mounds.instanceColor.needsUpdate = true;
      mounds.instanceMatrix.needsUpdate = true;
    }
    // 작물: 더미가 지나간 칸은 묻힘 (작아지고 기울어 가라앉음)
    const k = c.cover;
    for (const p of c.crops) {
      cropInst.set(p.slot, compose(p.x, -0.12 * k * p.s, p.z, 0.5 * k, p.yaw, 0, p.s * (1 - 0.8 * k), p.s * (1 - 0.85 * k), p.s * (1 - 0.8 * k)));
    }
    dirtyPools.add(cropInst);
  }
  /** 잡초: 칸 하나 = 포기 clumps개, 더미 꼭대기 위에. 보이는 것만 앞에서부터 빽빽이 (≤ 상한 × clumps) */
  function renderWeeds(t) {
    const used = { 1: 0, 2: 0 };
    for (const c of cells) {
      const type = c.weed || ((c.wState === 'pull' || c.wState === 'defer') ? c.wType : 0);
      if (!type) continue;
      const pool = pools[type];
      for (let j = 0; j < C.clumps; j++) {
        const [ou, ov, yaw0, sk] = c.clumpOff[j];
        const base = (type === 2 ? C.urgentScale : C.weedScale);
        let s = (base[0] + (base[1] - base[0]) * ((c.wSeed * (j + 1)) % 1)) * c.size * sk;
        let y = c.h * 0.9;
        let rx = 0; let rz = 0; let yaw = yaw0;
        const x = c.x + Math.cos(c.phi) * ou * c.arc - Math.sin(c.phi) * ov * c.dr;
        const z = c.z - Math.sin(c.phi) * ou * c.arc - Math.cos(c.phi) * ov * c.dr;
        switch (c.wState) {
          case 'grow': s *= easeOutCubic(clamp01(c.wT / C.growDur)); break;
          case 'shake': { const q = clamp01(c.wT / C.shakeDur); rz = Math.sin(c.wT * 38 + j) * C.shakeAmp * (1 - q); break; }
          case 'pull': { const q = clamp01(c.wT / C.pullDur); y += C.pullHeight * easeOutCubic(q); yaw += q * 4; s *= 1 - q * q; break; }
          case 'defer': { const q = clamp01(c.wT / C.deferDur); rx = 1.3 * easeOutCubic(q); y -= q * 1.2; s *= 1 - q; break; }
          default: rz = Math.sin(t * 1.3 + c.wSeed + j) * 0.04; break;
        }
        pool.set(used[type]++, compose(x, y, z, rx, yaw, rz, s, s, s));
      }
    }
    for (const type of [1, 2]) {
      for (const im of pools[type].meshes) im.count = used[type];
      dirtyPools.add(pools[type]);
    }
  }
  function commit() {
    for (const p of dirtyPools) p.commit();
    dirtyPools.clear();
  }

  // ---------- 잡초 (CA) ----------
  let weedCount = 0;
  let pulled = 0;
  let deferred = 0;
  let topples = 0;
  const active = new Set();   // 움직이는 칸 (연출·더미·가려짐 감쇠 중)
  function setWeed(c, type, grown) {
    if (type && !c.weed) weedCount++;
    if (!type && c.weed) weedCount--;
    c.weed = type;
    c.wState = type && !grown ? 'grow' : null;
    c.wT = 0;
    active.add(c);
  }
  function caStep() {
    const births = [];
    for (const c of cells) {
      if (c.weed) continue;
      let n = 0;
      for (const j of nb8[c.i]) if (cells[j].weed) n++;
      if (rand() < (n >= C.caBirth ? C.caP : C.caSeed)) births.push(c);
    }
    for (const c of births) {
      if (weedCount >= C.maxWeeds) break;   // 한계: 더 돋지 않음
      setWeed(c, rand() < C.urgentRatio ? 2 : 1, false);
    }
  }

  // ---------- 모래 더미 (Abelian Sandpile) ----------
  let unstable = false;
  let waveT = 0;
  /** 더미가 처음 지나간 칸 → 흙더미 인스턴스 자리 */
  function touch(c) {
    if (c.touched) return;
    c.touched = true;
    c.mSlot = moundN++;
    mounds.count = moundN;
  }
  function addGrain(c) {
    c.sand++;
    touch(c);
    paintCell(c);
    active.add(c);
    if (c.sand >= C.topple) unstable = true;
  }
  /** 한 물결: 지금 ≥ topple인 칸이 모두 한 번씩 무너짐 (순서 무관 = Abelian) */
  function wave() {
    const fall = cells.filter((c) => c.sand >= C.topple);
    if (!fall.length) { unstable = false; return; }
    for (const c of fall) {
      c.sand -= C.topple;
      topples++;
      for (const j of nb4[c.i]) {
        if (j < 0) continue;   // 밭 밖으로 떨어진 알은 사라짐
        const o = cells[j];
        o.sand++;
        touch(o);
        active.add(o);
      }
      active.add(c);
      puff(c);
    }
    const repaint = new Set(fall);
    for (const c of fall) for (const j of nb4[c.i]) if (j >= 0) repaint.add(cells[j]);
    for (const c of repaint) paintCell(c);
    unstable = cells.some((c) => c.sand >= C.topple);
  }
  /** 처음 부담: 무작위 칸에 알을 떨어뜨려 안정화 (자국 없음 — 보이지 않는 값) */
  function preload() {
    const total = Math.round(C.startLoad * N);
    for (let g = 0; g < total; g++) {
      cells[Math.floor(rand() * N)].sand++;
      let again = true;
      while (again) {
        again = false;
        for (const c of cells) {
          if (c.sand < C.topple) continue;
          again = true;
          c.sand -= C.topple;
          for (const j of nb4[c.i]) if (j >= 0) cells[j].sand++;
        }
      }
    }
  }

  function defer(c) {
    c.wType = c.weed;
    if (c.weed) weedCount--;
    c.weed = 0;
    c.wState = 'defer'; c.wT = 0;
    deferred++;
    addGrain(c);   // 미룬 일 = 그 칸에 모래 알 +1
  }
  function pull(c) {
    c.wType = c.weed;
    weedCount--;
    c.weed = 0;
    c.wState = 'pull'; c.wT = 0;
    active.add(c);
    pulled++;
    if (pulled === C.goal) ctx.ui.stamp();
  }
  function shake(c) { c.wState = 'shake'; c.wT = 0; active.add(c); }

  function hint() {
    ctx.ui.setHint(`${ctx.info.hint} 급한 잡초 ${Math.min(pulled, C.goal)} / ${C.goal} · 미룬 잡초 ${deferred}`);
  }

  // ---------- 고르기 ----------
  const _inv = new THREE.Matrix4();
  const _ray = new THREE.Ray();
  const _c = new THREE.Vector3();
  const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function localRay(ev) {
    group.updateWorldMatrix(true, false);
    return _ray.copy(ev.ray).applyMatrix4(_inv.copy(group.matrixWorld).invert());
  }
  /** 잡초 칸: 광선에서 가장 가까운 것 (가는 잎은 직접 맞히기 어려움) — 없으면 null */
  function pickWeed(ray) {
    let best = null;
    let bestD = Infinity;
    for (const c of cells) {
      if (!c.weed || c.wState === 'pull' || c.wState === 'defer') continue;
      const d = Math.sqrt(ray.distanceSqToPoint(_c.set(c.x, c.h + C.pickY * c.size, c.z)));
      const lim = Math.max(C.pickR * c.size, 0.8);
      if (d < lim && d / lim < bestD) { bestD = d / lim; best = c; }
    }
    if (best) return best;
    const p = ray.intersectPlane(_plane, _c);
    if (!p) return null;
    const i = cellAt(p.x, p.z);
    return i >= 0 && cells[i].weed ? cells[i] : null;
  }

  // ---------- 갱신 ----------
  function stepCells(dt) {
    for (const c of active) {
      const targetH = c.touched ? c.sand * C.grainH : 0;
      c.h = damp(c.h, targetH, C.moundRate, dt);
      c.cover = damp(c.cover, c.touched ? 1 : 0, C.coverRate, dt);
      let busy = Math.abs(c.h - targetH) > 0.005 || Math.abs(c.cover - (c.touched ? 1 : 0)) > 0.005;
      if (c.wState) {
        c.wT += dt;
        const dur = { grow: C.growDur, shake: C.shakeDur, pull: C.pullDur, defer: C.deferDur }[c.wState];
        if (c.wT >= dur) { c.wState = null; c.wType = 0; }
        else busy = true;
      }
      renderCell(c);
      if (!busy) active.delete(c);
    }
  }

  function simulate(dt, period) {
    caT += dt;
    if (caT >= period) { caT -= period; caStep(); }
    if (unstable) {
      waveT += dt;
      if (waveT >= C.waveDt) { waveT = 0; wave(); }
    } else waveT = 0;
  }

  function settleAll() {
    // 진행 중인 연출을 끝 상태로 (FIELD 이탈)
    for (const c of active) {
      c.h = c.touched ? c.sand * C.grainH : 0;
      c.cover = c.touched ? 1 : 0;
      c.wState = null; c.wType = 0;
      renderCell(c);
    }
    active.clear();
    renderWeeds(0);
    commit();
  }

  // ---------- 시작 상태 ----------
  let caT = 0;
  let focusT = 0;
  let focusDefers = 0;
  preload();
  for (const c of cells) paintCell(c);
  {
    const order = cells.slice().sort(() => rand() - 0.5);
    for (let k = 0; k < C.startWeeds; k++) setWeed(order[k], k < C.startUrgent ? 2 : 1, true);
  }
  for (const c of cells) renderCell(c);
  renderWeeds(0);
  active.clear();
  commit();

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;   // 멀리: 지금 모습 그대로 (행렬 유지)
      if (state === 'focus') {
        // 미리보기: 잡초가 CA로 느리게 번지고, 가끔 잡초 하나가 저절로 미뤄져 작은 무너짐
        simulate(dt, C.caFocusPeriod);
        focusT += dt;
        if (focusT >= C.focusDeferPeriod && focusDefers < C.focusDeferMax) {
          focusT = 0;
          const ws = cells.filter((c) => c.weed && !c.wState);
          if (ws.length) { defer(ws[Math.floor(rand() * ws.length)]); focusDefers++; }
        }
      } else {
        simulate(dt, C.caPeriod);
      }
      stepCells(dt);
      renderWeeds(t);
      stepDust(dt);
      commit();
    },
    onEnter() { hint(); caT = 0; },
    onExit() { settleAll(); },
    onPointer(ev) {
      if (ev.type !== 'down') return;
      const c = pickWeed(localRay(ev));
      if (!c) return;
      if (ev.button === 0) {
        if (c.weed === 2) pull(c);
        else shake(c);
      } else if (ev.button === 2) {
        defer(c);
      }
      hint();
    },
    dispose() {
      disposeTree(group);
      tex.dispose();
      for (const p of [cropInst, pools[1], pools[2]]) for (const im of p.meshes) im.dispose();
      mounds.dispose();
    },
  };
}
