// 11월 · 쇄신 — 갈아엎기·새 밭. 설계 = .claude/skills/design-works/m11.md (§배치 2 퀄업 + §배치 3 재기획: 보이게)
// 주 Wave Function Collapse(#42): 밭 전체 = 부채꼴 격자(로그-극좌표, 칸 ≈ 정사각). 새 고랑 청사진 타일
//   (빈 칸·직선·굽은 고랑·교차)이 이웃 변을 맞추는 제약으로, 쟁기가 지나간 칸부터 엔트로피 낮은 칸 순서로 결정된다.
//   시드 고정으로 미리 한 번 풀어 결정 시각·순서를 데이터 텍스처에 기록 → 바닥 셰이더가 tau로 재생(되감기 = tau 거꾸로).
// 보조 Voronoi Diagram(#15): 옛 밭을 땅 조각(지터 격자 씨앗)으로 나누고 쟁기 줄에서 균열이 퍼진다. 옛 작물은
//   그 조각 시각에 맞춰 작물 하나가 3D Voronoi 조각들로 갈라져 흙으로 가라앉고, 일부 조각은 끝내 남아 반짝이다 사라짐.
// 모든 모습 = 타임라인 값 tau 하나의 함수 (GPU 유니폼). FIELD 아닌 상태에서는 갱신 없음, focus만 청사진 미리보기.
// 배치 3: 쟁기 ×1.6·18 m/s, 쟁기 날 뒤 흙 파도 띠 + 흙먼지(둘 다 tau 셰이더), 쟁기를 따라가는 카메라(ctx.view 연속 호출).
import { smooth, clamp01, lerp, clickTracker, glowTexture, meshesOf, disposeTree } from './_lib_e.js';
import { mulberry32 } from '../src/algo/noise.js';

export const month = 11;

