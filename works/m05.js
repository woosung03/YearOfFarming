// 5월 인내의 시간 — 김매기·가뭄. 설계 = .claude/skills/design-works/m05.md
// 가문 밭 + 작물 4줄. 잡초가 일정 주기로 계속 돋고(살아 있는 수 상한 = 한계),
// 좌클릭 = 급한(붉은 꽃) 잡초만 뽑힘(보통 잡초는 흔들리기만) / 우클릭 = 미루기 → 옆 이랑으로 밀려 쌓임,
// 쌓인 더미가 작물을 가림. 급한 잡초 n개 뽑으면 도장. 출처 패턴: 수업 갤러리 9 「시선의 무게」.
import { instancedParts, disposeTree, damp, easeOutCubic, clamp01 } from './_lib_d.js';

export const month = 5;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w05;
  const group = new THREE.Group();
  group.name = 'work_m05';

  const [bed, cropSrc, weedSrc, urgentSrc] = await Promise.all([
    ctx.loadGLB('models/m05_bed.glb'),
    ctx.loadGLB('models/m05_crop.glb'),
    ctx.loadGLB('models/m05_weed.glb'),
    ctx.loadGLB('models/m05_weed_urgent.glb'),
  ]);
  group.add(bed);

  const bound = new THREE.Sphere(new THREE.Vector3(0, 0.5, -0.3), 8);
  const cap = C.maxLive + C.pileMax;
  const pools = { n: instancedParts(THREE, weedSrc, cap, bound), u: instancedParts(THREE, urgentSrc, cap, bound) };
  const cropPool = (() => {
    const crops = [];
    for (const x of C.rows) {
      for (let z = C.cropZ[0]; z >= C.cropZ[1] - 1e-6; z -= C.cropStep) crops.push({ x, z, yaw: Math.random() * 6.283, cover: 0, target: 0 });
    }
    return { crops, inst: instancedParts(THREE, cropSrc, crops.length, bound) };
  })();
  for (const p of [pools.n, pools.u, cropPool.inst]) group.add(...p.meshes);
  for (const p of Object.values(pools)) {
    p.free = Array.from({ length: cap }, (_, i) => cap - 1 - i);
    p.bySlot = new Array(cap).fill(null);
  }

  // ---------- 잡초 ----------
  const weeds = new Set();   // { type, slot, x, y, z, yaw, s, tilt, state, t, from, to }
  let pulled = 0;
  let piled = 0;
  let live = 0;
  let spawnT = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function findSpot() {
    const A = C.weedArea;
    for (let tries = 0; tries < 24; tries++) {
      const x = rnd(A.x[0], A.x[1]);
      const z = rnd(A.z[0], A.z[1]);
      if (cropPool.crops.some((c) => Math.hypot(c.x - x, c.z - z) < C.cropGap)) continue;
      let ok = true;
      for (const w of weeds) {
        if (w.state !== 'piled' && w.state !== 'slide' && Math.hypot(w.x - x, w.z - z) < C.weedGap) { ok = false; break; }
      }
      if (ok) return { x, z };
    }
    return null;
  }

  function spawn(urgent, grown) {
    if (live >= C.maxLive) return;
    const type = urgent ? 'u' : 'n';
    const pool = pools[type];
    const spot = findSpot();
    if (!spot || !pool.free.length) return;
    const w = {
      type, slot: pool.free.pop(), x: spot.x, y: 0.02, z: spot.z, yaw: rnd(0, 6.283),
      s: urgent ? rnd(C.urgentScale[0], C.urgentScale[1]) : rnd(C.weedScale[0], C.weedScale[1]), tiltX: 0, tiltZ: 0, state: grown ? 'live' : 'grow', t: 0,
    };
    pool.bySlot[w.slot] = w;
    weeds.add(w);
    live++;
  }

  function remove(w) {
    const pool = pools[w.type];
    pool.hide(w.slot);
    pool.bySlot[w.slot] = null;
    pool.free.push(w.slot);
    weeds.delete(w);
  }

  function pull(w) {
    w.state = 'pull'; w.t = 0; live--;
    pulled++;
    if (pulled === C.goal) ctx.ui.stamp();
    hint();
  }

  function defer(w) {
    if (piled >= C.pileMax) { shake(w); return; }
    const row = C.rows.reduce((a, b) => (Math.abs(b - w.x) < Math.abs(a - w.x) ? b : a));
    const side = Math.sign(w.x - row) || (Math.random() < 0.5 ? -1 : 1);
    const to = { x: row + side * C.pushSide * rnd(0.5, 1), z: Math.round(w.z / C.pileSnap) * C.pileSnap + rnd(-0.08, 0.08) };
    let stack = 0;
    for (const o of weeds) if ((o.state === 'piled' || o.state === 'slide') && Math.hypot(o.to.x - to.x, o.to.z - to.z) < C.pileNear) stack++;
    to.y = C.rowY + stack * C.pileStack;
    to.tiltX = (Math.random() < 0.5 ? -1 : 1) * rnd(C.pileTilt[0], C.pileTilt[1]);
    to.yaw = rnd(0, 6.283);
    w.from = { x: w.x, y: w.y, z: w.z, yaw: w.yaw };
    w.to = to;
    w.state = 'slide'; w.t = 0; live--;
    piled++;
    updateCover();
    hint();
  }

  function shake(w) { if (w.state === 'live') { w.state = 'shake'; w.t = 0; } }

  function updateCover() {
    for (const c of cropPool.crops) {
      let n = 0;
      for (const w of weeds) if ((w.state === 'piled' || w.state === 'slide') && Math.hypot(w.to.x - c.x, w.to.z - c.z) < C.coverR) n++;
      c.target = Math.min(1, n / C.coverFull);
    }
  }

  function hint() {
    ctx.ui.setHint(`${ctx.info.hint} 급한 잡초 ${Math.min(pulled, C.goal)} / ${C.goal} · 미룬 잡초 ${piled}`);
  }

  // ---------- 고르기 ----------
  // 잎이 가늘어 직접 맞히기 어려움 → 직접 맞은 잡초가 없으면 광선에서 pickR 안의 가장 가까운 잡초
  const _inv = new THREE.Matrix4();
  const _ray = new THREE.Ray();
  const _c = new THREE.Vector3();
  const pickable = (w) => w && (w.state === 'live' || w.state === 'grow' || w.state === 'shake');
  function pick(ev) {
    if (ev.hit && ev.hit.instanceId !== undefined) {
      const type = pools.n.meshes.includes(ev.hit.object) ? 'n' : pools.u.meshes.includes(ev.hit.object) ? 'u' : null;
      const w = type && pools[type].bySlot[ev.hit.instanceId];
      if (pickable(w)) return w;
    }
    group.updateWorldMatrix(true, false);
    _ray.copy(ev.ray).applyMatrix4(_inv.copy(group.matrixWorld).invert());
    let best = null;
    let bestD = C.pickR;
    for (const w of weeds) {
      if (!pickable(w)) continue;
      const d = Math.sqrt(_ray.distanceSqToPoint(_c.set(w.x, w.y + C.pickY * w.s, w.z)));
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  }

  // ---------- 행렬 ----------
  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _s = new THREE.Vector3();
  function put(inst, slot, x, y, z, rx, ry, rz, s) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s));
    inst.set(slot, _m);
  }

  function step(w, dt, t) {
    w.t += dt;
    let s = w.s; let rx = 0; let rz = 0; let { y, yaw } = w;
    switch (w.state) {
      case 'grow': {
        const k = clamp01(w.t / C.growDur);
        s *= easeOutCubic(k);
        if (k >= 1) w.state = 'live';
        break;
      }
      case 'live':
        rz = Math.sin(t * 1.3 + w.slot) * 0.04;
        break;
      case 'shake': {
        const k = clamp01(w.t / C.shakeDur);
        rz = Math.sin(w.t * 38) * C.shakeAmp * (1 - k);
        if (k >= 1) w.state = 'live';
        break;
      }
      case 'pull': {
        const k = clamp01(w.t / C.pullDur);
        y += C.pullHeight * easeOutCubic(k);
        yaw += k * 4;
        s *= 1 - k * k;
        if (k >= 1) { remove(w); return; }
        break;
      }
      case 'slide': {
        const k = easeOutCubic(clamp01(w.t / C.slideDur));
        const { from, to } = w;
        w.x = from.x + (to.x - from.x) * k;
        w.z = from.z + (to.z - from.z) * k;
        y = from.y + (to.y - from.y) * k + C.slideArc * Math.sin(Math.PI * k);
        yaw = from.yaw + (to.yaw - from.yaw) * k;
        rx = to.tiltX * k;
        s *= 1 + (C.pileScale - 1) * k;
        if (w.t >= C.slideDur) { w.state = 'piled'; w.y = to.y; w.yaw = to.yaw; }
        break;
      }
      case 'piled':
        y = w.to.y; yaw = w.to.yaw; rx = w.to.tiltX; s *= C.pileScale;
        break;
      default: break;
    }
    put(pools[w.type], w.slot, w.x, y, w.z, rx, yaw, rz, s);
  }

  function render(dt, t) {
    for (const w of [...weeds]) step(w, dt, t);
    for (let i = 0; i < cropPool.crops.length; i++) {
      const c = cropPool.crops[i];
      c.cover = damp(c.cover, c.target, 3, dt);
      const k = c.cover;
      put(cropPool.inst, i, c.x, C.rowY - 0.08 * k, c.z, 0.25 * k, c.yaw, 0, C.cropScale * (1 + (C.coverScale - 1) * k));
    }
    pools.n.commit(); pools.u.commit(); cropPool.inst.commit();
  }

  // 처음부터 돋아 있는 잡초
  for (let i = 0; i < C.startWeeds; i++) spawn(i < C.startUrgent, true);
  render(0, 0);

  return {
    group,
    update(dt, t, state) {
      if (state !== 'field') return;   // 멀리·정면에서는 지금 모습 그대로 (행렬 유지)
      spawnT += dt;
      if (spawnT >= C.spawnPeriod) {
        spawnT -= C.spawnPeriod;
        spawn(Math.random() < C.urgentRatio, false);
      }
      render(dt, t);
    },
    onEnter() { hint(); spawnT = 0; },
    onExit() {
      // 진행 중인 연출을 끝 상태로
      for (const w of [...weeds]) {
        if (w.state === 'slide') w.t = C.slideDur;
        else if (w.state === 'pull') w.t = C.pullDur;
        else if (w.state === 'grow' || w.state === 'shake') w.state = 'live';
      }
      for (const c of cropPool.crops) c.cover = c.target;
      render(0, 0);
    },
    onPointer(ev) {
      if (ev.type !== 'down') return;
      const w = pick(ev);
      if (!w) return;
      if (ev.button === 0) {
        if (w.type === 'u') pull(w);
        else shake(w);
      } else if (ev.button === 2) {
        defer(w);
      }
    },
    dispose() {
      disposeTree(group);
      for (const p of [pools.n, pools.u, cropPool.inst]) for (const im of p.meshes) im.dispose();
    },
  };
}
