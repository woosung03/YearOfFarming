// 11월 쇄신 — 갈아엎기 무대 (배치 6 2단계 wt-c). SoT = design-works/m11.md §C안 무대 · §배치 6 구현 · §피드백 1라운드
// 밤·서리. 그 달 땅(단단한 골·서리·앙상한 나무)의 밭 전체 = 시든 옛 밭(land.height/tint + 옛 이랑 위 옛 작물 줄 — 땅 풀 층은 숨김).
// 밭 클릭 → 쟁기(등불)가 관람자 쪽 가운데 WFC 칸 열을 왕복 →
// 주인공 = 쟁기와 새 고랑, 알고리즘 = Wave Function Collapse(#42) 하나: 칸마다 타일 후보(빈 칸·직선·굽은 고랑·교차)를
// 이웃 변 고랑 유무가 맞게 줄여 가며(AC-3), 쟁기가 지나간 칸 중 엔트로피가 가장 낮은 칸부터 결정 → 쟁기가 끝나면 나머지 칸도
// 엔트로피 낮은 순서로. 결정된 칸 = 입체 흙 둔덕 타일이 솟음(격자 선 없음 — 능선이 변 가운데로 이어지고, 아직 안 정해진 이웃 쪽
// 능선 끝은 둥글게 줄었다가 이웃이 정해지면 이어짐). 옛 작물은 쟁기 줄에서 밭 전체로 퍼지는 시각에 Voronoi 조각으로 갈라져 흙으로(효과),
// 일부 조각은 끝내 남아 반짝이다 사라짐 → 도장. 시드 고정으로 로드 때 한 번 풀고, 모든 모습 = 타임라인 tau 하나의 함수(GPU).
// 재사용 원천 = works/m11.js (solveWFC · shardGeometries · shardMaterial — 옮겨 씀, 원본은 그대로).
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m11.js (ctx.config.stages[11])
import { buildStage } from './_stage.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';