// 타일 = 네 변(N 바깥 · E +X쪽 · S 마당 쪽 · W)에 고랑이 지나는지 비트: N=1 E=2 S=4 W=8
// 0 빈 칸 · 1 직선 N-S(지름 방향) · 2 직선 E-W(호 방향) · 3~6 굽은 고랑 NE ES SW WN · 7 교차
const TILE_EDGES = [0, 5, 10, 3, 6, 12, 9, 15];

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w11;
  const C = W.crops;
  const P = W.plow;
  const V = W.voronoi;
  const F = W.wfc;
  const S = W.sparkle;
  const group = new THREE.Group();
  group.name = 'work_m11';
  const R = ctx.sector.center.length();          // 마당 중심 = 로컬 (0, 0, R)
  const HALF = ctx.sector.span / 2;
  const IN_R = ctx.sector.innerR;
  const OUT_R = ctx.sector.outerR;
  const toLocal = (r, phi) => [r * Math.sin(phi), R - r * Math.cos(phi)];

  // ---------- 쟁기 길: 3줄 왕복 ----------
  const path = plowPath(P, R, HALF);
  const PLOW_END = path.end;

  // ---------- 주 WFC: 미리 풀어 둔 결정 기록 ----------
  const DPHI = ctx.sector.span / F.cols;
  const RINGS = Math.max(1, Math.round(Math.log(F.r1 / F.r0) / DPHI));
  const LOGQ = Math.log(F.r1 / F.r0) / RINGS;
  const cellOf = (x, z) => {
    const r = Math.hypot(x, R - z);
    const i = Math.floor((Math.atan2(x, R - z) + HALF) / DPHI);
    const j = Math.floor(Math.log(r / F.r0) / LOGQ);
    return (i < 0 || i >= F.cols || j < 0 || j >= RINGS) ? -1 : j * F.cols + i;
  };
  const touch = new Float64Array(F.cols * RINGS).fill(Infinity);   // 쟁기가 그 칸에 처음 들어간 시각
  for (const sg of path.segs) {
    if (!sg.pass) continue;
    for (let t = sg.t0; t <= sg.t1; t += 0.01) {
      const [x, z] = path.posAt(t);
      const c = cellOf(x, z);
      if (c >= 0 && touch[c] === Infinity) touch[c] = t;
    }
  }
  const wfc = solveWFC({
    cols: F.cols, rings: RINGS, weights: F.weights, touch, plowEnd: PLOW_END,
    stepDt: F.stepDt, spreadDur: F.spreadDur, seed: F.seed,
  });
  const NCELL = F.cols * RINGS;
  const WFC_END = wfc.end;
  const wfcData = new Float32Array(NCELL * 4);
  for (let c = 0; c < NCELL; c++) {
    const td = Math.max(wfc.tDecide[c], 0.02);   // tau = 0(클릭 전)에는 아무 칸도 결정되지 않음
    wfcData[c * 4] = td;
    wfcData[c * 4 + 1] = wfc.tile[c] + 8 * wfc.maskPre[c];
    wfcData[c * 4 + 2] = Math.min(Math.max(wfc.tAware[c], 0.02), td);
    wfcData[c * 4 + 3] = wfc.order[c];
  }
  const wfcTex = dataTexture(THREE, wfcData, F.cols, RINGS);

  // ---------- 보조 Voronoi: 옛 밭 땅 조각 (지터 격자 씨앗, 3×3 이웃이면 가장 가까운 씨앗이 확실) ----------
  const rand = mulberry32(1111);
  const hwMax = OUT_R * Math.tan(HALF);   // 바깥 호 쪽 반폭
  const siteMin = [-(hwMax + V.cell), -(OUT_R - R + V.cell)];
  const GX = Math.ceil((2 * hwMax + 2 * V.cell) / V.cell);
  const GZ = Math.ceil((2 * (OUT_R - R) + 2 * V.cell) / V.cell);
  const sites = new Float32Array(GX * GZ * 4);
  for (let j = 0; j < GZ; j++) {
    for (let i = 0; i < GX; i++) {
      const k = (j * GX + i) * 4;
      const x = siteMin[0] + (i + 0.5 + (rand() * 2 - 1) * V.jitter) * V.cell;
      const z = siteMin[1] + (j + 0.5 + (rand() * 2 - 1) * V.jitter) * V.cell;
      sites[k] = x;
      sites[k + 1] = z;
      sites[k + 2] = path.crackAt(x, z, V.crackSpeed);   // 이 땅 조각이 갈라지는 시각
      sites[k + 3] = rand();
    }
  }
  const siteTex = dataTexture(THREE, sites, GX, GZ);
  const siteOf = (x, z) => {
    const gi = Math.floor((x - siteMin[0]) / V.cell);
    const gj = Math.floor((z - siteMin[1]) / V.cell);
    let best = 0;
    let bd = Infinity;
    for (let j = Math.max(0, gj - 1); j <= Math.min(GZ - 1, gj + 1); j++) {
      for (let i = Math.max(0, gi - 1); i <= Math.min(GX - 1, gi + 1); i++) {
        const k = (j * GX + i) * 4;
        const d = (sites[k] - x) ** 2 + (sites[k + 1] - z) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
    }
    return best;
  };

  // ---------- 옛 작물: 호를 따라 줄지어 밭 전체에 ----------
  const crops = [];
  for (let r = C.r0; r <= C.r1 + 1e-6; r += C.rowGap) {
    const lim = HALF - Math.asin(Math.min(1, C.edge / r));
    const n = Math.max(1, Math.floor((2 * lim * r) / C.gap));
    for (let k = 0; k <= n; k++) {
      const phi = -lim + (2 * lim * k) / n;
      const rr = r + (rand() * 2 - 1) * C.jitter;
      const pp = phi + ((rand() * 2 - 1) * C.jitter) / r;
      const [x, z] = toLocal(rr, pp);
      if (!ctx.sector.contains(x, z)) continue;
      const site = siteOf(x, z);
      crops.push({
        x, z,
        s: lerp(C.scaleMin, C.scaleMax, rand()),
        yaw: rand() * Math.PI * 2,
        lean: (rand() * 2 - 1) * C.lean,
        at: sites[site + 2] + rand() * C.jitterAt,
        seed: rand(),
        left: rand() < C.leftCrops ? 1 : 0,
      });
    }
  }
  const CROPS_DONE = Math.max(...crops.map((c) => c.at)) + C.breakDur;
  const FADE_AT = Math.max(WFC_END, CROPS_DONE) + S.hold;
  const TOTAL = FADE_AT + S.fade;

  // ---------- 공용 유니폼 (모든 셰이더가 같은 tau를 읽음) ----------
  const U = {
    uTau: { value: 0 },
    uTime: { value: 0 },
    uBreak: { value: C.breakDur },
    uLeftShare: { value: C.leftShards },
    uFadeAt: { value: FADE_AT },
    uFadeDur: { value: S.fade },
    uGlowCol: { value: new THREE.Color(C.glow) },
    uNightCol: { value: new THREE.Color(C.night).multiplyScalar(C.nightGlow) },
    uToss: { value: new THREE.Vector2(C.toss, C.tossOut) },   // 조각이 튀는 높이·바깥 거리 (작물 glb 단위)
  };

  // ---------- 바닥: 설계도 모눈 + WFC 청사진 + Voronoi 갈아엎은 흙·균열 (셰이더 한 장) ----------
  const ground = new THREE.Mesh(
    sectorFan(THREE, R, IN_R - 0.3, OUT_R + 0.4, HALF + 0.01, 56, 48),
    blueprintMaterial(THREE, {
      U, W, F, V, R, HALF, IN_R, OUT_R, DPHI, LOGQ, RINGS, wfcTex, siteTex, siteMin, GX, GZ,
    }),
  );
  ground.name = 'm11_blueprint';
  ground.position.y = 0.03;
  ground.renderOrder = -1;   // 다른 투명 물체(날씨 입자·빛무리)보다 먼저 — 바닥에 깔림
  ground.frustumCulled = false;
  group.add(ground);
  const BU = ground.material.uniforms;

  // ---------- 옛 작물: 작물 하나 = Voronoi 조각들 (GPU에서 tau로 갈라져 가라앉음) ----------
  const cropRoot = await ctx.loadGLB('models/m11_oldcrop.glb');
  const shardParts = shardGeometries(THREE, cropRoot, C.shards, mulberry32(77));
  const cropGroup = new THREE.Group();
  cropGroup.name = 'm11_oldcrops';
  const aAt = new Float32Array(crops.length);
  const aSeed = new Float32Array(crops.length);
  const aLeft = new Float32Array(crops.length);
  crops.forEach((c, i) => { aAt[i] = c.at; aSeed[i] = c.seed; aLeft[i] = c.left; });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  for (const part of shardParts) {
    const geo = part.geo;
    geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(aAt, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
    geo.setAttribute('aLeft', new THREE.InstancedBufferAttribute(aLeft, 1));
    const im = new THREE.InstancedMesh(geo, shardMaterial(part.material, U), crops.length);
    im.name = part.name;
    im.castShadow = false;            // 조각 변형은 그림자 패스에 없음 (밤이라 그림자도 약함)
    im.receiveShadow = true;
    im.frustumCulled = false;
    crops.forEach((c, i) => {
      e.set(0, c.yaw, c.lean, 'YXZ');
      im.setMatrixAt(i, m4.compose(p3.set(c.x, 0, c.z), q.setFromEuler(e), s3.setScalar(c.s)));
    });
    im.instanceMatrix.needsUpdate = true;
    cropGroup.add(im);
  }
  group.add(cropGroup);

  // ---------- 남은 조각 빛무리 (Points 하나) ----------
  const leftCrops = crops.filter((c) => c.left);
  const lpos = new Float32Array(leftCrops.length * 3);
  const lAt = new Float32Array(leftCrops.length);
  const lPh = new Float32Array(leftCrops.length);
  leftCrops.forEach((c, i) => {
    lpos[i * 3] = c.x; lpos[i * 3 + 1] = 0.35; lpos[i * 3 + 2] = c.z;
    lAt[i] = c.at; lPh[i] = c.seed * 40;
  });
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  sparkGeo.setAttribute('aAt', new THREE.BufferAttribute(lAt, 1));
  sparkGeo.setAttribute('aPh', new THREE.BufferAttribute(lPh, 1));
  const sparks = new THREE.Points(sparkGeo, sparkleMaterial(THREE, S, U));
  sparks.name = 'm11_leftover_glow';
  sparks.frustumCulled = false;
  sparks.renderOrder = 1;
  group.add(sparks);

  // ---------- 쟁기 (알고리즘을 움직이는 초점) ----------
  const plow = await ctx.loadGLB('models/m11_plow.glb');
  plow.name = 'm11_plow';
  plow.scale.setScalar(P.scale);
  group.add(plow);
  // 밤에도 쟁기가 읽히게: 밑에 청사진 빛 (움직이는 동안만)
  const plowGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: P.glowColor, transparent: true, depthWrite: false, opacity: 0,
    blending: THREE.AdditiveBlending,
  }));
  plowGlow.scale.setScalar(P.glow);
  plowGlow.renderOrder = 1;
  group.add(plowGlow);

  // ---------- 흙 파도 + 흙먼지 (배치 3: 갈아엎는 모습이 보이게) ----------
  // 줄(pass)마다 쟁기 날이 x를 지나는 시각 aT를 정점에 새겨 두고, 셰이더가 tau - aT로 띠를 솟게·가라앉게 함 (되감기 = 거꾸로 재생)
  const WV = W.wave;
  const DU = W.dust;
  const waveGeo = soilWaveGeometry(THREE, path, WV, P.scale);
  const wave = new THREE.Mesh(waveGeo, soilWaveMaterial(THREE, WV, U));
  wave.name = 'm11_soil_wave';
  wave.receiveShadow = true;
  wave.frustumCulled = false;
  group.add(wave);
  const dust = new THREE.Points(dustGeometry(THREE, path, DU, WV, P.scale, mulberry32(2211)), dustMaterial(THREE, DU, U));
  dust.name = 'm11_dust';
  dust.frustumCulled = false;
  dust.renderOrder = 2;
  group.add(dust);

  // ---------- 쟁기를 따라가는 카메라 (ctx.view 연속 호출 — 카메라 코드는 그대로) ----------
  // 다가가기: 한 번의 ctx.view(dur = approach)로 쟁기가 곧 올 자리까지 → 따라가기: 스프링으로 다듬은 표적을
  // follow.interval마다(0 = 매 프레임) dur 0으로 다시 건넴. 쟁기가 끝나면 ctx.view(null)로 착지 시점 복귀
  const FO = W.follow;
  const fol = { mode: 0, timer: 0, gap: 0, s: [0, 0], v: [0, 0] };
  function followGoal(tt, sign) {
    const [x, z, yaw] = path.poseAt(tt);
    const k = tt > 0 && tt < PLOW_END ? FO.lead * sign : 0;
    return [x + Math.cos(yaw) * k, z - Math.sin(yaw) * k];
  }
  const sendView = (x, z, dur) => ctx.view({ target: [x, FO.lookY, z], distance: FO.distance, height: FO.height, dur });
  function updateFollow(dt) {
    const want = dir > 0 ? tau < PLOW_END + FO.hold : dir < 0 ? tau < PLOW_END + FO.approach * W.rewind : false;
    if (!want) {
      if (fol.mode) { fol.mode = 0; ctx.view(null); }
      return;
    }
    const sign = dir < 0 ? -1 : 1;
    if (fol.mode === 0) {
      // 다가가는 동안 쟁기가 갈 자리를 미리 겨눔
      const ahead = clamp01((tau + dir * (dir > 0 ? 1 : W.rewind) * FO.approach * FO.aim) / PLOW_END) * PLOW_END;
      fol.s = followGoal(ahead, sign);
      fol.v = [0, 0];
      fol.mode = 1;
      fol.timer = FO.approach;
      sendView(fol.s[0], fol.s[1], FO.approach);
      return;
    }
    if (fol.mode === 1) {
      fol.timer -= dt;
      if (fol.timer > 0) return;
      fol.mode = 2;
      fol.gap = 0;
    }
    // 임계 감쇠 스프링 (반 단계씩 — 헤드리스의 큰 dt에서도 안정)
    const g = followGoal(tau, sign);
    const w = 1 / FO.smooth;
    for (let h = 0; h < 2; h++) {
      const d = dt / 2;
      for (let i = 0; i < 2; i++) {
        fol.v[i] += (w * w * (g[i] - fol.s[i]) - 2 * w * fol.v[i]) * d;
        fol.s[i] += fol.v[i] * d;
      }
    }
    fol.gap -= dt;
    if (fol.gap <= 0) {
      fol.gap = FO.interval;
      sendView(fol.s[0], fol.s[1], FO.interval);
    }
  }

  // ---------- 타임라인 ----------
  let tau = 0;
  let dir = 0;          // +1 갈아엎기, -1 되감기, 0 멈춤
  let applied = -1;
  function apply(t) {
    U.uTau.value = t;
    BU.uTau.value = t;
    const [x, z, yaw] = path.poseAt(t);
    const moving = t > 0 && t < PLOW_END;
    plow.position.set(x, moving ? Math.abs(Math.sin(t * 9)) * P.bob * P.scale : 0, z);
    plow.rotation.y = yaw;
    plowGlow.position.set(x, 1.2, z);
    plowGlow.material.opacity = 0.55 * smooth(t / 0.4) * (1 - smooth((t - PLOW_END) / 0.8));
    plowGlow.visible = plowGlow.material.opacity > 0.002;
    applied = t;
  }
  apply(0);

  // focus 미리보기 시계 (청사진만, 실제 tau와 따로)
  const PV = F.preview;
  const PV_FILL = NCELL * PV.step;
  const PV_ERASE = NCELL * PV.eraseStep;
  const PV_CYCLE = PV_FILL + PV.hold + PV_ERASE + PV.rest;
  let pvClock = 0;
  function previewStep(c) {
    if (c < PV_FILL) return c / PV.step;
    if (c < PV_FILL + PV.hold) return NCELL;
    if (c < PV_FILL + PV.hold + PV_ERASE) return NCELL - (c - PV_FILL - PV.hold) / PV.eraseStep;
    return 0;
  }
  function setPreview(on) { BU.uMode.value = on ? 1 : 0; }

  const click = clickTracker(W.clickPx);
  const hintDone = '다시 클릭하면 되감깁니다.';

  return {
    group,
    update(dt, t, state) {
      if (state === 'field') {
        U.uTime.value = t;
        BU.uTime.value = t;
        if (dir !== 0) {
          tau += dt * (dir > 0 ? 1 : -W.rewind);
          if (tau >= TOTAL) {
            tau = TOTAL; dir = 0;
            ctx.ui.stamp();
            ctx.ui.setHint(hintDone);
          } else if (tau <= 0) {
            tau = 0; dir = 0;
            ctx.ui.setHint(ctx.info.hint);
          }
        }
        if (tau !== applied) apply(tau);
        updateFollow(dt);
        return;
      }
      if (state === 'focus' && tau === 0) {
        // SELECT 정면: 청사진 칸이 하나씩 결정됐다 지워짐을 천천히 반복
        setPreview(true);
        pvClock = (pvClock + dt) % PV_CYCLE;
        BU.uStep.value = previewStep(pvClock);
        BU.uTime.value = t;
        return;
      }
      // idle: 미리보기가 남아 있으면 빨리 지우고 멈춤
      if (BU.uMode.value > 0) {
        BU.uStep.value = Math.max(0, BU.uStep.value - dt * 80);
        pvClock = 0;
        if (BU.uStep.value <= 0) setPreview(false);
      }
    },
    onEnter() {
      setPreview(false);
      pvClock = 0;
      ctx.ui.setHint(tau >= TOTAL ? hintDone : ctx.info.hint);
    },
    onExit() {
      click.reset();
      fol.mode = 0;   // 시점 정리는 main이 함 (다음 착지는 기본 시점)
      // 진행 중이면 가던 쪽 끝으로 (갈아엎던 중이면 끝까지 = 도장)
      if (dir > 0) { tau = TOTAL; ctx.ui.stamp(); } else if (dir < 0) tau = 0;
      dir = 0;
      apply(tau);
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) {
        dir = (dir > 0 || (dir === 0 && tau > 0)) ? -1 : 1;
        ctx.ui.setHint(dir > 0 ? '갈아엎는 중…' : '되감는 중…');
      }
    },
    dispose() {
      wfcTex.dispose();
      siteTex.dispose();
      disposeTree(group);
    },
  };
}

