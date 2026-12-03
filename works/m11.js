// 11월 · 쇄신 — 갈아엎기·새 밭. 설계 = .claude/skills/design-works/m11.md
// 대기: 시든 옛 작물(glb 인스턴스)이 서 있고 옆에 새 고랑의 청사진 윤곽 + 설계도 모눈.
// 클릭 → 쟁기(glb)가 지나가며 옛 작물이 흙으로, 뒤로 새 고랑이 그려짐. 일부 조각은 남아 반짝이다 사라짐 → 도장.
// 재클릭 = 되감기. 모든 모습은 타임라인 값 tau 하나의 함수라 되감기는 tau를 거꾸로 돌리는 것.
import { rng, smooth, clamp01, lerp, clickTracker, glowTexture, instancedFromGLB, disposeTree } from './_lib_e.js';

export const month = 11;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w11;
  const C = W.crops;
  const F = W.furrows;
  const PL = W.plow;
  const S = W.sparkle;
  const group = new THREE.Group();
  group.name = 'work_m11';
  const rand = rng(1111);
  const span = PL.x1 - PL.x0;
  const tauOfX = (x) => clamp01((x - PL.x0) / span) * PL.dur;   // 쟁기가 x를 지나는 시각
  const SPARK_AT = PL.dur + S.wait;
  const TOTAL = SPARK_AT + S.dur + S.fade;

  // ---------- 설계도 모눈 + 새 고랑 청사진 윤곽 ----------
  const G = W.grid;
  const gp = [];
  for (let x = G.xMin; x <= G.xMax + 1e-6; x += G.step) gp.push(x, 0, G.zMin, x, 0, G.zMax);
  for (let z = G.zMin; z <= G.zMax + 1e-6; z += G.step) gp.push(G.xMin, 0, z, G.xMax, 0, z);
  const grid = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)),
    new THREE.LineBasicMaterial({ color: W.blueprintDim, transparent: true, opacity: W.gridOpacity, depthWrite: false }),
  );
  grid.position.y = 0.015;
  grid.name = 'm11_grid';
  group.add(grid);

  const op = [];
  const hw = F.width / 2;
  for (const z of F.rows) {
    const a = [F.xMin, z - hw];
    const b = [F.xMax, z - hw];
    const c = [F.xMax, z + hw];
    const d = [F.xMin, z + hw];
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) op.push(p[0], 0, p[1], q[0], 0, q[1]);
    op.push(F.xMin, 0, z, F.xMax, 0, z);   // 가운데 능선
  }
  const outlineMat = new THREE.LineBasicMaterial({
    color: W.blueprint, transparent: true, opacity: W.outlineOpacity, depthWrite: false,
  });
  const outline = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(op, 3)), outlineMat,
  );
  outline.position.y = 0.03;
  outline.name = 'm11_blueprint';
  group.add(outline);

  // 실제 새 고랑 둔덕: x 0..1 프리즘, 쟁기 뒤로 scale.x만큼 드러남
  const ridgeGeo = ridgePrism(THREE, F.width, F.ridgeH);
  const ridgeMat = new THREE.MeshLambertMaterial({ color: F.soil, vertexColors: true });
  const ridges = F.rows.map((z) => {
    const m = new THREE.Mesh(ridgeGeo, ridgeMat);
    m.position.set(F.xMin, 0, z);
    m.receiveShadow = true;
    m.visible = false;
    group.add(m);
    return m;
  });

  // ---------- 시든 옛 작물 (인스턴스) ----------
  const cropRoot = await ctx.loadGLB('models/m11_oldcrop.glb');
  const crops = [];
  for (const z of C.rows) {
    for (let x = C.xMin; x <= C.xMax + 1e-6; x += C.step) {
      const cx = x + (rand() * 2 - 1) * C.jitter;
      crops.push({
        x: cx, z: z + (rand() * 2 - 1) * C.jitter,
        s: lerp(C.scaleMin, C.scaleMax, rand()),
        yaw: rand() * Math.PI * 2,
        lean: (rand() * 2 - 1) * C.lean,
        at: tauOfX(cx) + rand() * 0.15,
        left: false,
      });
    }
  }
  // 남는 조각: 비율만큼 골고루 (결정적)
  const nLeft = Math.round(crops.length * C.leftover);
  for (let k = 0; k < nLeft; k++) crops[Math.floor((k + 0.5) * crops.length / nLeft)].left = true;
  const cropInst = instancedFromGLB(cropRoot, crops.length);
  cropInst.group.name = 'm11_oldcrops';
  group.add(cropInst.group);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  function cropMatrix(c, tau) {
    const u = smooth((tau - c.at) / C.sinkDur);
    let s = c.s;
    let y = 0;
    let tilt = c.lean;
    if (!c.left) {
      // 흙으로: 기울며 가라앉고 작아짐
      y = -u * 0.9 * s;
      tilt += u * 0.7;
      s *= 1 - 0.95 * u;
    } else {
      // 남는 조각: 쓰러져 누운 채 작아짐 → 반짝임이 끝나면 사라짐
      tilt += u * 1.35;
      s *= 1 - 0.45 * u;
      s *= 1 - smooth((tau - SPARK_AT - S.dur) / S.fade);
    }
    e.set(0, c.yaw, tilt, 'YXZ');
    m4.compose(p3.set(c.x, y, c.z), q.setFromEuler(e), s3.setScalar(Math.max(s, 1e-4)));
    return m4;
  }

  // ---------- 남은 조각 반짝임 ----------
  const sparkles = crops.filter((c) => c.left).map((c) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: S.color, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.position.set(c.x + 0.25, 0.18, c.z);
    sp.scale.setScalar(S.size);
    sp.visible = false;
    sp.userData.ph = rand() * Math.PI * 2;
    group.add(sp);
    return sp;
  });

  // ---------- 쟁기 ----------
  const plow = await ctx.loadGLB('models/m11_plow.glb');
  plow.name = 'm11_plow';
  group.add(plow);

  // ---------- 서리 입자 ----------
  const FR = W.frost;
  const fpos = new Float32Array(FR.count * 3);
  const fseed = [];
  for (let i = 0; i < FR.count; i++) {
    fpos[i * 3] = (rand() * 2 - 1) * FR.halfX;
    fpos[i * 3 + 1] = rand() * FR.top;
    fpos[i * 3 + 2] = lerp(FR.zMin, FR.zMax, rand());
    fseed.push(rand() * Math.PI * 2);
  }
  const frostGeo = new THREE.BufferGeometry();
  frostGeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3).setUsage(THREE.DynamicDrawUsage));
  const frost = new THREE.Points(frostGeo, new THREE.PointsMaterial({
    color: FR.color, size: FR.size, map: glowTexture(), transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  frost.name = 'm11_frost';
  frost.frustumCulled = false;
  group.add(frost);

  // ---------- 타임라인 ----------
  let tau = 0;
  let dir = 0;   // +1 갈아엎기, -1 되감기, 0 멈춤
  let applied = -1;

  function apply(t) {
    for (let i = 0; i < crops.length; i++) cropInst.setMatrixAt(i, cropMatrix(crops[i], t));
    cropInst.commit();
    const k = clamp01(t / PL.dur);
    const px = lerp(PL.x0, PL.x1, k);
    plow.position.set(px, Math.abs(Math.sin(t * 9)) * PL.bob * (k > 0 && k < 1 ? 1 : 0), PL.z);
    const len = clamp01((px - F.xMin) / (F.xMax - F.xMin)) * (F.xMax - F.xMin);
    for (const r of ridges) { r.visible = len > 0.01; r.scale.x = Math.max(len, 0.01); }
    // 다 그려지면 청사진 윤곽은 은은하게
    outlineMat.opacity = W.outlineOpacity * (1 - 0.5 * smooth((t - PL.dur * 0.9) / (PL.dur * 0.2)));
    applied = t;
  }
  function sparkleOpacity(t, now, ph) {
    const on = smooth((t - SPARK_AT) / 0.6) * (1 - smooth((t - SPARK_AT - S.dur) / S.fade));
    return on * (0.35 + 0.35 * Math.sin(now * 3.1 + ph) ** 2);
  }
  apply(0);

  const click = clickTracker(W.clickPx);
  let frostT = 0;

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;
      // 서리: 천천히 내려앉으며 흔들림
      frostT += dt;
      for (let i = 0; i < FR.count; i++) {
        let y = fpos[i * 3 + 1] - dt * FR.drift;
        if (y < 0.05) y = FR.top;
        fpos[i * 3 + 1] = y;
        fpos[i * 3] += Math.sin(frostT * 0.7 + fseed[i]) * FR.drift * dt;
      }
      frostGeo.attributes.position.needsUpdate = true;

      if (dir !== 0) {
        tau += dt * (dir > 0 ? 1 : -W.rewind);
        if (tau >= TOTAL) {
          tau = TOTAL; dir = 0;
          ctx.ui.stamp();
          ctx.ui.setHint('다시 클릭하면 되감깁니다.');
        } else if (tau <= 0) {
          tau = 0; dir = 0;
          ctx.ui.setHint(ctx.info.hint);
        }
      }
      if (tau !== applied) apply(tau);
      for (const sp of sparkles) {
        const o = sparkleOpacity(tau, t, sp.userData.ph);
        sp.visible = o > 0.001;
        sp.material.opacity = o;
      }
    },
    onEnter() {
      ctx.ui.setHint(tau >= TOTAL ? '다시 클릭하면 되감깁니다.' : ctx.info.hint);
    },
    onExit() {
      click.reset();
      // 진행 중이면 가던 쪽 끝으로 (갈아엎던 중이면 끝까지 = 도장)
      if (dir > 0) { tau = TOTAL; ctx.ui.stamp(); } else if (dir < 0) tau = 0;
      dir = 0;
      apply(tau);
      for (const sp of sparkles) { sp.visible = false; sp.material.opacity = 0; }
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) {
        dir = (dir > 0 || (dir === 0 && tau > 0)) ? -1 : 1;
        ctx.ui.setHint(dir > 0 ? '갈아엎는 중…' : '되감는 중…');
      }
    },
    dispose() { disposeTree(group); },
  };
}

/** 새 고랑 둔덕: X 0..1(메시가 늘림), Z 밑변 = width, 꼭대기 y = h */
function ridgePrism(THREE, width, h) {
  const w = width / 2;
  const p = [
    0, 0, w, 1, 0, w, 1, h, 0, 0, 0, w, 1, h, 0, 0, h, 0,
    1, 0, -w, 0, 0, -w, 0, h, 0, 1, 0, -w, 0, h, 0, 1, h, 0,
    0, 0, -w, 0, 0, w, 0, h, 0,
    1, 0, w, 1, 0, -w, 1, h, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const c = [];
  for (let i = 1; i < p.length; i += 3) { const k = p[i] > 0 ? 1.3 : 0.6; c.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