export const month = 11;
export const assets = ['models/m11_plow.glb', 'models/m11_oldcrop.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const NEVER = 1e6;

// 타일 = 네 변(N 먼 쪽 −Z · E +X · S 관람자 쪽 +Z · W −X)에 고랑이 지나는지 비트: N=1 E=2 S=4 W=8
// 0 빈 칸 · 1 직선 N-S · 2 직선 E-W · 3~6 굽은 고랑 NE ES SW WN · 7 교차
const TILE_EDGES = [0, 5, 10, 3, 6, 12, 9, 15];

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const A = S.area, O = S.old, TL = S.tile, P = S.plow, CR = S.crops;
  const COLS = A.cols, ROWS = A.rows, CELL = A.cell, NCELL = COLS * ROWS;
  const AX0 = A.x0, AZ0 = A.z0, AZ1 = A.z0 + ROWS * CELL;
  const rowZ = (j) => AZ0 + (j + 0.5) * CELL;
  const fieldR = ctx.config.land.fieldR;

  // ---------- 땅: 밭 전체 = 시든 옛 밭 (피드백 1라운드 사용자 2026-12-10 — 땅 이랑을 걷고 옛 이랑 + 짚·서리 색), 둘레는 그대로 ----------
  const N = createNoise(1101);
  const LC = ctx.config.land, FU = LC.months[ctx.month].furrow;
  const NJ = createNoise(ctx.month * 7919 + 13);       // 땅(_land.js fieldMask)과 같은 가장자리 들쭉날쭉 — 옛 밭이 땅의 밭 경계와 맞게
  const fieldK = (x, z) => {
    const a = Math.atan2(z, x);
    const jag = 1 + LC.edgeJag * NJ.noise2(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4 - 3);
    return 1 - smooth(fieldR - LC.edgeSoft, fieldR + LC.edgeSoft, Math.hypot(x, z) / jag);
  };
  const landRidge = (x, z) => Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * (x * Math.cos(FU.angle) + z * Math.sin(FU.angle))) / FU.spacing), FU.sharp);
  const oldRidge = (z) => O.ridgeAmp * (0.5 + 0.5 * Math.cos((2 * Math.PI * (z - rowZ(0))) / O.ridgeSpacing));
  const cSoil = new THREE.Color(O.soil), cStraw = new THREE.Color(O.straw), cFrost = new THREE.Color(O.frost), cTmp = new THREE.Color();
  const st = buildStage(ctx, {
    sky: S.sky,
    fog: S.fog,
    mood: S.mood,
    light: S.light,
    land: {
      // 땅 높이 h = 높낮이 + 땅 이랑 × 밭 마스크 → 밭 안에서 땅 이랑을 빼고 옛 이랑(z 줄 — 새 고랑과 결이 다름)을 넣음
      height: (x, z, h) => {
        const k = fieldK(x, z);
        if (k <= 0.0001) return h;
        return h + k * (oldRidge(z) + 0.03 * N.noise2(x * 0.7, z * 0.7) - FU.amp * (landRidge(x, z) - 0.5));
      },
      tint: (x, z, c) => {
        const k = fieldK(x, z);
        if (k <= 0.001) return;
        const ridge = oldRidge(z) / O.ridgeAmp;
        cTmp.copy(cSoil).lerp(cStraw, 0.25 + 0.5 * ridge * (0.6 + 0.4 * N.noise2(x * 0.4 + 9, z * 0.4)));
        cTmp.lerp(cFrost, O.frostAmt * smooth(-0.3, 0.7, N.noise2(x * 1.7 - 3, z * 1.7 + 5) + 0.3 * ridge));
        c.lerp(cTmp, k * O.mix);
      },
    },
  });
  const { scene, land } = st;
  st.lights.key.color.set(S.keyColor);
  // 땅 풀 무더기 층(stage_tufts_*)은 숨김 — 밭 전체 옛 이랑 위 옛 작물이 그 자리를 채움 (3월 "밭 새싹"과 같은 방식, _land.js 그대로)
  scene.traverse((o) => { if (o.name.startsWith('stage_tufts_')) o.visible = false; });
  land.mesh.raycast = () => {};            // 이동마다 하는 무대 레이캐스트에서 큰 땅 메시 제외 (클릭은 광선 ↔ 평면으로 직접)
  scene.traverse((o) => { if (o.isInstancedMesh) o.raycast = () => {}; });

  // ---------- 달 (분위기) ----------
  const MO = S.moon;
  const glowTex = glowTexture(THREE);
  const moonDir = new THREE.Vector3(...MO.dir).normalize();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: MO.color, fog: false, depthWrite: false, toneMapped: false }));
  moon.scale.setScalar(MO.size);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: MO.haloColor, fog: false, depthWrite: false, transparent: true, opacity: MO.haloOpacity, blending: THREE.AdditiveBlending,
  }));
  moonHalo.scale.setScalar(MO.halo);
  for (const s of [moonHalo, moon]) { s.position.copy(moonDir).multiplyScalar(MO.dist); s.raycast = () => {}; s.renderOrder = -0.5; scene.add(s); }
  moon.material.transparent = true;

  // ---------- 쟁기 길: 칸 줄 passes를 왕복 (줄 끝 = 반원으로 다음 줄) ----------
  const colX = (i) => AX0 + (i + 0.5) * CELL;
  const path = buildPath(P, AZ0, AZ1, colX);
  const PLOW_END = path.end;

  // ---------- 주 WFC: 쟁기가 칸에 처음 들어간 시각 → 미리 풀어 결정 기록 ----------
  const touch = new Float64Array(NCELL).fill(Infinity);
  for (const sg of path.segs) {
    if (!sg.pass) continue;
    const dir = Math.sign(sg.zb - sg.za);
    for (let j = 0; j < ROWS; j++) {
      const enter = dir > 0 ? AZ0 + j * CELL : AZ0 + (j + 1) * CELL;
      const u = clamp01((enter - sg.za) / (sg.zb - sg.za));
      const c = j * COLS + sg.col;
      touch[c] = Math.min(touch[c], lerp(sg.t0, sg.t1, u));
    }
  }
  const W = S.wfc;
  const wfc = solveWFC({ cols: COLS, rows: ROWS, weights: W.weights, touch, plowEnd: PLOW_END, stepDt: W.stepDt, spreadDur: W.spreadDur, seed: W.seed });
  const tDec = Float32Array.from(wfc.tDecide, (t) => Math.max(t, 0.02));
  const decSorted = Array.from(tDec).sort((a, b) => a - b);
  const WFC_END = decSorted[NCELL - 1];

  // ---------- 고랑 타일 = 입체 흙 둔덕 (메시 1개, 칸마다 그 타일 능선을 정점에 새겨 둠) ----------
  const tiles = new THREE.Mesh(tileGeometry(THREE, { S, TL, A, COLS, ROWS, CELL, AX0, AZ1, land, wfc, tDec, N }), tileMaterial(THREE, TL));
  tiles.name = 'm11_furrow_tiles';
  tiles.receiveShadow = true;
  tiles.castShadow = false;                 // 정점 변형이 그림자 패스에 없음
  tiles.frustumCulled = false;
  tiles.raycast = () => {};
  scene.add(tiles);
  const TU = tiles.material.userData.u;

  // ---------- 옛 작물: 밭 전체 옛 이랑 꼭대기에 줄지어 (작물 하나 = 3D Voronoi 조각들, GPU에서 tau로 갈라져 가라앉음) ----------
  //   갈라짐 시각 = 가장 먼저 닿는 쟁기 줄에서 crackSpeed로 퍼짐 → 칸 밖 옛 작물도 모두 흙으로 (사용자 2026-12-10 ★ 1A)
  const rand = mulberry32(1111);
  const crops = [];
  const span = fieldR + LC.edgeSoft;
  const zStart = rowZ(0) - Math.ceil((rowZ(0) + span) / CR.rowGap) * CR.rowGap;
  const xStart = AX0 + CR.gap * 0.5 - Math.ceil((AX0 + span) / CR.gap) * CR.gap;
  for (let z = zStart; z <= span; z += CR.rowGap) {
    for (let x = xStart; x <= span; x += CR.gap) {
      const cx = x + (rand() * 2 - 1) * CR.jitter, cz = z + (rand() * 2 - 1) * CR.jitter;
      const k = fieldK(cx, cz);
      if (k < CR.edge || rand() > lerp(CR.edgeKeep, 1, smooth(CR.edge, 1, k))) continue;   // 밭 가장자리는 듬성듬성
      crops.push({
        x: cx, z: cz, y: land.heightAt(cx, cz) - 0.03,
        s: lerp(CR.scale[0], CR.scale[1], rand()), yaw: rand() * Math.PI * 2, lean: (rand() * 2 - 1) * CR.lean,
        at: path.crackAt(cx, cz, CR.crackSpeed) + rand() * CR.jitterAt, seed: rand(), left: rand() < CR.leftCrops ? 1 : 0,
      });
    }
  }
  const CROPS_DONE = Math.max(...crops.map((c) => c.at)) + CR.breakDur;
  const SPK = S.sparkle;
  const FADE_AT = Math.max(WFC_END + TL.rise, CROPS_DONE) + SPK.hold;
  const TOTAL = FADE_AT + SPK.fade;
  const U = {
    uTau: TU.uTau,
    uTime: { value: 0 },
    uBreak: { value: CR.breakDur },
    uLeftShare: { value: CR.leftShards },
    uFadeAt: { value: FADE_AT },
    uFadeDur: { value: SPK.fade },
    uGlowCol: { value: new THREE.Color(CR.glow) },
    uNightCol: { value: new THREE.Color(CR.night).multiplyScalar(CR.nightGlow) },
    uToss: { value: new THREE.Vector2(CR.toss, CR.tossOut) },
    uScale: { value: 1 },
  };
  const cropRoot = await ctx.loadGLB('models/m11_oldcrop.glb');
  const shardParts = shardGeometries(THREE, cropRoot, CR.shards, mulberry32(77));
  const aAt = Float32Array.from(crops, (c) => c.at), aSeed = Float32Array.from(crops, (c) => c.seed), aLeft = Float32Array.from(crops, (c) => c.left);
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    for (const part of shardParts) {
      const geo = part.geo;
      geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(aAt, 1));
      geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
      geo.setAttribute('aLeft', new THREE.InstancedBufferAttribute(aLeft, 1));
      const im = new THREE.InstancedMesh(geo, shardMaterial(part.material, U), crops.length);
      im.name = `m11_${part.name || 'oldcrop'}`;
      im.castShadow = false;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.raycast = () => {};
      crops.forEach((c, i) => {
        e.set(0, c.yaw, c.lean, 'YXZ');
        im.setMatrixAt(i, m4.compose(p3.set(c.x, c.y, c.z), q.setFromEuler(e), s3.setScalar(c.s)));
      });
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
    }
  }

  // 남은 조각 빛 (Points 하나): 조각이 내려앉은 뒤 반짝이다 FADE_AT에 다 같이 사라짐
  const left = crops.filter((c) => c.left);
  const spark = glowPoints(THREE, {
    pos: left.flatMap((c) => [c.x, c.y + 0.3, c.z]), a: left.map((c) => c.at), b: left.map((c) => c.seed * 40),
    size: SPK.size, color: SPK.color, opacity: SPK.opacity, U,
    body: /* glsl */`
      float settled = smoothstep(uBreak, uBreak + 0.8, uTau - aA);
      float fade = smoothstep(uFadeAt, uFadeAt + uFadeDur, uTau);
      vI = settled * (1.0 - fade) * (0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * 2.3 + aB), 2.0));`,
  });
  spark.name = 'm11_leftover_glow';
  spark.renderOrder = 3;
  scene.add(spark);

  // ---------- 흙먼지: 쟁기 날이 지나는 시각에 튀어 흐려짐 (GPU) ----------
  const DU = S.dust;
  {
    const pos = [], a = [], b = [], vel = [];
    const r = mulberry32(2211);
    for (const sg of path.segs) {
      if (!sg.pass) continue;
      const n = Math.round(sg.len * DU.perM), dz = Math.sign(sg.zb - sg.za);
      for (let k = 0; k < n; k++) {
        const u = r(), z = lerp(sg.za, sg.zb, u), x = sg.x + (r() * 2 - 1) * CELL * 0.45;
        pos.push(x, land.heightAt(x, z) + DU.y, z);
        a.push(lerp(sg.t0, sg.t1, u) + r() * DU.spread);
        b.push(DU.life * (0.7 + r() * 0.6));
        vel.push((r() * 2 - 1) * DU.side, DU.up * (0.5 + r()), -dz * r() * DU.back);
      }
    }
    const dust = glowPoints(THREE, {
      pos, a, b, extra: { aVel: [vel, 3] }, size: DU.size, color: DU.color, opacity: DU.opacity, U, additive: false,
      head: 'attribute vec3 aVel;',
      body: /* glsl */`
        float since = uTau - aA;
        float k = since / aB;
        vI = step(0.0, since) * step(k, 1.0) * smoothstep(0.0, 0.08, since) * (1.0 - smoothstep(0.3, 1.0, k));
        float s = max(since, 0.0);
        p += aVel * (1.0 - exp(-s * ${DU.drag.toFixed(3)})) / ${DU.drag.toFixed(3)} - vec3(0.0, ${DU.fall.toFixed(3)} * s * s, 0.0);
        sz *= 0.6 + 1.4 * clamp(k, 0.0, 1.0);`,
    });
    dust.name = 'm11_dust';
    dust.renderOrder = 2;
    scene.add(dust);
  }

  // ---------- MAY 서리 반짝임: 옛 밭 + 빈 흙 위 (그 칸이 정해지면 꺼짐) ----------
  const FR = S.frost;
  {
    const pos = [], a = [], b = [];
    const r = mulberry32(4411);
    for (let k = 0; k < FR.count; k++) {
      const ang = r() * Math.PI * 2, rr = Math.sqrt(r()) * (fieldR + 2);
      const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
      pos.push(x, land.heightAt(x, z) + 0.03, z);
      const i = Math.floor((x - AX0) / CELL), j = Math.floor((z - AZ0) / CELL);
      a.push(i >= 0 && i < COLS && j >= 0 && j < ROWS ? tDec[j * COLS + i] : NEVER);
      b.push(r() * 60);
    }
    const frost = glowPoints(THREE, {
      pos, a, b, size: FR.size, color: FR.color, opacity: FR.opacity, U,
      body: /* glsl */`
        float tw = pow(0.5 + 0.5 * sin(uTime * (${FR.speed.toFixed(3)} + fract(aB * 7.3) * 2.0) + aB), ${FR.sharp.toFixed(1)});
        vI = (0.08 + 0.92 * tw) * (1.0 - smoothstep(0.0, 0.25, uTau - aA));
        sz *= 0.5 + 1.0 * tw;`,
    });
    frost.name = 'm11_frost_glint';
    frost.renderOrder = 1;
    scene.add(frost);
  }

  // ---------- 쟁기 (등불 = 밤의 초점) ----------
  const plow = await ctx.loadGLB('models/m11_plow.glb');
  plow.name = 'm11_plow';
  plow.scale.setScalar(P.scale);
  plow.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.raycast = () => {}; } });
  const lamp = new THREE.PointLight(P.lamp.color, P.lamp.intensity, P.lamp.distance, P.lamp.decay);
  lamp.position.set(P.lamp.back / P.scale, P.lamp.y / P.scale, 0);
  plow.add(lamp);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: P.glow.color, transparent: true, opacity: P.glow.opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  lampGlow.scale.setScalar(P.glow.size / P.scale);
  lampGlow.position.copy(lamp.position);
  lampGlow.raycast = () => {};
  plow.add(lampGlow);
  scene.add(plow);

  // ---------- 타임라인 ----------
  let tau = 0, running = false, applied = -1, alive = true, shownK = -1, shownPhase = '';
  let down = null;
  function apply(t) {
    TU.uTau.value = t;
    const [x, z, yaw] = path.poseAt(t);
    const moving = t > 0 && t < PLOW_END;
    plow.position.set(x, land.heightAt(x, z) + (moving ? Math.abs(Math.sin(t * 11)) * P.bob : 0), z);
    plow.rotation.y = yaw;
    applied = t;
  }
  apply(0);

  function decidedAt(t) {   // 결정된 칸 수 (이진 탐색)
    let lo = 0, hi = NCELL;
    while (lo < hi) { const m = (lo + hi) >> 1; if (decSorted[m] <= t) lo = m + 1; else hi = m; }
    return lo;
  }
  function hint() {
    if (!running && tau === 0) return;
    const k = decidedAt(tau);
    const ph = tau >= TOTAL ? 'done' : k >= NCELL ? 'left' : 'run';
    if (k === shownK && ph === shownPhase) return;
    shownK = k; shownPhase = ph;
    if (ph === 'run') ctx.ui.setHint(`쟁기가 지나간 칸부터 새 고랑이 정해집니다. (${k} / ${NCELL})`);
    else if (ph === 'left') ctx.ui.setHint(`가져가지 못한 조각이 서리 위에서 반짝입니다. (${NCELL} / ${NCELL})`);
    else ctx.ui.setHint(`새 밭이 정해졌습니다. (${NCELL} / ${NCELL})`);
  }
  function start() {
    tau = 0;
    running = true;
    shownK = -1; shownPhase = '';
    apply(0);
    hint();
  }

  const dbs = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  const C = S.camera;
  return {
    scene,
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    update(dt, t) {
      const end = ctx.perf.time('m11');
      U.uTime.value = t;
      ctx.renderer.getDrawingBufferSize(dbs);
      U.uScale.value = dbs.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
      if (running) {
        tau = Math.min(TOTAL, tau + dt);
        if (tau >= TOTAL) {
          running = false;
          hint();
          if (alive) ctx.ui.stamp();
        } else hint();
      }
      if (tau !== applied) apply(tau);
      lamp.intensity = P.lamp.intensity * (0.92 + 0.08 * Math.sin(t * 7.3) * Math.sin(t * 3.1));
      end();
    },
    onExit() {
      alive = false;             // 이탈: 도장 무시 — 장면은 hide()에서 dispose, 다시 오면 처음부터
      down = null;
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') { down = { x: ev.native.clientX, y: ev.native.clientY, t: performance.now() }; return; }
      if (ev.type !== 'up' || !down) return;
      const moved = Math.hypot(ev.native.clientX - down.x, ev.native.clientY - down.y);
      const quick = performance.now() - down.t < 600;
      down = null;
      if (moved > 6 || !quick || running) return;     // 드래그(궤도 카메라)·진행 중 제외
      if (!ev.ray.intersectPlane(ground, hitP) || Math.hypot(hitP.x, hitP.z) > fieldR + 6) return;
      start();                                         // 처음 = 쟁기 출발, 다 끝난 뒤 = 처음부터 다시 (도장은 한 번)
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      st.dispose();
    },
  };
}