// =====================================================================================
// 쟁기 길
// =====================================================================================
/** 3줄 왕복 길: 줄(pass) = 갈아엎음, 사이 = 흙길 쪽을 따라 다음 줄로. 위치·방향·균열 시각 모두 시간의 함수 */
function plowPath(P, R, HALF) {
  const hw = (z) => (R - z) * Math.tan(HALF) - P.edge;
  const pts = [];
  P.passes.forEach((z, k) => {
    const s = k % 2 ? 1 : -1;     // 첫 줄은 -X → +X (glb 진행 방향 +X)
    pts.push([s * hw(z), z], [-s * hw(z), z]);
  });
  const segs = [];
  let t = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const pass = i % 2 === 1;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dur = len / (pass ? P.speed : P.transitSpeed);
    segs.push({ a, b, len, t0: t, t1: t + dur, pass, k: (i - 1) >> 1, yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) });
    t += dur;
  }
  const end = t;
  const segAt = (tt) => {
    for (const sg of segs) if (tt <= sg.t1) return sg;
    return segs[segs.length - 1];
  };
  const posAt = (tt) => {
    const sg = segAt(Math.min(Math.max(tt, 0), end));
    const u = clamp01((tt - sg.t0) / (sg.t1 - sg.t0));
    return [lerp(sg.a[0], sg.b[0], u), lerp(sg.a[1], sg.b[1], u)];
  };
  const angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  return {
    segs, end, hw, posAt,
    /** [x, z, yaw] — 모서리에서는 앞뒤 구간 방향을 부드럽게 섞음 */
    poseAt(tt) {
      const [x, z] = posAt(tt);
      const c = Math.min(Math.max(tt, 0), end);
      const i = segs.indexOf(segAt(c));
      let yaw = segs[i].yaw;
      if (i > 0 && c < segs[i].t0 + P.turn) {
        yaw = angLerp(segs[i - 1].yaw, yaw, smooth((c - segs[i].t0 + P.turn) / (2 * P.turn)));
      } else if (i < segs.length - 1 && c > segs[i].t1 - P.turn) {
        yaw = angLerp(yaw, segs[i + 1].yaw, smooth((c - segs[i].t1 + P.turn) / (2 * P.turn)));
      }
      return [x, z, yaw];
    },
    /** 땅 (x, z)가 갈라지는 시각: 가장 가까운 줄을 쟁기가 그 x에서 지나는 시각 + 줄에서 떨어진 거리 / 균열 빠르기 */
    crackAt(x, z, crackSpeed) {
      let best = null;
      for (const sg of segs) if (sg.pass && (!best || Math.abs(z - sg.a[1]) < Math.abs(z - best.a[1]))) best = sg;
      const u = clamp01((x - best.a[0]) / (best.b[0] - best.a[0]));
      return lerp(best.t0, best.t1, u) + Math.abs(z - best.a[1]) / crackSpeed;
    },
  };
}

