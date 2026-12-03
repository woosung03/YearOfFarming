// 6월 열의 — 한여름 노동. 설계 = .claude/skills/design-works/m06.md
// 양수기 + 맞물린 톱니 3개(두 축이 동시에 돎 = 버그 수정 + 아트 디렉팅), 접이식 의자 위 자명종.
// 기계를 누르고 있으면 회전 가속·온도 상승(황동 → 주황 → 백열) + 불꽃, 놓으면 서서히 식음.
// 과열(계속 누름 6 s) → 시계가 울리고 강제 휴식 4 s(바늘이 1.5시간 칸을 지남) → 첫 휴식 때 도장.
// 출처 패턴: 수업 갤러리 4 「Turmoil in Your Mind」(누르기 → 응축, 놓기 → 풀림).
import { part, materialsByName, tagged, disposeTree, damp, additiveMaterial, glowTexture, clamp01 } from './_lib_d.js';

export const month = 6;

const SHIMMER_VS = /* glsl */`
  uniform float uTime; varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.x += sin(p.y * 3.0 + uTime * 2.0) * 0.06;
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
  const group = new THREE.Group();
  group.name = 'work_m06';

  const [machine, chair, clock] = await Promise.all([
    ctx.loadGLB('models/m06_machine.glb'),
    ctx.loadGLB('models/m06_chair.glb'),
    ctx.loadGLB('models/m06_clock.glb'),
  ]);
  machine.position.fromArray(C.machinePos);
  machine.scale.setScalar(C.machineScale);
  machine.userData.m06Machine = true;
  group.add(machine);
  chair.position.fromArray(C.chairPos);
  chair.rotation.y = C.chairYaw;
  chair.scale.setScalar(C.chairScale);
  group.add(chair);
  clock.position.fromArray(C.clockOnSeat);
  clock.rotation.y = C.clockYaw;
  chair.add(clock);

  // ---------- 톱니 (A → B → C 맞물림) ----------
  const gears = ['A', 'B', 'C'].map((n, i) => {
    const o = part(machine, `m06_gear_${n}`);
    return { o, teeth: C.teeth[i], x: o.position.x, y: o.position.y };
  });
  const theta = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const links = [1, 2].map((i) => ({ th: theta(gears[i - 1], gears[i]) }));
  function setGears(phiA) {
    let phi = phiA;
    gears[0].o.rotation.z = phi;
    for (let i = 1; i < gears.length; i++) {
      const a = gears[i - 1]; const b = gears[i]; const { th } = links[i - 1];
      // a의 이가 b를 향할 때(phi = th) b의 홈이 a를 향하게
      phi = th + Math.PI - Math.PI / b.teeth - (a.teeth / b.teeth) * (phi - th);
      b.o.rotation.z = phi;
    }
  }
  const brass = materialsByName(machine).m06_brass;
  const brassBase = brass.color.clone();
  brass.emissive = new THREE.Color(0, 0, 0);
  const hot1 = new THREE.Color(C.heat.hot1);
  const hot2 = new THREE.Color(C.heat.hot2);

  // 맞물림 지점 (작품 로컬) — 불꽃이 튀는 곳
  const S = C.sparks;
  group.updateMatrixWorld(true);
  const contacts = links.map((l, i) => {
    const a = gears[i];
    const r = (a.teeth * C.module) / 2;   // 피치 반지름
    const p = new THREE.Vector3(a.x + Math.cos(l.th) * r, a.y + Math.sin(l.th) * r, a.o.position.z + S.front);
    return group.worldToLocal(machine.localToWorld(p));
  });

  // ---------- 시계 ----------
  const hourHand = part(clock, 'm06_clock_hour');
  const minHand = part(clock, 'm06_clock_min');
  const bells = part(clock, 'm06_clock_bells');
  const bellMat = materialsByName(bells).m06_bell;
  bellMat.emissive = new THREE.Color(C.heat.hot2);
  const K = C.clock;
  let hours = K.wedgeStart + K.wedgeHours + 0.5;   // 칸을 막 지난 시각에서 시작
  let clockMode = 'run';   // 'run' | 'hold' | 'sweep'
  let clockT = 0;
  let sweepFrom = 0;
  function setHands() {
    hourHand.rotation.z = -(hours % 12) * (Math.PI / 6);
    minHand.rotation.z = -(hours % 1) * Math.PI * 2;
  }
  function holdAtWedge(dur) {
    hours = Math.floor(hours / 12) * 12 + K.wedgeStart;
    clockMode = 'hold'; clockT = dur;
  }
  function stepClock(dt) {
    if (clockMode === 'run') {
      const before = hours % 12;
      hours += K.rate * dt;
      const after = hours % 12;
      if (before < K.wedgeStart && (after >= K.wedgeStart || after < before)) holdAtWedge(K.pause);
    } else if (clockMode === 'hold') {
      clockT -= dt;
      if (clockT <= 0) { clockMode = 'sweep'; clockT = 0; sweepFrom = hours; }
    } else {
      clockT += dt;
      const k = clamp01(clockT / K.sweepDur);
      hours = sweepFrom + K.wedgeHours * k;   // 1.5시간이 순식간에 (자고 일어남)
      if (k >= 1) clockMode = 'run';
    }
    setHands();
  }

  // ---------- 불꽃 ----------
  const sPos = new Float32Array(S.count * 3).fill(-100);
  const sVel = new Float32Array(S.count * 3);
  const sLife = new Float32Array(S.count);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sparks = new THREE.Points(sGeo, additiveMaterial(THREE, 'PointsMaterial', { color: S.color, size: S.size, map: glowTexture(THREE) }));
  sparks.frustumCulled = false;
  sparks.raycast = () => {};
  group.add(sparks);
  let sNext = 0;
  let sAcc = 0;
  function emitSpark() {
    const i = sNext; sNext = (sNext + 1) % S.count;
    const c = contacts[Math.random() < 0.5 ? 0 : 1];
    sPos.set([c.x, c.y, c.z], i * 3);
    const a = Math.random() * Math.PI * 2;
    sVel.set([Math.cos(a) * S.speed * 0.6, S.speed * (0.4 + Math.random() * 0.8), S.speed * (0.3 + Math.random() * 0.7)], i * 3);
    sLife[i] = S.life * (0.6 + Math.random() * 0.4);
  }
  function stepSparks(dt, emitRate) {
    sAcc += emitRate * dt;
    while (sAcc >= 1) { sAcc -= 1; emitSpark(); }
    for (let i = 0; i < S.count; i++) {
      if (sLife[i] <= 0) continue;
      sLife[i] -= dt;
      if (sLife[i] <= 0) { sPos[i * 3 + 1] = -100; continue; }
      sVel[i * 3 + 1] -= S.gravity * dt;
      for (let k = 0; k < 3; k++) sPos[i * 3 + k] += sVel[i * 3 + k] * dt;
    }
    sGeo.attributes.position.needsUpdate = true;
  }

  // ---------- 아지랑이 ----------
  const shimmerMat = new THREE.ShaderMaterial({
    vertexShader: SHIMMER_VS, fragmentShader: SHIMMER_FS, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: C.shimmer.base }, uColor: { value: new THREE.Color(C.shimmer.color) } },
  });
  const shimmers = C.shimmer.planes.map(([x, y, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 12), shimmerMat);
    m.position.set(x, y, z);
    m.raycast = () => {};
    m.renderOrder = 2;
    group.add(m);
    return m;
  });

  // ---------- 상태 ----------
  let phiA = 0;
  let speed = C.idleSpeed;
  let temp = 0;
  let holding = false;
  let rest = 0;           // >0 = 강제 휴식 남은 시간
  let hintT = 0;
  let lastSky = -1;

  function hint() {
    if (rest > 0) ctx.ui.setHint('시계가 울립니다 — 1.5시간 자고 일어나는 중…');
    else ctx.ui.setHint(`${ctx.info.hint} (온도 ${Math.round(temp * 100)}%)`);
  }
  function release() {
    if (!holding) return;
    holding = false;
    ctx.orbit(true);
  }
  function forceRest() {
    release();
    rest = C.restDur;
    holdAtWedge(C.restDur - K.sweepDur);
    ctx.ui.stamp();   // 첫 강제 휴식 때 도장 (두 번째부터는 false)
    hint();
  }
  function applyHeat() {
    const glow = clamp01((temp - 0.12) / 0.88) ** 1.5;
    brass.emissive.copy(hot1).lerp(hot2, clamp01((temp - 0.55) / 0.45));
    brass.emissiveIntensity = C.heat.glow * glow;
    brass.color.copy(brassBase).lerp(hot1, glow * 0.5);
  }

  setGears(0);
  setHands();
  sparks.visible = false;
  for (const m of shimmers) m.visible = false;

  return {
    group,
    update(dt, t, state) {
      // 대기 움직임: 톱니 두 축이 천천히 돌고 시계가 감 (회전 몇 개라 idle에서도 가벼움)
      const active = state === 'field';
      if (rest > 0) {
        rest -= dt;
        speed = damp(speed, 0, C.restDecel, dt);
        temp = Math.max(0, temp - dt / (C.restDur * 0.6));
        const ringK = C.restDur - rest;
        bells.rotation.z = ringK < C.ringDur ? Math.sin(ringK * C.ringFreq) * C.ringShake : 0;
        bellMat.emissiveIntensity = ringK < C.ringDur ? 0.8 : 0;
        if (rest <= 0) { rest = 0; bells.rotation.z = 0; hint(); }
      } else if (holding) {
        speed = damp(speed, C.maxSpeed, C.accel, dt);
        temp = Math.min(1, temp + dt / C.heatTime);
        if (temp >= 1) forceRest();
      } else {
        speed = damp(speed, C.idleSpeed, C.decel, dt);
        temp = Math.max(0, temp - dt / C.coolTime);
      }
      phiA += speed * dt;
      setGears(phiA);
      stepClock(dt);
      applyHeat();

      const show = state !== 'idle';
      for (const m of shimmers) m.visible = show;
      sparks.visible = show && (temp > 0 || sAcc > 0);
      if (!show) return;
      shimmerMat.uniforms.uTime.value = t * C.shimmer.speed;
      shimmerMat.uniforms.uStrength.value = C.shimmer.base + C.shimmer.hot * temp;
      if (sparks.visible) stepSparks(dt, holding && temp > S.minHeat ? S.rate * temp : 0);
      if (!active) return;
      const w = Math.round(temp * 20) / 20;
      if (w !== lastSky) { lastSky = w; ctx.sky.override(w > 0 ? { bottom: C.sky.bottom, weight: C.sky.weight * w } : null); }
      hintT += dt;
      if (hintT >= C.hintEvery) { hintT = 0; if (rest <= 0 && (holding || temp > 0)) hint(); }
    },
    onEnter() { lastSky = -1; hint(); },
    onExit() {
      // 궤도 카메라·하늘은 main이 되돌림 → 상태만
      holding = false;
      lastSky = -1;
    },
    onPointer(ev) {
      if (ev.type === 'down' && ev.button === 0 && rest <= 0 && ev.hit && tagged(ev.hit.object, 'm06Machine')) {
        holding = true;
        ctx.orbit(false);   // 누르는 동안 드래그가 카메라를 돌리지 않게
      } else if (ev.type === 'up') {
        release();
      }
    },
    dispose() { disposeTree(group); },
  };
}