// =====================================================================================
// 쟁기 길: 줄(pass) = 칸 열을 따라 갈아엎음(직선, ∓Z — 첫 줄은 관람자 쪽에서 멀어짐), 사이 = 반원으로 다음 열.
// 위치·방향·갈라짐 시각 = 시간의 함수
// =====================================================================================
function buildPath(P, AZ0, AZ1, colX) {
  const zN = AZ1 + P.margin, zF = AZ0 - P.margin;    // 관람자 쪽 끝 · 먼 쪽 끝
  const segs = [];
  let t = 0;
  P.passes.forEach((i, k) => {
    const x = colX(i);
    const dir = k % 2 ? 1 : -1;                        // −1 = 멀어짐(−Z)
    let za = dir < 0 ? zN : zF;
    const zb = dir < 0 ? zF : zN;
    if (k === 0) za -= dir * P.park;
    const len = Math.abs(zb - za);
    segs.push({ pass: true, col: i, x, za, zb, len, t0: t, t1: t + len / P.speed });
    t += len / P.speed;
    if (k < P.passes.length - 1) {
      const x1 = colX(P.passes[k + 1]);
      const hx = (x - x1) / 2, r = Math.abs(hx);
      const len2 = Math.PI * r;
      segs.push({ pass: false, cx: (x + x1) / 2, cz: zb, hx, r, s: dir, len: len2, t0: t, t1: t + len2 / P.turnSpeed });
      t += len2 / P.turnSpeed;
    }
  });
  const end = t;
  const segAt = (tt) => segs.find((sg) => tt <= sg.t1) || segs[segs.length - 1];
  return {
    segs, end,
    /** [x, z, yaw] — glb 진행 방향 +X → rotation.y = atan2(−dz, dx) */
    poseAt(tt) {
      const c = Math.min(Math.max(tt, 0), end);
      const sg = segAt(c);
      const u = clamp01((c - sg.t0) / (sg.t1 - sg.t0));
      if (sg.pass) return [sg.x, lerp(sg.za, sg.zb, u), sg.zb < sg.za ? Math.PI / 2 : -Math.PI / 2];
      const th = Math.PI * u;
      const x = sg.cx + sg.hx * Math.cos(th), z = sg.cz + sg.s * sg.r * Math.sin(th);
      return [x, z, Math.atan2(-sg.s * sg.r * Math.cos(th), -sg.hx * Math.sin(th))];
    },
    /**
     * 땅 (x, z)가 갈라지는 시각 = 쟁기 줄마다 (그 줄의 가장 가까운 점을 쟁기가 지나는 시각 + 거기서 떨어진 거리 / 빠르기)의 최솟값
     * — 갈라짐이 쟁기 뒤에서 밭 전체로 번짐 (칸 밖 먼 쪽은 줄 끝에서 퍼짐)
     */
    crackAt(x, z, speed) {
      let best = Infinity;
      for (const sg of segs) {
        if (!sg.pass) continue;
        const cz = Math.min(Math.max(z, Math.min(sg.za, sg.zb)), Math.max(sg.za, sg.zb));
        const t = lerp(sg.t0, sg.t1, (cz - sg.za) / (sg.zb - sg.za)) + Math.hypot(x - sg.x, z - cz) / speed;
        if (t < best) best = t;
      }
      return best;
    },
  };
}