// =====================================================================================
// 주 알고리즘: Wave Function Collapse (#42)
// =====================================================================================
/**
 * 시드 고정 WFC. 칸마다 남은 타일 후보 = 8비트 마스크. 이웃 변 고랑 유무가 같아야 함(인접 제약).
 * 고르는 칸 = 엔트로피(가중치 Shannon)가 가장 낮은 칸 — 쟁기가 끝나기 전에는 쟁기가 지나간 칸만 후보.
 * 결정 → 제약 전파(AC-3). 모순이면 다음 시드로 다시(결정적). 결과 = 칸마다 결정 시각·타일·결정 직전 후보·처음 후보가 줄어든 시각·순서.
 */
function solveWFC({ cols, rings, weights, touch, plowEnd, stepDt, spreadDur, seed, maxTries = 400 }) {
  const n = cols * rings;
  const T = TILE_EDGES.length;
  const FULL = (1 << T) - 1;
  const DIRS = [1, 2, 4, 8];
  const OPP = [4, 8, 1, 2];
  // allow[d][mask] = 내 후보가 mask일 때 d쪽 이웃에 남을 수 있는 타일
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
    let sw = 0;
    let swl = 0;
    for (let a = 0; a < T; a++) if (m & (1 << a)) { sw += weights[a]; swl += weights[a] * Math.log(weights[a]); }
    H[m] = Math.log(sw) - swl / sw;
  }
  const nb = (c, di) => {
    const i = c % cols;
    const j = (c / cols) | 0;
    if (di === 0) return j + 1 < rings ? c + cols : -1;   // N 바깥
    if (di === 1) return i + 1 < cols ? c + 1 : -1;       // E
    if (di === 2) return j > 0 ? c - cols : -1;           // S 마당 쪽
    return i > 0 ? c - 1 : -1;                            // W
  };
  const touchSorted = [...touch].filter((v) => v < Infinity).sort((a, b) => a - b);

  for (let attempt = 0; attempt < maxTries; attempt++) {
    const rand = mulberry32(seed + attempt * 7919);
    const opt = new Uint16Array(n).fill(FULL);
    const tile = new Int8Array(n).fill(-1);
    const tDecide = new Float64Array(n).fill(1e6);
    const tAware = new Float64Array(n).fill(1e6);
    const maskPre = new Uint16Array(n).fill(FULL);
    const order = new Float64Array(n).fill(1e6);
    const noise = Float64Array.from({ length: n }, () => rand() * 1e-3);
    let t = 0;
    let k = 0;
    let spreadDt = 0;
    let ok = true;
    const propagate = (start, now) => {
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
          if (tAware[m] >= 1e6) tAware[m] = now;
          stack.push(m);
        }
      }
      return true;
    };
    while (k < n) {
      const all = t >= plowEnd;
      if (all && spreadDt === 0) spreadDt = spreadDur / Math.max(1, n - k);
      let best = -1;
      let bh = Infinity;
      for (let c = 0; c < n; c++) {
        if (tile[c] >= 0 || (!all && !(touch[c] <= t))) continue;
        const h = H[opt[c]] + noise[c];
        if (h < bh) { bh = h; best = c; }
      }
      if (best < 0) {   // 쟁기가 아직 새 칸에 닿지 않음 → 다음 닿는 시각(또는 쟁기 끝)으로
        const next = touchSorted.find((v) => v > t);
        t = next !== undefined && next < plowEnd ? next : plowEnd;
        continue;
      }
      const m = opt[best];
      let sw = 0;
      for (let a = 0; a < T; a++) if (m & (1 << a)) sw += weights[a];
      let r = rand() * sw;
      let pick = 0;
      for (let a = 0; a < T; a++) {
        if (!(m & (1 << a))) continue;
        pick = a;
        r -= weights[a];
        if (r <= 0) break;
      }
      maskPre[best] = m;
      if (tAware[best] >= 1e6) tAware[best] = t;
      opt[best] = 1 << pick;
      tile[best] = pick;
      tDecide[best] = t;
      order[best] = k++;
      if (!propagate(best, t)) { ok = false; break; }
      t += all ? spreadDt : stepDt;
    }
    if (ok) return { tile, tDecide, tAware, maskPre, order, end: t, attempt };
  }
  throw new Error('m11 WFC: no solution');
}

