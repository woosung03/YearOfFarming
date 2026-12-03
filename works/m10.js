// 10월 · 해탈 — 휴경. 설계 = .claude/skills/design-works/m10.md (§배치 2 퀄업)
// 멈춘 작업대(glb, 밭 안쪽 1/3) + 밭 곳곳 와이어프레임 상자 탑(늘어나는 개발·아트 에셋, 관람 중에만 쌓임).
// 길게 눌러 '놓아주기' 게이지가 차면 → 주 Boids(#28): 모든 상자가 에이전트가 되어 분리·정렬·응집으로 무리 지어
// 밭 위를 한 바퀴 돌다 하늘로 흩어짐(무너지지 않음, 격자 버킷 이웃 탐색).
// → 보조 Easing(#03): 바람·낙엽 속도가 smoothstep으로 0 가까이, 작업대 위 작은 빛 하나 → 도장.
import { rng, smooth, glowTexture, disposeTree } from './_lib_e.js';

export const month = 10;

// 단위 상자 모서리 12개 = 정점 24개 (-0.5..0.5)
const CORNERS = [0, 1, 1, 3, 3, 2, 2, 0, 4, 5, 5, 7, 7, 6, 6, 4, 0, 4, 1, 5, 2, 6, 3, 7];
const GAUGE_CELLS = 10;
const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w10;
  const T = W.tower;
  const Rl = W.release;
  const B = W.boids;
  const group = new THREE.Group();
  group.name = 'work_m10';
  const rand = rng(1010);

  // ---------- 멈춘 작업대 (초점, 밭 안쪽 1/3) ----------
  const bench = await ctx.loadGLB('models/m10_workbench.glb');
  bench.name = 'm10_workbench';
  bench.position.fromArray(W.bench);
  bench.scale.setScalar(W.benchScale);
  group.add(bench);
  bench.updateMatrixWorld(true);
  const lightAt = new THREE.Vector3();
  (bench.getObjectByName('m10_light') ?? bench).getWorldPosition(lightAt);
  group.worldToLocal(lightAt);

  // ---------- 와이어프레임 상자: 인스턴싱 선 (InstancedBufferGeometry + LineSegments, draw call 1) ----------
  const unit = [];
  for (const k of CORNERS) unit.push(k & 1 ? 0.5 : -0.5, k & 2 ? 0.5 : -0.5, k & 4 ? 0.5 : -0.5);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(unit, 3));
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(T.max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const iSize = new THREE.InstancedBufferAttribute(new Float32Array(T.max * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const iRot = new THREE.InstancedBufferAttribute(new Float32Array(T.max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const iA = new THREE.InstancedBufferAttribute(new Float32Array(T.max), 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', iPos);
  geo.setAttribute('iSize', iSize);
  geo.setAttribute('iRot', iRot);
  geo.setAttribute('iA', iA);
  geo.instanceCount = 0;
  const lineMat = new THREE.LineBasicMaterial({ color: T.color, transparent: true, opacity: T.opacity, depthWrite: false });
  lineMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 iPos;
        attribute vec3 iSize;
        attribute vec4 iRot;
        attribute float iA;
        varying float vA;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 p = position * iSize;
        transformed = p + 2.0 * cross(iRot.xyz, cross(iRot.xyz, p) + iRot.w * p) + iPos;   // 쿼터니언 회전
        vA = iA;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vA;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.a *= vA;
        if (diffuseColor.a < 0.01) discard;`);
  };
  const lines = new THREE.LineSegments(geo, lineMat);
  lines.name = 'm10_boxes';
  lines.frustumCulled = false;
  group.add(lines);

  // 상자 상태 (탑에 얹힌 자리 + 놓아준 뒤 에이전트)
  const N = T.max;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
  const yaw = new Float32Array(N), alpha = new Float32Array(N), restY = new Float32Array(N);
  const dropT = new Float32Array(N), hopT = new Float32Array(N).fill(-1), delay = new Float32Array(N);
  const quat = new THREE.Quaternion();
  const qTmp = new THREE.Quaternion();
  const fwd = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  let count = 0;

  function writeBox(i, withRot) {
    iPos.array[i * 3] = px[i]; iPos.array[i * 3 + 1] = py[i]; iPos.array[i * 3 + 2] = pz[i];
    iA.array[i] = alpha[i];
    if (withRot) {
      quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw[i]);
      iRot.array.set([quat.x, quat.y, quat.z, quat.w], i * 4);
    }
  }
  function flush(rot) {
    iPos.needsUpdate = true;
    iA.needsUpdate = true;
    if (rot) { iRot.needsUpdate = true; iSize.needsUpdate = true; }
    geo.instanceCount = count;
  }

  // 탑: 밭 곳곳 [x, z, 크기 배율]. 탑마다 기둥 3개, 가장 낮은 기둥에 어긋나게 얹힘
  const towers = W.towers.map(([x, z, s]) => ({
    x, z, s,
    cols: T.columns.map(([cx, cz]) => ({ x: x + cx * s, z: z + cz * s, h: 0 })),
  }));
  let nextTower = 0;
  function addBox(animate) {
    if (count >= N) return;
    const tw = towers[nextTower];
    nextTower = (nextTower + 1) % towers.length;
    let col = tw.cols[0];
    for (const c of tw.cols) if (c.h < col.h) col = c;
    const size = () => (T.sizeMin + rand() * (T.sizeMax - T.sizeMin)) * tw.s;
    const sx = size(), sy = size() * 0.85, sz = size();
    const i = count++;
    iSize.array[i * 3] = sx; iSize.array[i * 3 + 1] = sy; iSize.array[i * 3 + 2] = sz;
    px[i] = col.x + (rand() * 2 - 1) * T.jitter * tw.s;
    pz[i] = col.z + (rand() * 2 - 1) * T.jitter * tw.s;
    restY[i] = col.h + sy / 2;
    col.h += sy;
    yaw[i] = (rand() * 2 - 1) * T.yaw;
    dropT[i] = animate ? 0 : T.dropDur;
    alpha[i] = animate ? 0 : 1;
    py[i] = restY[i] + (animate ? T.dropH * tw.s : 0);
    writeBox(i, true);
  }
  for (let i = 0; i < T.start; i++) addBox(false);
  flush(true);

  // ---------- 작업대 위 작은 빛 (놓아준 뒤) ----------
  const light = new THREE.Group();
  light.name = 'm10_light';
  light.position.copy(lightAt);
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(W.light.core, 12, 8),
    new THREE.MeshBasicMaterial({ color: W.light.color, transparent: true, opacity: 0 }),
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: W.light.color, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(W.light.glow);
  light.add(core, halo);
  light.visible = false;
  group.add(light);

  // ---------- 낙엽: 셰이더가 시간 하나로 떨어뜨림 (CPU 0). 시간 속도 = 바람 → Easing으로 0 가까이 ----------
  const L = W.leaves;
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(
    [0, 0, -0.5, 0.35, 0, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, -0.35, 0, 0], 3));
  const leafSeed = new Float32Array(L.count * 4);
  const leafMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });   // 역광에서도 잎 색이 보이게 (조명 없음)
  const leafT = { value: 0 };
  leafMat.onBeforeCompile = (sh) => {
    sh.uniforms.uLeafT = leafT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uLeafT;
        attribute vec4 aLeaf;   // x, z, 위상, 속도
        mat3 rotXYZ(vec3 a) {
          vec3 s = sin(a), c = cos(a);
          return mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y)
               * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x)
               * mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
        }`)
      .replace('#include <begin_vertex>', `
        float tt = uLeafT * aLeaf.w + aLeaf.z * 6.2832;
        float fy = ${L.top.toFixed(2)} - mod(uLeafT * ${L.fall.toFixed(3)} * aLeaf.w + aLeaf.z * ${L.top.toFixed(2)}, ${L.top.toFixed(2)});
        float sw = sin(tt * 1.3);
        vec3 c0 = vec3(aLeaf.x + sw * ${L.drift.toFixed(3)}, fy + 0.03,
                       aLeaf.y + cos(tt * 0.9) * ${(L.drift * 0.5).toFixed(3)});
        vec3 transformed = c0 + rotXYZ(vec3(sw * 1.2, tt, cos(tt * 1.7) * 0.8)) * (position * ${L.size.toFixed(3)});`);
  };
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, L.count);
  leaves.name = 'm10_leaves';
  leaves.frustumCulled = false;
  const lc = new THREE.Color();
  const sector = ctx.sector;
  const Rm = sector.center.length();
  for (let i = 0; i < L.count; i++) {
    // 밭 전체(면적 비례), 마당 쪽은 조금 더 촘촘히
    let x = 0, z = 0;
    for (let t = 0; t < 20; t++) {
      const r = Math.sqrt(sector.innerR ** 2 + Math.pow(rand(), L.nearBias) * (sector.outerR ** 2 - sector.innerR ** 2));
      const a = (rand() * 2 - 1) * sector.span / 2;
      x = Math.sin(a) * r; z = Rm - Math.cos(a) * r;
      if (sector.contains(x, z)) break;
    }
    leafSeed.set([x, z, rand(), 0.7 + rand() * 0.6], i * 4);
    leaves.setColorAt(i, lc.set(L.colors[i % L.colors.length]));
  }
  leafGeo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(leafSeed, 4));
  group.add(leaves);

  // ---------- Boids: 격자 버킷 이웃 탐색 ----------
  const bucket = new Map();
  const nextIdx = new Int32Array(N);
  const cellOf = (x, y, z) => {
    const c = B.viewR;
    return ((Math.floor(x / c) + 512) * 1024 + (Math.floor(y / c) + 512)) * 1024 + (Math.floor(z / c) + 512);
  };
  function buildBuckets() {
    bucket.clear();
    for (let i = 0; i < count; i++) {
      if (relT < delay[i]) continue;
      const k = cellOf(px[i], py[i], pz[i]);
      nextIdx[i] = bucket.has(k) ? bucket.get(k) : -1;   // 버킷 = 연결 리스트
      bucket.set(k, i);
    }
  }
  const lapC = B.lap.center;
  const target = new THREE.Vector3();
  /** 한 바퀴 도는 목표점: 진행 u(0..1)에 ease-in-out — 천천히 출발해 돌고 천천히 하늘로 */
  function lapTarget(k) {
    const u = easeInOutCubic(Math.min(1, k));
    const a = B.lap.start + u * Math.PI * 2;
    target.set(lapC[0] + Math.sin(a) * B.lap.rx, lapC[1] + u * B.lap.rise, lapC[2] + Math.cos(a) * B.lap.rz);
    return target;
  }
  const steer = [0, 0, 0];
  function limit(x, y, z, max) {
    const l = Math.hypot(x, y, z);
    const k = l > max ? max / l : 1;
    steer[0] = x * k; steer[1] = y * k; steer[2] = z * k;
  }
  function stepBoids(dt) {
    buildBuckets();
    const lapK = relT / B.lap.dur;
    const scat = smooth((relT - B.lap.dur) / B.scatter.ease);   // 흩어짐 0 → 1 (Easing)
    const wSep = B.sep * (1 + scat * (B.scatter.sepMul - 1));
    const wAli = B.ali * (1 - scat * 0.7);
    const wCoh = B.coh * (1 - scat);
    const wSeek = B.seek * (1 - scat);
    const wUp = B.up + scat * B.scatter.up;
    const tg = lapTarget(lapK);
    const vr2 = B.viewR * B.viewR;
    const sr2 = B.sepR * B.sepR;
    const maxV = B.maxSpeed * (1 + scat * 0.4);
    let alive = false;
    for (let i = 0; i < count; i++) {
      if (relT < delay[i]) { alive = true; continue; }
      if (alpha[i] <= 0) continue;
      alive = true;
      let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, nA = 0, nS = 0;
      const gx = Math.floor(px[i] / B.viewR), gy = Math.floor(py[i] / B.viewR), gz = Math.floor(pz[i] / B.viewR);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
        let j = bucket.get(((gx + ox + 512) * 1024 + (gy + oy + 512)) * 1024 + (gz + oz + 512));
        while (j !== undefined && j >= 0) {
          if (j !== i) {
            const dx = px[i] - px[j], dy = py[i] - py[j], dz = pz[i] - pz[j];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < vr2) {
              ax += vx[j]; ay += vy[j]; az += vz[j];
              cx += px[j]; cy += py[j]; cz += pz[j];
              nA++;
              if (d2 < sr2 && d2 > 1e-6) { sx += dx / d2; sy += dy / d2; sz += dz / d2; nS++; }
            }
          }
          j = nextIdx[j];
        }
      }
      let fx = 0, fy = 0, fz = 0;
      const reynolds = (x, y, z, w) => {   // 원하는 방향 × 최고 속도 − 지금 속도, 힘 제한
        const l = Math.hypot(x, y, z);
        if (l < 1e-6) return;
        limit(x / l * maxV - vx[i], y / l * maxV - vy[i], z / l * maxV - vz[i], B.maxForce);
        fx += steer[0] * w; fy += steer[1] * w; fz += steer[2] * w;
      };
      if (nS) reynolds(sx, sy, sz, wSep);                                  // 분리
      if (nA) reynolds(ax, ay, az, wAli);                                  // 정렬
      if (nA) reynolds(cx / nA - px[i], cy / nA - py[i], cz / nA - pz[i], wCoh);   // 응집
      reynolds(tg.x - px[i], tg.y - py[i], tg.z - pz[i], wSeek);            // 밭 위 한 바퀴
      fy += B.maxForce * wUp;                                              // 위쪽 목표 힘
      if (py[i] < B.floor) fy += (B.floor - py[i]) * B.maxForce;           // 땅에 닿지 않게
      vx[i] += fx * dt; vy[i] += fy * dt; vz[i] += fz * dt;
      limit(vx[i], vy[i], vz[i], maxV);
      vx[i] = steer[0]; vy[i] = steer[1]; vz[i] = steer[2];
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      // 나는 방향으로 상자를 돌림 (부드럽게)
      dir.set(vx[i], vy[i], vz[i]).normalize();
      qTmp.setFromUnitVectors(fwd, dir);
      quat.fromArray(iRot.array, i * 4).slerp(qTmp, Math.min(1, dt * 4)).toArray(iRot.array, i * 4);
      // 흩어지는 동안 서서히 사라짐 (먼저 떠난 상자가 먼저)
      const fade = smooth((relT - B.lap.dur - (delay[i] / Rl.stagger) * B.scatter.spread) / B.scatter.fade);
      alpha[i] = Math.min(1, (relT - delay[i]) / 0.4) * (1 - fade);
      iPos.array[i * 3] = px[i]; iPos.array[i * 3 + 1] = py[i]; iPos.array[i * 3 + 2] = pz[i];
      iA.array[i] = alpha[i];
    }
    iPos.needsUpdate = true;
    iA.needsUpdate = true;
    iRot.needsUpdate = true;
    return alive;
  }

  // ---------- 상태 ----------
  let addT = 0;
  let hopClock = 0;
  let gauge = 0;
  let shownCells = -1;
  let holding = false;
  let phase = 'tower';   // 'tower' | 'flock' | 'quiet'
  let relT = 0;
  let quietT = 0;
  let wind = 1;          // 낙엽 시간 배율 — 놓아준 뒤 Easing으로 calm.floor까지
  let stamped = false;
  const baseCol = new THREE.Color(T.color);
  const glowCol = new THREE.Color(T.glow);

  function showGauge() {
    const n = Math.round(gauge * GAUGE_CELLS);
    if (n === shownCells) return;
    shownCells = n;
    ctx.ui.setHint(`놓아주기 ${'■'.repeat(n)}${'□'.repeat(GAUGE_CELLS - n)}`);
  }

  function startRelease() {
    phase = 'flock';
    relT = 0;
    holding = false;
    ctx.orbit(true);
    lines.position.set(0, 0, 0);
    let top = 0;
    for (let i = 0; i < count; i++) top = Math.max(top, restY[i]);
    for (let i = 0; i < count; i++) {
      py[i] = restY[i];
      alpha[i] = 1;
      // 위에서부터 차례로 떠남. 처음 속도 = 위로 + 탑에서 바깥으로 조금
      delay[i] = (1 - restY[i] / Math.max(top, 1)) * Rl.stagger + rand() * 0.3;
      const a = rand() * Math.PI * 2;
      vx[i] = Math.cos(a) * Rl.launchOut;
      vz[i] = Math.sin(a) * Rl.launchOut;
      vy[i] = Rl.launchUp * (0.7 + rand() * 0.6);
      quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw[i]).toArray(iRot.array, i * 4);
    }
  }

  function enterQuiet(instant) {
    phase = 'quiet';
    lines.visible = false;
    light.visible = true;
    quietT = instant ? Rl.lightIn + W.calm.dur : 0;
    if (instant) { setLight(1); wind = W.calm.floor; return; }
    // 고요해지는 동안 작업대 위 빛 자리로 천천히 다가감 (FIELD일 때만 동작)
    const v = W.view;
    ctx.view({ target: [lightAt.x, lightAt.y, lightAt.z], distance: v.distance, height: v.height, dur: v.dur });
  }
  function setLight(k) {
    core.material.opacity = k;
    halo.material.opacity = k * 0.85;
  }
  function stampOnce() {
    if (stamped) return;
    stamped = true;
    ctx.ui.stamp();
  }

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;   // 멀리서는 멈춤 (탑·낙엽 모두)
      leafT.value += dt * wind;
      if (phase === 'tower') {
        let rot = false;
        let dirty = false;
        addT += dt;
        if (addT >= T.addEvery) { addT = 0; addBox(true); rot = dirty = true; }
        // 가끔 한두 개가 들썩임 (focus 미리보기)
        hopClock += dt;
        if (hopClock >= T.hop.every) {
          hopClock = 0;
          const k = 1 + (rand() < 0.4 ? 1 : 0);
          for (let h = 0; h < k && count; h++) { const i = Math.floor(rand() * count); if (hopT[i] < 0 && dropT[i] >= T.dropDur) hopT[i] = 0; }
        }
        for (let i = 0; i < count; i++) {
          if (dropT[i] < T.dropDur) {
            dropT[i] = Math.min(T.dropDur, dropT[i] + dt);
            const k = smooth(dropT[i] / T.dropDur);
            py[i] = restY[i] + (1 - k) * T.dropH;
            alpha[i] = k;
            writeBox(i, false);
            dirty = true;
          } else if (hopT[i] >= 0) {
            hopT[i] += dt;
            const k = Math.min(1, hopT[i] / T.hop.dur);
            py[i] = restY[i] + Math.sin(k * Math.PI) ** 2 * T.hop.h * iSize.array[i * 3 + 1];
            if (k >= 1) { hopT[i] = -1; py[i] = restY[i]; }
            writeBox(i, false);
            dirty = true;
          }
        }
        if (dirty) flush(rot);
        if (state === 'field') {
          gauge = holding ? gauge + dt / Rl.hold : Math.max(0, gauge - (dt / Rl.hold) * Rl.drain);
          if (gauge > 0 || shownCells > 0) showGauge();
          const amp = T.tremble * gauge * gauge;
          lines.position.set((rand() * 2 - 1) * amp, 0, (rand() * 2 - 1) * amp);
          lineMat.color.copy(baseCol).lerp(glowCol, gauge);
          if (gauge >= 1) { gauge = 1; showGauge(); startRelease(); }
        }
      } else if (phase === 'flock') {
        relT += dt;
        const k = Math.min(1, relT / Rl.toWhite);
        lineMat.color.copy(glowCol).lerp(baseCol, smooth(k));   // 금빛 → 본래 빛으로
        if (!stepBoids(Math.min(dt, 0.05))) enterQuiet(false);
      } else {
        // Easing: 바람·낙엽이 smoothstep으로 0 가까이 → 빛이 켜짐 → 도장
        quietT += dt;
        wind = 1 + (W.calm.floor - 1) * smooth(quietT / W.calm.dur);
        const lk = smooth((quietT - W.calm.lightAt) / Rl.lightIn);
        if (quietT < W.calm.lightAt + Rl.lightIn) setLight(lk);
        else {
          stampOnce();
          halo.material.opacity = 0.75 + 0.1 * Math.sin(t * 1.4);   // 아주 약한 숨
        }
      }
    },
    onEnter() {
      shownCells = -1;
      if (phase === 'tower') ctx.ui.setHint(ctx.info.hint);
      else { gauge = 1; showGauge(); }
    },
    onExit() {
      if (holding) { holding = false; ctx.orbit(true); }
      if (phase === 'tower') {
        gauge = 0;
        lines.position.set(0, 0, 0);
        lineMat.color.copy(baseCol);
      } else {
        // 놓아주기 도중 나가면 끝난 상태로 넘김 (도장 포함)
        if (phase === 'flock') enterQuiet(true);
        quietT = Math.max(quietT, W.calm.lightAt + Rl.lightIn + W.calm.dur);
        wind = W.calm.floor;
        setLight(1);
        stampOnce();
      }
    },
    onPointer(ev) {
      if (phase !== 'tower') return;
      if (ev.type === 'down' && ev.button === 0) {
        holding = true;
        ctx.orbit(false);   // 누르고 있는 동안 궤도 카메라가 끌려가지 않게
      } else if (ev.type === 'up' && holding) {
        holding = false;
        ctx.orbit(true);
      }
    },
    dispose() { bucket.clear(); disposeTree(group); },
  };
}
