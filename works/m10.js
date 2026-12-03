// 10월 · 해탈 — 휴경. 설계 = .claude/skills/design-works/m10.md
// 멈춘 작업대(glb) 뒤로 와이어프레임 상자가 계속 쌓여 탑이 됨(관람 중에만). 길게 누르면 '놓아주기' 게이지,
// 차면 상자들이 무너지지 않고 천천히 떠올라 흩어짐 → 정적, 작업대 위 작은 빛 하나 → 도장.
import { rng, smooth, glowTexture, disposeTree } from './_lib_e.js';

export const month = 10;

const EDGES = [0, 1, 1, 3, 3, 2, 2, 0, 4, 5, 5, 7, 7, 6, 6, 4, 0, 4, 1, 5, 2, 6, 3, 7];
const GAUGE_CELLS = 10;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w10;
  const T = W.tower;
  const Rl = W.release;
  const group = new THREE.Group();
  group.name = 'work_m10';
  const rand = rng(1010);

  // ---------- 멈춘 작업대 ----------
  const bench = await ctx.loadGLB('models/m10_workbench.glb');
  bench.name = 'm10_workbench';
  bench.position.fromArray(W.bench);
  group.add(bench);
  bench.updateMatrixWorld(true);
  const lightAt = new THREE.Vector3();
  (bench.getObjectByName('m10_light') ?? bench).getWorldPosition(lightAt);
  group.worldToLocal(lightAt);   // group은 아직 원점이라 그대로지만, 배치 뒤에도 안전하게

  // ---------- 와이어프레임 상자 탑: LineSegments 하나, 상자마다 정점 24개 ----------
  const pos = new Float32Array(T.max * 24 * 3);
  const colr = new Float32Array(T.max * 24 * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const lineMat = new THREE.LineBasicMaterial({
    color: T.color, vertexColors: true, transparent: true, opacity: T.opacity, depthWrite: false, fog: true,
  });
  const lines = new THREE.LineSegments(geo, lineMat);
  lines.name = 'm10_tower';
  lines.frustumCulled = false;
  group.add(lines);

  const boxes = [];   // { x, y, z, s:[sx,sy,sz], yaw, y0, t, a, rel:{ vx, vz, spin, delay } }
  const colH = T.columns.map(() => 0);
  const corner = new THREE.Vector3();

  function writeBox(i) {
    const b = boxes[i];
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    const o = i * 24;
    for (let e = 0; e < 24; e++) {
      const k = EDGES[e];
      const lx = (k & 1 ? 0.5 : -0.5) * b.s[0];
      const ly = (k & 2 ? 0.5 : -0.5) * b.s[1];
      const lz = (k & 4 ? 0.5 : -0.5) * b.s[2];
      corner.set(b.x + lx * c + lz * s, b.y + ly, b.z - lx * s + lz * c);
      pos[(o + e) * 3] = corner.x;
      pos[(o + e) * 3 + 1] = corner.y;
      pos[(o + e) * 3 + 2] = corner.z;
      colr[(o + e) * 4] = colr[(o + e) * 4 + 1] = colr[(o + e) * 4 + 2] = 1;
      colr[(o + e) * 4 + 3] = b.a;
    }
  }
  function flush() {
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.setDrawRange(0, boxes.length * 24);
  }

  function addBox(animate) {
    if (boxes.length >= T.max) return;
    let ci = 0;
    for (let k = 1; k < colH.length; k++) if (colH[k] < colH[ci]) ci = k;
    const size = () => T.sizeMin + rand() * (T.sizeMax - T.sizeMin);
    const s = [size(), size() * 0.85, size()];
    const y = colH[ci] + s[1] / 2;
    colH[ci] += s[1];
    const [cx, cz] = T.columns[ci];
    const b = {
      x: cx + (rand() * 2 - 1) * T.jitter, y, z: cz + (rand() * 2 - 1) * T.jitter,
      s, yaw: (rand() * 2 - 1) * T.yaw, y0: y, t: animate ? 0 : T.dropDur, a: animate ? 0 : 1, rel: null,
    };
    boxes.push(b);
    if (animate) b.y = y + T.dropH;
    writeBox(boxes.length - 1);
  }
  for (let i = 0; i < T.start; i++) addBox(false);
  flush();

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

  // ---------- 낙엽 ----------
  const L = W.leaves;
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(
    [0, 0, -0.5, 0.35, 0, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, -0.35, 0, 0], 3));
  leafGeo.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(leafGeo,
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), L.count);   // 역광에서도 잎 색이 보이게 (조명 없음)
  leaves.name = 'm10_leaves';
  leaves.frustumCulled = false;
  const leafState = [];
  const lc = new THREE.Color();
  for (let i = 0; i < L.count; i++) {
    leafState.push({
      x: (rand() * 2 - 1) * L.halfX, y: rand() * L.top, z: L.zMin + rand() * (L.zMax - L.zMin),
      ph: rand() * Math.PI * 2, sp: 0.7 + rand() * 0.6,
    });
    leaves.setColorAt(i, lc.set(L.colors[i % L.colors.length]));
  }
  group.add(leaves);
  const lm = new THREE.Matrix4();
  const lq = new THREE.Quaternion();
  const le = new THREE.Euler();
  const lp = new THREE.Vector3();
  const ls = new THREE.Vector3(L.size, L.size, L.size);
  function updateLeaves(dt, t) {
    for (let i = 0; i < L.count; i++) {
      const f = leafState[i];
      f.y -= L.fall * f.sp * dt;
      if (f.y < 0.02) { f.y = L.top; f.x = (rand() * 2 - 1) * L.halfX; }
      const sway = Math.sin(t * 1.3 * f.sp + f.ph);
      lp.set(f.x + sway * L.drift, f.y, f.z + Math.cos(t * 0.9 + f.ph) * L.drift * 0.5);
      le.set(sway * 1.2, t * f.sp + f.ph, Math.cos(t * 1.7 + f.ph) * 0.8);
      leaves.setMatrixAt(i, lm.compose(lp, lq.setFromEuler(le), ls));
    }
    leaves.instanceMatrix.needsUpdate = true;
  }
  updateLeaves(0, 0);

  // ---------- 상태 ----------
  let addT = 0;
  let gauge = 0;
  let shownCells = -1;
  let holding = false;
  let phase = 'tower';   // 'tower' | 'rising' | 'quiet'
  let relT = 0;
  const baseCol = new THREE.Color(T.color);
  const glowCol = new THREE.Color(T.glow);

  function showGauge() {
    const n = Math.round(gauge * GAUGE_CELLS);
    if (n === shownCells) return;
    shownCells = n;
    ctx.ui.setHint(`놓아주기 ${'■'.repeat(n)}${'□'.repeat(GAUGE_CELLS - n)}`);
  }

  function startRelease() {
    phase = 'rising';
    relT = 0;
    holding = false;
    ctx.orbit(true);
    let top = 0;
    for (const b of boxes) top = Math.max(top, b.y);
    for (const b of boxes) {
      const dx = b.x;
      const dz = b.z - T.columns[1][1];
      const d = Math.hypot(dx, dz) || 1;
      b.rel = {
        vx: (dx / d) * Rl.spread * (0.5 + rand()),
        vz: (dz / d) * Rl.spread * (0.5 + rand()) - Rl.spread * 0.3 * rand(),
        vy: Rl.rise * (0.7 + rand() * 0.6),
        spin: (rand() * 2 - 1) * 0.4,
        delay: (1 - b.y / Math.max(top, 1)) * Rl.stagger,   // 위에서부터 차례로
        x0: b.x, y0: b.y, z0: b.z, yaw0: b.yaw,
      };
    }
    lines.position.set(0, 0, 0);
  }

  function updateRelease(dt) {
    relT += dt;
    let alive = false;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const r = b.rel;
      const tt = Math.max(0, relT - r.delay);
      b.x = r.x0 + r.vx * tt;
      b.z = r.z0 + r.vz * tt;
      b.y = r.y0 + r.vy * tt + 0.5 * Rl.accel * tt * tt;
      b.yaw = r.yaw0 + r.spin * tt;
      b.a = 1 - smooth(tt / Rl.fade);
      if (b.a > 0) alive = true;
      writeBox(i);
    }
    flush();
    if (!alive) finishRelease(false);
  }

  function finishRelease(instant) {
    phase = 'quiet';
    lines.visible = false;
    light.visible = true;
    relT = instant ? Rl.lightIn : 0;
    if (instant) setLight(1);
  }
  function setLight(k) {
    core.material.opacity = k;
    halo.material.opacity = k * 0.85;
  }

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;   // 멀리서는 멈춤 (탑도 관람 중에만 자람)
      updateLeaves(dt, t);
      if (phase === 'tower') {
        let dirty = false;
        addT += dt;
        if (addT >= T.addEvery) { addT = 0; addBox(true); dirty = true; }
        for (let i = 0; i < boxes.length; i++) {
          const b = boxes[i];
          if (b.t >= T.dropDur) continue;
          b.t = Math.min(T.dropDur, b.t + dt);
          const k = smooth(b.t / T.dropDur);
          b.y = b.y0 + (1 - k) * T.dropH;
          b.a = k;
          writeBox(i);
          dirty = true;
        }
        if (dirty) flush();
        if (state === 'field') {
          gauge = holding ? gauge + dt / Rl.hold : Math.max(0, gauge - (dt / Rl.hold) * Rl.drain);
          if (gauge > 0 || shownCells > 0) showGauge();
          const amp = T.tremble * gauge * gauge;
          lines.position.set((rand() * 2 - 1) * amp, 0, (rand() * 2 - 1) * amp);
          lineMat.color.copy(baseCol).lerp(glowCol, gauge);
          if (gauge >= 1) { gauge = 1; showGauge(); startRelease(); }
        }
      } else if (phase === 'rising') {
        updateRelease(dt);
      } else if (relT < Rl.lightIn) {
        relT += dt;
        setLight(smooth(relT / Rl.lightIn));
        if (relT >= Rl.lightIn) ctx.ui.stamp();
      } else {
        halo.material.opacity = 0.75 + 0.1 * Math.sin(t * 1.4);   // 아주 약한 숨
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
      } else if (phase === 'rising') {
        finishRelease(true);
        ctx.ui.stamp();
      } else if (relT < Rl.lightIn) {
        relT = Rl.lightIn; setLight(1); ctx.ui.stamp();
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
    dispose() { disposeTree(group); },
  };
}