// =====================================================================================
// 주 알고리즘: Wave Function Collapse (#42) — works/m11.js solveWFC (이웃 = 직사각 칸, N = 먼 쪽 j − 1)
// =====================================================================================
/**
 * 칸마다 남은 타일 후보 = 8비트 마스크. 이웃 변 고랑 유무가 같아야 함(인접 제약) → 결정할 때마다 AC-3 전파.
 * 고르는 칸 = 가중치 Shannon 엔트로피가 가장 낮은 칸 — 쟁기가 끝나기 전에는 쟁기가 지나간 칸만 후보.
 * 모순이면 다음 시드로 다시(결정적). 결과 = 칸마다 타일·결정 시각·순서.
 */
function solveWFC({ cols, rows, weights, touch, plowEnd, stepDt, spreadDur, seed, maxTries = 400 }) {
  const n = cols * rows;
  const T = TILE_EDGES.length;
  const FULL = (1 << T) - 1;
  const DIRS = [1, 2, 4, 8];
  const OPP = [4, 8, 1, 2];
  const allow = DIRS.map((d, di) => {
    const arr = new Uint16Array(1 << T);
    for (let m = 1; m < (1 << T); m++) {
      let out = 0;
      for (let a = 0; a < T; a++) {
        if (!(m & (1 << a))) continue;
        const ea = (TILE_EDGES[a] & d) ? 1 : 0;
        for (let b = 0; b < T; b++) if (((TILE_EDGES[b] & OPP[di]) ? 1 : 0) === ea) out |= 1 << b;
      }
      arr[m] = out;
    }
    return arr;
  });
  const H = new Float64Array(1 << T);
  for (let m = 1; m < (1 << T); m++) {
    let sw = 0, swl = 0;
    for (let a = 0; a < T; a++) if (m & (1 << a)) { sw += weights[a]; swl += weights[a] * Math.log(weights[a]); }
    H[m] = Math.log(sw) - swl / sw;
  }
  const nb = (c, di) => {
    const i = c % cols, j = (c / cols) | 0;
    if (di === 0) return j > 0 ? c - cols : -1;          // N 먼 쪽
    if (di === 1) return i + 1 < cols ? c + 1 : -1;      // E
    if (di === 2) return j + 1 < rows ? c + cols : -1;   // S 관람자 쪽
    return i > 0 ? c - 1 : -1;                           // W
  };
  const touchSorted = [...touch].filter((v) => v < Infinity).sort((a, b) => a - b);
  for (let attempt = 0; attempt < maxTries; attempt++) {
    const rand = mulberry32(seed + attempt * 7919);
    const opt = new Uint16Array(n).fill(FULL);
    const tile = new Int8Array(n).fill(-1);
    const tDecide = new Float64Array(n).fill(NEVER);
    const order = new Int32Array(n).fill(-1);
    const noise = Float64Array.from({ length: n }, () => rand() * 1e-3);
    let t = 0, k = 0, spreadDt = 0, ok = true;
    const propagate = (start) => {
      const stack = [start];
      while (stack.length) {
        const c = stack.pop();
        for (let di = 0; di < 4; di++) {
          const m = nb(c, di);
          if (m < 0 || tile[m] >= 0) continue;
          const nm = opt[m] & allow[di][opt[c]];
          if (nm === opt[m]) continue;
          if (nm === 0) return false;
          opt[m] = nm;
          stack.push(m);
        }
      }
      return true;
    };
    while (k < n) {
      const all = t >= plowEnd;
      if (all && spreadDt === 0) spreadDt = spreadDur / Math.max(1, n - k);
      let best = -1, bh = Infinity;
      for (let c = 0; c < n; c++) {
        if (tile[c] >= 0 || (!all && !(touch[c] <= t))) continue;
        const h = H[opt[c]] + noise[c];
        if (h < bh) { bh = h; best = c; }
      }
      if (best < 0) {
        const next = touchSorted.find((v) => v > t);
        t = next !== undefined && next < plowEnd ? next : plowEnd;
        continue;
      }
      const m = opt[best];
      let sw = 0;
      for (let a = 0; a < T; a++) if (m & (1 << a)) sw += weights[a];
      let r = rand() * sw, pick = 0;
      for (let a = 0; a < T; a++) {
        if (!(m & (1 << a))) continue;
        pick = a;
        r -= weights[a];
        if (r <= 0) break;
      }
      opt[best] = 1 << pick;
      tile[best] = pick;
      tDecide[best] = t;
      order[best] = k++;
      if (!propagate(best)) { ok = false; break; }
      t += all ? spreadDt : stepDt;
    }
    if (ok) return { tile, tDecide, order, end: t, attempt, nb };
  }
  throw new Error('m11 WFC: no solution');
}