// =====================================================================================
// 바닥 셰이더: 설계도 모눈 + 부채꼴 격자 + WFC 타일 + Voronoi 갈아엎은 흙·균열
// =====================================================================================
function blueprintMaterial(THREE, o) {
  const { U, W, F, V } = o;
  const col = (h) => new THREE.Color(h);
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTau: { value: 0 },
      uTime: { value: 0 },
      uMode: { value: 0 },          // 0 = 실제 tau, 1 = focus 미리보기 (결정 순서 k로)
      uStep: { value: 0 },
      uWfc: { value: o.wfcTex },
      uWfcSize: { value: new THREE.Vector2(F.cols, o.RINGS) },
      uSites: { value: o.siteTex },
      uSiteSize: { value: new THREE.Vector2(o.GX, o.GZ) },
      uSiteMin: { value: new THREE.Vector2(o.siteMin[0], o.siteMin[1]) },
      uSiteCell: { value: V.cell },
      uR: { value: o.R },
      uR0: { value: F.r0 },
      uLogQ: { value: o.LOGQ },
      uDPhi: { value: o.DPHI },
      uHalf: { value: o.HALF },
      uInner: { value: o.IN_R },
      uOuter: { value: o.OUT_R },
      uPathHalf: { value: W.pathHalf },
      uWeights: { value: [...F.weights] },
      uBlue: { value: col(W.blueprint) },
      uBlueDim: { value: col(W.blueprintDim) },
      uFlashCol: { value: col(W.flash) },
      uSoil: { value: col(V.soil) },
      uCrack: { value: col(V.crack) },
      uCrackHot: { value: col(V.crackHot) },
      uCrackW: { value: V.crackW },
      uSoilA: { value: V.soilAlpha },
      uAlpha: { value: new THREE.Vector3(W.alpha.paper, W.alpha.grid, W.alpha.stub) },
      uPaper: { value: W.paperStep },
      uFlashDur: { value: F.flash },
      uFlashSteps: { value: F.preview.flashSteps },
      uAwareLead: { value: F.preview.awareLead },
      uFogMix: { value: W.fogMix },
    },
    vertexShader: /* glsl */`
      varying vec2 vP;
      varying float vDepth;
      void main() {
        vP = position.xz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      precision highp int;
      uniform sampler2D uWfc;
      uniform sampler2D uSites;
      uniform vec2 uWfcSize, uSiteSize, uSiteMin;
      uniform float uSiteCell;
      uniform float uTau, uTime, uMode, uStep;
      uniform float uR, uR0, uLogQ, uDPhi, uHalf, uInner, uOuter, uPathHalf;
      uniform float uWeights[8];
      uniform vec3 uBlue, uBlueDim, uFlashCol, uSoil, uCrack, uCrackHot;
      uniform float uCrackW, uSoilA, uPaper, uFlashDur, uFlashSteps, uAwareLead, uFogMix;
      uniform vec3 uAlpha;
      uniform vec3 fogColor;
      uniform float fogNear, fogFar;
      varying vec2 vP;
      varying float vDepth;

      const int EDGES[8] = int[8](0, 5, 10, 3, 6, 12, 9, 15);

      float lineAA(float d, float w, float aa) { return 1.0 - smoothstep(w, w + aa * 1.5, d); }
      void over(inout vec4 acc, vec3 c, float a) { acc.rgb = c * a + acc.rgb * (1.0 - a); acc.a = a + acc.a * (1.0 - a); }

      // 칸 안 좌표 uv(0..1)에서 고랑 가운데선까지 거리(x)와 그 방향(yz, uv 공간 단위 벡터).
      // 굽은 고랑 = 모서리 중심 반지름 0.5 호 (변 가운데를 지남)
      vec3 arcD(vec2 uv, vec2 c) { vec2 v = uv - c; float l = max(length(v), 1e-4); return vec3(abs(l - 0.5), v / l); }
      vec3 furrowD(int m, vec2 uv) {
        if (m == 5) return vec3(abs(uv.x - 0.5), 1.0, 0.0);
        if (m == 10) return vec3(abs(uv.y - 0.5), 0.0, 1.0);
        if (m == 15) return abs(uv.x - 0.5) < abs(uv.y - 0.5) ? vec3(abs(uv.x - 0.5), 1.0, 0.0) : vec3(abs(uv.y - 0.5), 0.0, 1.0);
        if (m == 3) return arcD(uv, vec2(1.0, 1.0));
        if (m == 6) return arcD(uv, vec2(1.0, 0.0));
        if (m == 12) return arcD(uv, vec2(0.0, 0.0));
        if (m == 9) return arcD(uv, vec2(0.0, 1.0));
        return vec3(1e3, 1.0, 0.0);
      }
      // uv 공간 방향 n으로 잰 거리의 화면 1 px 크기 (로그-극좌표는 축마다 늘어나는 비율이 달라 방향별로)
      vec2 gU, gV;
      float aaDir(vec2 n) { return length(n.x * gU + n.y * gV); }
      float segD(vec2 q, vec2 b, out vec2 n) { vec2 c = b * clamp(dot(q, b) / dot(b, b), 0.0, 1.0); vec2 v = q - c; float l = max(length(v), 1e-4); n = v / l; return l; }

      void main() {
        vec2 rel = vec2(vP.x, uR - vP.y);
        float r = length(rel);
        float phi = atan(rel.x, rel.y);
        float edge = r * sin(uHalf - abs(phi));          // 흙길(경계선)까지 수직 거리
        if (r < uInner || r > uOuter || edge < uPathHalf) discard;
        float mask = smoothstep(uPathHalf, uPathHalf + 0.9, edge) * smoothstep(uInner, uInner + 0.8, r)
                   * (1.0 - smoothstep(uOuter - 0.8, uOuter, r));
        vec4 acc = vec4(0.0);
        float aaP = length(fwidth(vP));

        // ---- 보조 Voronoi: 옛 밭 땅 조각 → 갈아엎은 흙 + 균열 ----
        vec2 g = (vP - uSiteMin) / uSiteCell;
        ivec2 gi = ivec2(floor(g));
        ivec2 gmax = ivec2(uSiteSize) - 1;
        float d1 = 1e9, d2 = 1e9;
        vec4 s1 = vec4(0.0);
        vec2 p2 = vec2(0.0);
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec4 s = texelFetch(uSites, clamp(gi + ivec2(i, j), ivec2(0), gmax), 0);
            float d = distance(vP, s.xy);
            if (d < d1) { d2 = d1; p2 = s1.xy; d1 = d; s1 = s; }
            else if (d < d2) { d2 = d; p2 = s.xy; }
          }
        }
        float ed = abs(d2 * d2 - d1 * d1) / (2.0 * max(distance(s1.xy, p2), 1e-3));   // 이등분선까지 거리
        float since = uTau - s1.z;
        float broken = smoothstep(0.0, 0.9, since);
        over(acc, uSoil * (0.85 + 0.3 * s1.w), uSoilA * broken);
        float hot = since >= 0.0 ? exp(-since / 0.6) : 0.0;
        float crack = lineAA(ed, uCrackW, aaP) * step(0.0, since);
        over(acc, mix(uCrack, uCrackHot, hot), crack * mix(0.6, 1.0, hot));

        // ---- 설계도 모눈 (정사각, 멀면 흐려짐) ----
        vec2 pp = vP / uPaper;
        vec2 fwp = fwidth(pp);
        vec2 gq = abs(fract(pp - 0.5) - 0.5) / max(fwp, vec2(1e-5));
        float paper = (1.0 - min(min(gq.x, gq.y), 1.0)) * (1.0 - smoothstep(0.12, 0.4, max(fwp.x, fwp.y)));
        over(acc, uBlueDim, paper * uAlpha.x);

        // ---- 주 WFC: 부채꼴 로그-극좌표 격자 ----
        float fu = (phi + uHalf) / uDPhi;
        float fv = log(r / uR0) / uLogQ;
        gU = vec2(dFdx(fu), dFdy(fu));
        gV = vec2(dFdx(fv), dFdy(fv));
        float aaC = max(length(gU), length(gV));
        ivec2 ci = ivec2(floor(fu), floor(fv));
        if (fv >= 0.0 && ci.y < int(uWfcSize.y) && ci.x >= 0 && ci.x < int(uWfcSize.x)) {
          vec2 uv = vec2(fu, fv) - vec2(ci);
          float lod = 1.0 - smoothstep(0.05, 0.22, aaC);   // 칸이 몇 px 안 되면 흐리게
          float du = min(uv.x, 1.0 - uv.x);
          float dv = min(uv.y, 1.0 - uv.y);
          over(acc, uBlueDim, max(lineAA(du, 0.004, length(gU)), lineAA(dv, 0.004, length(gV))) * uAlpha.y * (0.35 + 0.65 * lod));

          vec4 c = texelFetch(uWfc, ci, 0);
          float now = mix(uTau, uStep, uMode);
          float td = mix(c.x, c.w, uMode);
          float ta = mix(c.z, c.w - uAwareLead, uMode);
          int gv = int(c.y + 0.5);
          int tileI = gv - (gv / 8) * 8;
          int maskPre = gv / 8;
          if (now >= td) {
            // 결정된 칸: 고랑 윤곽 두 줄 + 가운데 능선, 결정 순간 번쩍임
            float fl = exp(-(now - td) / mix(uFlashDur, uFlashSteps, uMode));
            int m = EDGES[tileI];
            vec3 fd = furrowD(m, uv);
            float d = fd.x;
            float aa = aaDir(fd.yz);
            float outl = lineAA(abs(d - 0.17), 0.009, aa);
            float mid = lineAA(d, 0.008, aa) * 0.5;
            float body = (1.0 - smoothstep(0.17, 0.17 + aa, d)) * 0.08;
            if (m == 0) {
              vec3 ring = arcD(uv, vec2(0.5));
              outl = lineAA(abs(ring.x + 0.5 - 0.07), 0.01, aaDir(ring.yz)) * 0.5; mid = 0.0; body = 0.0;
            }
            over(acc, mix(uBlue, uFlashCol, fl), body + fl * 0.1);
            over(acc, mix(uBlue, uFlashCol, fl), max(outl, mid) * (0.75 + 0.25 * lod));
          } else {
            // 아직 중첩: 남은 후보들이 각 변에 고랑을 낼 확률 = 그 변 쪽 짧은 선의 진하기 (엔트로피가 낮을수록 또렷)
            bool aware = now >= ta;
            int mk = aware ? maskPre : 255;
            float pN = 0.0, pE = 0.0, pS = 0.0, pW = 0.0, sw = 0.0;
            for (int t = 0; t < 8; t++) {
              if ((mk & (1 << t)) == 0) continue;
              float w = uWeights[t];
              int eb = EDGES[t];
              sw += w;
              if ((eb & 1) != 0) pN += w;
              if ((eb & 2) != 0) pE += w;
              if ((eb & 4) != 0) pS += w;
              if ((eb & 8) != 0) pW += w;
            }
            sw = max(sw, 1e-4);
            vec2 q = uv - 0.5;
            float L = 0.24;
            vec2 nN, nS, nE, nW;
            float dN = segD(q, vec2(0.0, L), nN);
            float dS = segD(q, vec2(0.0, -L), nS);
            float dE = segD(q, vec2(L, 0.0), nE);
            float dW = segD(q, vec2(-L, 0.0), nW);
            float sa = max(max(lineAA(dN, 0.005, aaDir(nN)) * pN, lineAA(dS, 0.005, aaDir(nS)) * pS),
                           max(lineAA(dE, 0.005, aaDir(nE)) * pE, lineAA(dW, 0.005, aaDir(nW)) * pW)) / sw;
            float flick = aware ? 0.8 + 0.2 * sin(uTime * 7.0 + float(ci.x * 7 + ci.y * 13)) : 1.0;
            over(acc, uBlue, sa * uAlpha.z * (aware ? 1.0 : 0.18) * flick * (0.3 + 0.7 * lod));
          }
        }

        float ff = smoothstep(fogNear, fogFar, vDepth) * uFogMix;
        acc.rgb = mix(acc.rgb, fogColor * acc.a, ff);
        gl_FragColor = acc * mask;
        #include <colorspace_fragment>
      }`,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    fog: true,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });
}

