// 9월 · 고뇌 — 광활한 대지에 혼자 농사짓는 기분. 설계 = .claude/skills/design-works/m09.md
// 허수아비(=나, glb) + 지평선까지 이어지는 고랑(인스턴싱) + 마른 풀(셰이더 바람).
// FIELD 진입 → 카메라가 천천히 뒤로 물러남(ctx.view). 클릭마다 허수아비 앞에 씨 한 알 + 싹, 10알이면 도장.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, wedgeHalfWidth, clickTracker, smooth, disposeTree } from './_lib_e.js';

export const month = 9;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w09;
  const F = W.furrow;
  const P = W.plant;
  const R = ctx.sector.center.length();          // 밭 중심 반지름 (로컬 원점 → 마당 중심 거리)
  const group = new THREE.Group();
  group.name = 'work_m09';

  // ---------- 허수아비 ----------
  const scarecrow = await ctx.loadGLB('models/m09_scarecrow.glb');
  scarecrow.name = 'm09_scarecrow';
  scarecrow.position.fromArray(W.scarecrow);
  group.add(scarecrow);

  // ---------- 고랑: 삼각 둔덕 프리즘, 줄마다 쐐기 폭만큼 X로 늘림 ----------
  const zStart = R - (ctx.sector.innerR + F.innerGap);   // 마당 쪽 첫 줄
  const rows = [];
  for (let z = zStart; R - z <= F.horizonR; z -= F.spacing) {
    const half = wedgeHalfWidth(ctx.sector, z, F.edgeMargin);
    if (half > 0.2) rows.push({ z, half });
  }
  const furrowGeo = ridgePrism(THREE, F.spacing, F.ridgeH);
  const furrows = new THREE.InstancedMesh(
    furrowGeo, new THREE.MeshLambertMaterial({ color: F.color, vertexColors: true }), rows.length,
  );
  furrows.name = 'm09_furrows';
  furrows.receiveShadow = true;
  furrows.frustumCulled = false;
  const m4 = new THREE.Matrix4();
  const col = new THREE.Color();
  const rand = rng(909);
  rows.forEach((r, i) => {
    m4.makeScale(r.half * 2, 1, 1).setPosition(0, 0, r.z);
    furrows.setMatrixAt(i, m4);
    furrows.setColorAt(i, col.setScalar(1 - F.jitter + rand() * F.jitter * 2));
  });
  group.add(furrows);

  // ---------- 마른 풀: 교차 잎 3장 포기, 정점 셰이더로 바람 ----------
  const G = W.grass;
  const timeU = { value: 0 };
  const grassMat = new THREE.MeshLambertMaterial({ color: G.color, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = timeU;
    sh.vertexShader = `uniform float uTime;\n${sh.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      #else
        float ph = 0.0;
      #endif
      float sway = (sin(uTime * ${G.speed.toFixed(3)} + ph) + 0.35 * sin(uTime * ${(G.speed * 2.3).toFixed(3)} + ph * 1.7))
        * ${G.amp.toFixed(3)} * position.y;
      transformed.x += sway;
      transformed.z += sway * 0.4;`,
    );
  };
  const grass = new THREE.InstancedMesh(grassClump(THREE), grassMat, G.count);
  grass.name = 'm09_grass';
  grass.receiveShadow = true;
  grass.frustumCulled = false;
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  let placed = 0;
  for (let tries = 0; placed < G.count && tries < G.count * 6; tries++) {
    const z = R - (ctx.sector.innerR + 0.5 + rand() * (G.rMax - ctx.sector.innerR));
    const half = wedgeHalfWidth(ctx.sector, z, F.edgeMargin);
    const x = (rand() * 2 - 1) * half;
    if (Math.hypot(x - W.scarecrow[0], z - W.scarecrow[2]) < 1.2) continue;   // 허수아비 발치 비움
    const h = G.hMin + rand() * (G.hMax - G.hMin);
    q.setFromAxisAngle(up, rand() * Math.PI);
    m4.compose(v3.set(x, 0, z), q, s3.set(h, h, h));
    grass.setMatrixAt(placed++, m4);
  }
  grass.count = placed;
  group.add(grass);

  // ---------- 씨·싹 (인스턴스, 심을 때마다 하나씩) ----------
  const seeds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.035, 8, 6).scale(1, 0.75, 1.3),
    new THREE.MeshLambertMaterial({ color: P.seed }), P.max,
  );
  const sprouts = new THREE.InstancedMesh(sproutGeo(THREE), new THREE.MeshLambertMaterial({ color: P.sprout }), P.max);
  for (const im of [seeds, sprouts]) {
    im.count = 0;
    im.frustumCulled = false;
    im.castShadow = true;
    group.add(im);
  }
  seeds.name = 'm09_seeds';
  sprouts.name = 'm09_sprouts';
  const ridgeTop = F.ridgeH;
  // 허수아비 앞(+Z) 첫 둔덕 줄 = 고랑 줄과 같은 z
  const j0 = Math.floor((zStart - (W.scarecrow[2] + P.gap)) / F.spacing);
  function cellOf(i) {
    const row = Math.floor(i / P.perRow);
    const c = i % P.perRow;
    const k = c === 0 ? 0 : (c % 2 ? (c + 1) / 2 : -c / 2);   // 가운데부터 좌우로
    return { x: W.scarecrow[0] + k * P.colGap, z: zStart - (j0 - row) * F.spacing };
  }
  const anims = [];   // { i, t, x, z }
  let planted = 0;

  function setPlant(a) {
    const tDrop = Math.min(1, a.t / P.dropDur);
    const tGrow = smooth((a.t - P.dropDur) / P.growDur);
    m4.makeTranslation(a.x, ridgeTop + (1 - tDrop * tDrop) * P.dropH, a.z);
    seeds.setMatrixAt(a.i, m4);
    const s = Math.max(1e-3, tGrow);
    m4.makeScale(s, s, s).setPosition(a.x, ridgeTop, a.z);
    sprouts.setMatrixAt(a.i, m4);
  }

  function plant() {
    const n = planted++;
    ctx.ui.setHint(`심은 칸 ${planted} / 끝없음`);
    if (planted === P.stampAt) ctx.ui.stamp();
    if (n >= P.max) return;   // 보이는 것은 여기까지, 카운터는 계속
    const a = { i: n, t: 0, ...cellOf(n) };
    seeds.count = sprouts.count = n + 1;
    setPlant(a);
    anims.push(a);
  }

  // ---------- 상태 ----------
  const click = clickTracker(W.clickPx);
  let viewIn = -1;   // >0 이면 물러나기까지 남은 초
  let swayT = 0;

  return {
    group,
    update(dt, t, state) {
      timeU.value = t;   // 바람은 늘 (유니폼 하나)
      if (state === 'idle') return;
      swayT += dt;
      scarecrow.rotation.z = Math.sin(swayT * 0.9) * W.sway;
      if (viewIn > 0 && state === 'field') {
        viewIn -= dt;
        if (viewIn <= 0) ctx.view({ target: W.view.target, distance: W.view.distance, height: W.view.height, dur: W.view.dur });
      }
      if (anims.length) {
        for (let k = anims.length - 1; k >= 0; k--) {
          const a = anims[k];
          a.t += dt;
          setPlant(a);
          if (a.t >= P.dropDur + P.growDur) anims.splice(k, 1);
        }
        seeds.instanceMatrix.needsUpdate = true;
        sprouts.instanceMatrix.needsUpdate = true;
      }
    },
    onEnter() {
      ctx.ui.setHint(planted ? `심은 칸 ${planted} / 끝없음` : ctx.info.hint);
      viewIn = W.view.delay;
    },
    onExit() {
      viewIn = -1;
      click.reset();
      // 진행 중이던 씨는 다 자란 모습으로
      for (const a of anims) { a.t = P.dropDur + P.growDur; setPlant(a); }
      anims.length = 0;
      seeds.instanceMatrix.needsUpdate = true;
      sprouts.instanceMatrix.needsUpdate = true;
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) plant();
    },
    dispose() { disposeTree(group); },
  };
}