// =====================================================================================
// 고랑 타일 둔덕: 칸마다 seg × seg 격자, 정점에 (옛 땅 높이 · 능선 높이 · 흙덩이 · 칸 안 uv · 결정 시각 · 이웃 4칸 결정 시각)
// =====================================================================================
/** 칸 안 uv(u: W 0 → E 1, v: S 0 → N 1)에서 고랑 가운데선까지 거리 (변 가운데를 지나는 직선·사분원 — 변에서는 모두 |u − 0.5|) */
function furrowDist(m, u, v) {
  const arc = (cx, cy) => Math.abs(Math.hypot(u - cx, v - cy) - 0.5);
  switch (m) {
    case 5: return Math.abs(u - 0.5);
    case 10: return Math.abs(v - 0.5);
    case 15: return Math.min(Math.abs(u - 0.5), Math.abs(v - 0.5));
    case 3: return arc(1, 1);
    case 6: return arc(1, 0);
    case 12: return arc(0, 0);
    case 9: return arc(0, 1);
    default: return 1e3;
  }
}

function tileGeometry(THREE, o) {
  const { TL, COLS, ROWS, CELL, AX0, AZ1, land, wfc, tDec, N } = o;
  const g = TL.seg, nv = (g + 1) * (g + 1);
  const total = COLS * ROWS * nv;
  const pos = new Float32Array(total * 3), aBase = new Float32Array(total), aRidge = new Float32Array(total), aClod = new Float32Array(total);
  const aUV = new Float32Array(total * 2), aCell = new Float32Array(total * 2), aNb = new Float32Array(total * 4);
  const idx = [];
  let p = 0;
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const c = j * COLS + i;
      const m = TILE_EDGES[wfc.tile[c]];
      const nbT = [0, 1, 2, 3].map((di) => { const q = wfc.nb(c, di); return q < 0 ? NEVER : tDec[q]; });
      const rnd = ((c * 9301 + 49297) % 233280) / 233280;
      const base = p;
      for (let b = 0; b <= g; b++) {
        for (let a = 0; a <= g; a++) {
          const u = a / g, v = b / g;
          const x = AX0 + (i + u) * CELL, z = AZ1 - (ROWS - 1 - j + v) * CELL;   // v 1 = N(먼 쪽, −Z)
          const d = furrowDist(m, u, v);
          const ridge = d < TL.halfW ? Math.pow(1 - (d / TL.halfW) ** 2, TL.sharp) : 0;
          const clod = TL.clod * (0.55 + 0.45 * N.noise2(x * TL.clodScale, z * TL.clodScale)) * (0.6 + 0.4 * ridge);
          pos[p * 3] = x; pos[p * 3 + 1] = 0; pos[p * 3 + 2] = z;
          aBase[p] = land.heightAt(x, z);
          aRidge[p] = ridge * TL.height;
          aClod[p] = clod;
          aUV[p * 2] = u; aUV[p * 2 + 1] = v;
          aCell[p * 2] = tDec[c]; aCell[p * 2 + 1] = rnd;
          aNb.set(nbT, p * 4);
          p++;
        }
      }
      for (let b = 0; b < g; b++) {
        for (let a = 0; a < g; a++) {
          const k0 = base + b * (g + 1) + a, k1 = k0 + 1, k2 = k0 + g + 1, k3 = k2 + 1;
          idx.push(k0, k1, k2, k1, k3, k2);   // v가 −Z로 늘어남 → 위(+Y)에서 반시계
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aBase', new THREE.BufferAttribute(aBase, 1));
  geo.setAttribute('aRidge', new THREE.BufferAttribute(aRidge, 1));
  geo.setAttribute('aClod', new THREE.BufferAttribute(aClod, 1));
  geo.setAttribute('aUV', new THREE.BufferAttribute(aUV, 2));
  geo.setAttribute('aCell', new THREE.BufferAttribute(aCell, 2));
  geo.setAttribute('aNb', new THREE.BufferAttribute(aNb, 4));
  geo.setIndex(total > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 40);
  return geo;
}

/** 둔덕 재질: Standard(평면 음영 = 흙덩이 면) + 정점 셰이더가 결정 시각부터 easeOutBack으로 솟게, 결정 순간 따뜻한 빛 */
function tileMaterial(THREE, TL) {
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.96, metalness: 0, flatShading: true });
  const u = {
    uTau: { value: 0 },
    uRise: { value: TL.rise }, uLift: { value: TL.lift }, uCap: { value: TL.cap }, uRag: { value: TL.ragged }, uHeight: { value: TL.height },
    uSoil: { value: new THREE.Color(TL.soil) }, uRidgeCol: { value: new THREE.Color(TL.ridge) },
    uEmis: { value: new THREE.Color(TL.emissive) }, uFlash: { value: new THREE.Color(TL.flash) },
    uFlashDur: { value: TL.flashDur }, uFlashAmt: { value: TL.flashAmt },
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = /* glsl */`
      attribute float aBase; attribute float aRidge; attribute float aClod;
      attribute vec2 aUV; attribute vec2 aCell; attribute vec4 aNb;
      uniform float uTau, uRise, uLift, uCap;
      varying vec2 vUV; varying vec2 vXZ; varying float vSince; varying float vRidgeK; varying vec4 vDEdge;
      flat varying vec4 vOpen;
    ` + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        float since = uTau - aCell.x;
        float kr = clamp(since / uRise, 0.0, 1.0);
        float bk = kr - 1.0;
        float rise = since < 0.0 ? 0.0 : 1.0 + 2.70158 * bk * bk * bk + 1.70158 * bk * bk;   // easeOutBack
        vec4 open = step(aNb, vec4(uTau));                       // 1 = 그 변 이웃이 이미 정해짐
        vec4 dEdge = vec4(1.0 - aUV.y, 1.0 - aUV.x, aUV.y, aUV.x);   // N E S W 변까지 (칸 비율)
        vec4 cap = mix(smoothstep(vec4(0.0), vec4(uCap), dEdge), vec4(1.0), open);
        float capK = cap.x * cap.y * cap.z * cap.w;
        transformed.y = since < 0.0 ? aBase - 1.0 : aBase + uLift + (aClod + aRidge * capK) * rise;
        vUV = aUV; vXZ = position.xz; vSince = since; vRidgeK = aRidge * capK * min(rise, 1.0); vDEdge = dEdge; vOpen = open;`);
    sh.fragmentShader = /* glsl */`
      uniform float uRag, uHeight, uFlashDur, uFlashAmt;
      uniform vec3 uSoil, uRidgeCol, uEmis, uFlash;
      varying vec2 vUV; varying vec2 vXZ; varying float vSince; varying float vRidgeK; varying vec4 vDEdge;
      flat varying vec4 vOpen;
      float m11h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float m11n(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(m11h(i), m11h(i + vec2(1, 0)), f.x), mix(m11h(i + vec2(0, 1)), m11h(i + vec2(1, 1)), f.x), f.y);
      }
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        if (vSince < 0.0) discard;
        // 아직 안 정해진 이웃 쪽 가장자리 = 들쭉날쭉 (흙이 그쪽으로 아직 덜 넘어감 — 격자 선이 생기지 않게)
        float rag = uRag * (0.25 + 0.75 * m11n(vXZ * 3.1));
        vec4 cut = (1.0 - vOpen) * step(vDEdge, vec4(rag));
        if (cut.x + cut.y + cut.z + cut.w > 0.0) discard;
        float rk = clamp(vRidgeK / uHeight, 0.0, 1.0);
        vec3 soil = mix(uSoil, uRidgeCol, smoothstep(0.15, 0.95, rk));
        soil *= 0.85 + 0.3 * m11n(vXZ * 6.0);
        diffuseColor.rgb = soil;`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += uEmis + uFlash * uFlashAmt * exp(-max(vSince, 0.0) / uFlashDur) * (0.4 + 0.6 * rk);`);
  };
  mat.customProgramCacheKey = () => 'm11-tiles';
  return mat;
}