// =====================================================================================
// 보조 알고리즘: 작물 하나의 3D Voronoi 조각 (삼각형 → 가장 가까운 조각 씨앗)
// =====================================================================================
/** glb 부품마다 non-indexed geometry + aShard(조각 번호)·aShardC(조각 중심, 작물 좌표) 속성 */
function shardGeometries(THREE, root, K, rand) {
  root.updateMatrixWorld(true);
  const parts = meshesOf(root).map((m) => {
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    return { name: m.name, material: m.material, geo };
  });
  // 삼각형 중심 모으기
  const cents = [];
  for (const part of parts) {
    const p = part.geo.attributes.position;
    for (let t = 0; t < p.count / 3; t++) {
      const x = (p.getX(t * 3) + p.getX(t * 3 + 1) + p.getX(t * 3 + 2)) / 3;
      const y = (p.getY(t * 3) + p.getY(t * 3 + 1) + p.getY(t * 3 + 2)) / 3;
      const z = (p.getZ(t * 3) + p.getZ(t * 3 + 1) + p.getZ(t * 3 + 2)) / 3;
      cents.push([x, y, z]);
    }
  }
  // 씨앗: 가장 먼 점 고르기 (조각이 작물 전체에 고르게)
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const seeds = [cents[Math.floor(rand() * cents.length)]];
  const minD = cents.map((c) => d2(c, seeds[0]));
  while (seeds.length < K) {
    let bi = 0;
    for (let i = 1; i < cents.length; i++) if (minD[i] > minD[bi]) bi = i;
    seeds.push(cents[bi]);
    for (let i = 0; i < cents.length; i++) minD[i] = Math.min(minD[i], d2(cents[i], cents[bi]));
  }
  const nearest = (c) => {
    let b = 0;
    for (let k = 1; k < seeds.length; k++) if (d2(c, seeds[k]) < d2(c, seeds[b])) b = k;
    return b;
  };
  const sum = seeds.map(() => [0, 0, 0, 0]);
  const ids = cents.map((c) => {
    const k = nearest(c);
    sum[k][0] += c[0]; sum[k][1] += c[1]; sum[k][2] += c[2]; sum[k][3] += 1;
    return k;
  });
  const center = sum.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [0, 0, 0]));
  let ti = 0;
  for (const part of parts) {
    const n = part.geo.attributes.position.count;
    const aShard = new Float32Array(n);
    const aShardC = new Float32Array(n * 3);
    for (let t = 0; t < n / 3; t++, ti++) {
      const k = ids[ti];
      for (let v = 0; v < 3; v++) {
        const vi = t * 3 + v;
        aShard[vi] = k;
        aShardC[vi * 3] = center[k][0];
        aShardC[vi * 3 + 1] = center[k][1];
        aShardC[vi * 3 + 2] = center[k][2];
      }
    }
    part.geo.setAttribute('aShard', new THREE.BufferAttribute(aShard, 1));
    part.geo.setAttribute('aShardC', new THREE.BufferAttribute(aShardC, 3));
  }
  return parts;
}