/** 고랑 둔덕 하나: X로 -0.5..0.5 (인스턴스가 늘림), Z 밑변 = width, 꼭대기 y = h. 밑면 없음 */
function ridgePrism(THREE, width, h) {
  const w = width / 2;
  const p = [
    // 앞 경사 (+Z)
    -0.5, 0, w, 0.5, 0, w, 0.5, h, 0, -0.5, 0, w, 0.5, h, 0, -0.5, h, 0,
    // 뒤 경사 (-Z)
    0.5, 0, -w, -0.5, 0, -w, -0.5, h, 0, 0.5, 0, -w, -0.5, h, 0, 0.5, h, 0,
    // 양 끝
    -0.5, 0, -w, -0.5, 0, w, -0.5, h, 0,
    0.5, 0, w, 0.5, 0, -w, 0.5, h, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  // 골은 어둡게, 둔덕 꼭대기는 밝게 → 줄무늬가 지평선까지 읽힘
  const c = [];
  for (let i = 1; i < p.length; i += 3) { const k = p[i] > 0 ? 1.18 : 0.62; c.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

/** 마른 풀 한 포기: 높이 1 m 기준 가는 삼각 잎 3장을 교차 (인스턴스가 높이로 스케일) */
function grassClump(THREE) {
  const p = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const c = Math.cos(a) * 0.05;
    const s = Math.sin(a) * 0.05;
    const lean = (k - 1) * 0.12;
    p.push(-c, 0, -s, c, 0, s, lean * Math.sin(a + 1), 1, lean * Math.cos(a + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** 작은 싹: 줄기 + 잎 두 장 (높이 ~0.2 m) */
function sproutGeo(THREE) {
  const stem = new THREE.CylinderGeometry(0.01, 0.015, 0.17, 5).translate(0, 0.085, 0);
  const leaf = (sx) => new THREE.SphereGeometry(0.06, 6, 4)
    .scale(1, 0.25, 0.55).rotateZ(sx * 0.5).translate(sx * 0.05, 0.17, 0);
  const g = mergeGeometries([stem, leaf(1), leaf(-1)]);
  return g;
}