// =====================================================================================
// 보조 Voronoi (효과): 작물 하나의 3D Voronoi 조각 — works/m11.js shardGeometries · shardMaterial
// =====================================================================================
function shardGeometries(THREE, root, K, rand) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const parts = meshes.map((m) => {
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    return { name: m.name, material: m.material, geo };
  });
  const cents = [];
  for (const part of parts) {
    const p = part.geo.attributes.position;
    for (let t = 0; t < p.count / 3; t++) {
      cents.push([0, 1, 2].map((ax) => (p.getComponent(t * 3, ax) + p.getComponent(t * 3 + 1, ax) + p.getComponent(t * 3 + 2, ax)) / 3));
    }
  }
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const seeds = [cents[Math.floor(rand() * cents.length)]];
  const minD = cents.map((c) => d2(c, seeds[0]));
  while (seeds.length < K) {   // 가장 먼 점 고르기 (조각이 작물 전체에 고르게)
    let bi = 0;
    for (let i = 1; i < cents.length; i++) if (minD[i] > minD[bi]) bi = i;
    seeds.push(cents[bi]);
    for (let i = 0; i < cents.length; i++) minD[i] = Math.min(minD[i], d2(cents[i], cents[bi]));
  }
  const nearest = (c) => { let b = 0; for (let k = 1; k < seeds.length; k++) if (d2(c, seeds[k]) < d2(c, seeds[b])) b = k; return b; };
  const sum = seeds.map(() => [0, 0, 0, 0]);
  const ids = cents.map((c) => { const k = nearest(c); sum[k][0] += c[0]; sum[k][1] += c[1]; sum[k][2] += c[2]; sum[k][3] += 1; return k; });
  const center = sum.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [0, 0, 0]));
  let ti = 0;
  for (const part of parts) {
    const n = part.geo.attributes.position.count;
    const aShard = new Float32Array(n), aShardC = new Float32Array(n * 3);
    for (let t = 0; t < n / 3; t++, ti++) {
      const k = ids[ti];
      for (let v = 0; v < 3; v++) { aShard[t * 3 + v] = k; aShardC.set(center[k], (t * 3 + v) * 3); }
    }
    part.geo.setAttribute('aShard', new THREE.BufferAttribute(aShard, 1));
    part.geo.setAttribute('aShardC', new THREE.BufferAttribute(aShardC, 3));
  }
  return parts;
}