/** glb 재질 복제 + 정점 셰이더에서 조각 변형(tau 함수), 조각 빛 */
function shardMaterial(src, U) {
  const mat = src.clone();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = /* glsl */`
      attribute float aShard;
      attribute vec3 aShardC;
      attribute float aAt;
      attribute float aSeed;
      attribute float aLeft;
      uniform float uTau, uTime, uBreak, uLeftShare, uFadeAt, uFadeDur;
      uniform vec2 uToss;
      varying float vGlow;
      float m11h(float n) { return fract(sin(n) * 43758.5453123); }
      vec3 m11rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
    ` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */`
        #include <beginnormal_vertex>
        float m11_sid = aSeed * 131.0 + aShard * 17.3;
        float m11_keep = aLeft * step(m11h(m11_sid + 0.7), uLeftShare);          // 끝내 남는 조각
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
        vGlow = m11_sFlash * 0.8 + m11_keep * m11_settled * (0.12 + 0.4 * m11_tw) * (1.0 - m11_fade);`)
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

/** 남은 조각 빛무리: 조각이 내려앉은 뒤 켜져 반짝이고, 끝에 다 같이 사라짐 */
function sparkleMaterial(THREE, S, U) {
  const mat = new THREE.PointsMaterial({
    color: S.color, size: S.size, map: glowTexture(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = /* glsl */`
      attribute float aAt;
      attribute float aPh;
      uniform float uTau, uTime, uBreak, uFadeAt, uFadeDur;
      varying float vI;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
        #include <begin_vertex>
        float settled = smoothstep(uBreak, uBreak + 0.8, uTau - aAt);
        float fade = smoothstep(uFadeAt, uFadeAt + uFadeDur, uTau);
        vI = settled * (1.0 - fade) * (0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * 2.3 + aPh), 2.0));`);
    shader.fragmentShader = 'varying float vI;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.a *= vI;');
  };
  mat.customProgramCacheKey = () => 'm11-spark';
  return mat;
}

// =====================================================================================
// 흙 파도 띠 · 흙먼지 (배치 3)
// =====================================================================================
/** 쟁기 날 x 지나는 시각 (줄 위 등속) + 날이 쟁기 원점보다 뒤에 있는 만큼 늦춤 */
function bladeTimeAt(sg, u, WV, scale) {
  return lerp(sg.t0, sg.t1, u) + (WV.back * scale) / (sg.len / (sg.t1 - sg.t0));
}