function shardMaterial(src, U) {
  const mat = src.clone();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = /* glsl */`
      attribute float aShard; attribute vec3 aShardC; attribute float aAt; attribute float aSeed; attribute float aLeft;
      uniform float uTau, uTime, uBreak, uLeftShare, uFadeAt, uFadeDur;
      uniform vec2 uToss;
      varying float vGlow;
      float m11h(float n) { return fract(sin(n) * 43758.5453123); }
      vec3 m11rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
    ` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        #include <beginnormal_vertex>
        float m11_sid = aSeed * 131.0 + aShard * 17.3;
        float m11_keep = aLeft * step(m11h(m11_sid + 0.7), uLeftShare);
        float m11_su = clamp((uTau - aAt - m11h(m11_sid + 5.3) * 0.18) / uBreak, 0.0, 1.0);
        float m11_se = m11_su * m11_su * (3.0 - 2.0 * m11_su);
        float m11_a1 = m11h(m11_sid + 1.7) * 6.28318;
        vec3 m11_sAxis = normalize(vec3(cos(m11_a1), (m11h(m11_sid + 2.9) - 0.5) * 0.6, sin(m11_a1)));
        vec2 m11_hz = aShardC.xz + vec2(cos(m11_a1 * 1.3), sin(m11_a1 * 1.3)) * 0.15;
        vec3 m11_outDir = vec3(m11_hz.x, 0.0, m11_hz.y) / max(length(m11_hz), 1e-4);
        float m11_sAng = m11_se * mix(0.9 + m11h(m11_sid + 4.1) * 1.8, 1.5, m11_keep);
        float m11_sink = smoothstep(0.3, 1.0, m11_su) * (1.0 - m11_keep);
        float m11_fade = m11_keep * smoothstep(uFadeAt, uFadeAt + uFadeDur, uTau);
        float m11_sScale = (1.0 - 0.55 * m11_sink) * (1.0 - m11_fade);
        vec3 m11_sOff = m11_outDir * m11_se * mix(0.25 * uToss.y, 0.6, m11_keep) + vec3(0.0, sin(m11_se * 3.14159) * uToss.x * (0.6 + 0.8 * m11h(m11_sid + 6.2)), 0.0)
                  - vec3(0.0, m11_sink * (aShardC.y + 0.6) + m11_keep * m11_se * max(aShardC.y - 0.06, 0.0) + m11_fade * 0.15, 0.0);
        objectNormal = m11rot(objectNormal, m11_sAxis, m11_sAng);
        float m11_settled = smoothstep(uBreak, uBreak + 0.6, uTau - aAt);
        float m11_sFlash = step(0.0001, m11_su) * (1.0 - smoothstep(0.0, 0.3, m11_su));
        float m11_tw = 0.5 + 0.5 * sin(uTime * (2.0 + m11h(m11_sid + 8.0) * 2.5) + m11_sid);
        vGlow = m11_sFlash * 0.6 + m11_keep * m11_settled * (0.1 + 0.35 * m11_tw) * (1.0 - m11_fade);`)
      .replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        transformed = m11rot(transformed - aShardC, m11_sAxis, m11_sAng) * m11_sScale + aShardC + m11_sOff;`);
    shader.fragmentShader = /* glsl */`
      varying float vGlow;
      uniform vec3 uGlowCol;
      uniform vec3 uNightCol;
    ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += uNightCol + uGlowCol * vGlow;`);
  };
  mat.customProgramCacheKey = () => 'm11-shard';
  return mat;
}

// =====================================================================================
// 작은 부품
// =====================================================================================
/**
 * 가산(또는 보통) 빛 점 Points — 정점 셰이더 body가 p(위치)·sz(크기 배율)·vI(세기)를 정함. aA·aB = 점마다 값 2개.
 * 크기 = size(m) × uScale / 깊이 (uScale = 화면 높이 / 2 / tan(fov/2), 무대가 매 프레임 넣음)
 */
function glowPoints(THREE, o) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(o.a, 1));
  geo.setAttribute('aB', new THREE.Float32BufferAttribute(o.b, 1));
  for (const [k, [arr, n]] of Object.entries(o.extra || {})) geo.setAttribute(k, new THREE.Float32BufferAttribute(arr, n));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...o.U, uSize: { value: o.size }, uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: o.opacity } },
    vertexShader: /* glsl */`
      attribute float aA; attribute float aB; ${o.head || ''}
      uniform float uTau, uTime, uBreak, uFadeAt, uFadeDur, uScale, uSize;
      varying float vI;
      void main() {
        vec3 p = position; float sz = 1.0; vI = 0.0;
        ${o.body}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = vI > 0.002 ? min(uSize * sz * uScale / max(-mv.z, 0.3), 48.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vI;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a *= a;
        gl_FragColor = vec4(uColor, a * vI * uOpacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.raycast = () => {};
  return pts;
}

function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