/** 줄마다 폭 2·halfW 격자 띠 (y = 0). aT = 날이 지나는 시각, aV = 가로 위치 -1..1 (+ = 볏이 흙을 던지는 쪽) */
function soilWaveGeometry(THREE, path, WV, scale) {
  const pos = [], aT = [], aV = [], idx = [];
  const nv = WV.rows;
  for (const sg of path.segs) {
    if (!sg.pass) continue;
    const nx = Math.max(2, Math.ceil(sg.len / WV.step));
    const throwSign = Math.sign(sg.b[0] - sg.a[0]) || 1;   // 볏 = 쟁기 +Z 쪽. -X로 갈 때는 월드 -Z
    const base = aT.length;
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const x = lerp(sg.a[0], sg.b[0], u);
      const t = bladeTimeAt(sg, u, WV, scale);
      for (let j = 0; j <= nv; j++) {
        const v = -1 + (2 * j) / nv;
        pos.push(x, 0, sg.a[1] + v * WV.halfW);
        aT.push(t);
        aV.push(v * throwSign);
        if (i > 0 && j > 0) {
          const d = base + i * (nv + 1) + j;
          const a = d - (nv + 1) - 1, b = d - (nv + 1), c = d - 1;
          idx.push(a, c, b, b, c, d);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(aV, 1));
  g.setIndex(idx);
  return g;
}

/** 띠 높이 = 날 뒤에서 솟음(rise) → 볏 쪽으로 넘어가며(crest 이동) 낮은 이랑으로 가라앉음(settle → resid). 면 법선은 미분(flat) */
function soilWaveMaterial(THREE, WV, U) {
  const f = (v) => Number(v).toFixed(4);
  const mat = new THREE.MeshLambertMaterial({
    color: WV.color, emissive: WV.emissive, flatShading: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTau = U.uTau;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aT;
        attribute float aV;
        uniform float uTau;
        varying float vSince;
        varying float vH;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wSince = uTau - aT;
        float wRise = smoothstep(0.0, ${f(WV.rise)}, wSince);
        float wSettle = mix(1.0, ${f(WV.resid)}, smoothstep(${f(WV.rise * 0.6)}, ${f(WV.rise + WV.settle)}, wSince));
        float wCrest = mix(-0.55, 0.35, smoothstep(0.0, ${f(WV.rise + WV.settle * 0.5)}, wSince));
        float wProf = exp(-pow((aV - wCrest) / 0.45, 2.0)) * (1.0 - smoothstep(0.7, 1.0, abs(aV)));
        float wClod = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vH = ${f(WV.height)} * wRise * wSettle * wProf * (0.8 + 0.4 * wClod) * step(0.0, wSince);
        vSince = wSince;
        transformed.y += vH + ${f(WV.lift)};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vSince;
        varying float vH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vSince < 0.0) discard;
        diffuseColor.rgb *= mix(1.0, ${f(WV.topShade)}, clamp(vH / ${f(WV.height)}, 0.0, 1.0));`);
  };
  mat.customProgramCacheKey = () => 'm11-wave';
  return mat;
}

/** 흙먼지: 줄 길이 1 m당 perM개. 날이 지나는 시각에 볏 쪽·위로 튀어 퍼지며 흐려짐 */
function dustGeometry(THREE, path, DU, WV, scale, rand) {
  const pos = [], aT = [], aVel = [], aLife = [];
  for (const sg of path.segs) {
    if (!sg.pass) continue;
    const n = Math.round(sg.len * DU.perM);
    const dx = Math.sign(sg.b[0] - sg.a[0]) || 1;
    for (let k = 0; k < n; k++) {
      const u = rand();
      const side = rand() * 2 - 1;
      pos.push(lerp(sg.a[0], sg.b[0], u), DU.y, sg.a[1] + (side * 0.6 + 0.4 * dx) * WV.halfW);
      aT.push(bladeTimeAt(sg, u, WV, scale) + rand() * DU.spread);
      aVel.push(-dx * rand() * DU.back, DU.up * (0.5 + rand()), dx * DU.side * (0.3 + rand()));
      aLife.push(DU.life * (0.7 + rand() * 0.6));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('aVel', new THREE.Float32BufferAttribute(aVel, 3));
  g.setAttribute('aLife', new THREE.Float32BufferAttribute(aLife, 1));
  return g;
}

function dustMaterial(THREE, DU, U) {
  const mat = new THREE.PointsMaterial({
    color: DU.color, size: DU.size, map: glowTexture(), transparent: true, depthWrite: false,
    opacity: DU.opacity, sizeAttenuation: true,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTau = U.uTau;
    sh.vertexShader = `attribute float aT;
      attribute vec3 aVel;
      attribute float aLife;
      uniform float uTau;
      varying float vA;
    ` + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float dSince = uTau - aT;
        float dK = dSince / aLife;
        vA = step(0.0, dSince) * step(dK, 1.0) * smoothstep(0.0, 0.08, dSince) * (1.0 - smoothstep(0.3, 1.0, dK));
        float dS = max(dSince, 0.0);
        transformed += aVel * (1.0 - exp(-dS * ${Number(DU.drag).toFixed(3)})) / ${Number(DU.drag).toFixed(3)} - vec3(0.0, ${Number(DU.fall).toFixed(3)} * dS * dS, 0.0);`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * (0.5 + 1.3 * clamp(dK, 0.0, 1.0));');
    sh.fragmentShader = 'varying float vA;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.a *= vA;\n        if (diffuseColor.a < 0.003) discard;');
  };
  mat.customProgramCacheKey = () => 'm11-dust';
  return mat;
}

// =====================================================================================
// 작은 도형 헬퍼
// =====================================================================================
/** 부채꼴(마당 중심 (0, R) 기준, 반지름 r0..r1, 각도 ±half) 평면 격자 — y = 0 */
function sectorFan(THREE, R, r0, r1, half, segA, segR) {
  const pos = [];
  const idx = [];
  for (let j = 0; j <= segR; j++) {
    const r = lerp(r0, r1, j / segR);
    for (let i = 0; i <= segA; i++) {
      const phi = -half + (2 * half * i) / segA;
      pos.push(r * Math.sin(phi), 0, R - r * Math.cos(phi));
    }
  }
  for (let j = 0; j < segR; j++) {
    for (let i = 0; i < segA; i++) {
      const a = j * (segA + 1) + i;
      const b = a + segA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Float RGBA 데이터 텍스처 (셰이더 texelFetch용) */
function dataTexture(THREE, data, w, h) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
