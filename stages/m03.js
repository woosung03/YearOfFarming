// 3월 설렘 — 파종 무대 (배치 6 1단계 · 무대 구도 기준 첫 구현). SoT = design-works/m03.md §C안 무대 · §배치 6 구현
// 그 달 땅(3월: 갓 간 이랑·연두 언덕 — 이랑 새싹은 심은 뒤 처음 밭 위로 올라갈 때 돋음) 한쪽을 판 구덩이(도랑) — 땅은 buildStage land.height로 파고,
// 구덩이 안쪽 벽(z = pit.zWall, 앞 = +Z)에 흙 단면 판을 세운다. 밭 클릭 → 공중의 빛나는 씨앗(m03_seed)이 가장 가까운
// 이랑 밑 벽 가장자리에 묻힘 → ctx.view로 구덩이 안 벽 앞 → 주인공 = 씨앗과 뿌리, 알고리즘 = L-System(#09) 하나:
// 문법을 세대마다 한 번 다시 써서(시간) 뿌리가 단면 위로 갈라져 내려감 → 떡잎 둘(Shape Key) → 도장.
// 물기 Curl 입자·봄비·씨앗 빛 = 분위기(카드에 안 씀). 다시 클릭 = 밭 위(대표 구도) ↔ 단면.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m03.js (ctx.config.stages[3])
import { buildStage } from './_stage.js';
import { loadSeed, createBranches, lsystem, turtle, pipeRadii } from './_tree.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';
import { strataColor, soilFaceMaterial, createRain } from './m03/fx.js';
import { glowTexture, createGlowPoints } from './_fx.js';

export const month = 3;
export const assets = ['models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const easeOutCubic = (k) => 1 - (1 - k) ** 3;
/** 심장 박동 (0..1 위상 → 0..1): 쿵-쿵 두 번 */
function heartbeat(phase) {
  const bump = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
  return Math.min(1, bump(phase, 0.12, 0.05) + 0.6 * bump(phase, 0.32, 0.06));
}
const SEED_H = 0.416;   // m03_seed 높이 (배율 1, 생성기 SEED_R 0.16 × STRETCH 1.3 × 2)

/**
 * 뿌리 L-System 세대 1..G를 미리 계산 (원점 = 씨앗 밑, 거북이 좌표 — 3D, z = 단면 평면에서 앞뒤 · 벽 앞으로 접는 건 load의 lift).
 * 마디 길이 고정 + 상태 해시 흔들림 → G(n)의 그림이 G(n+1) 안에 그대로 남음 → 마지막 세대 마디 목록 하나에
 * 마디마다 처음 나온 세대(born) · 세대별 파이프 굵기(radius[g]) · 그 세대의 끝인가(term 비트)를 붙인다.
 */
function buildRoots(R, origin) {
  const key = (s) => `${s.a.map((v) => Math.round(v * 1000)).join(',')}>${s.b.map((v) => Math.round(v * 1000)).join(',')}`;
  const opts = {
    origin, heading: [0, -1, 0], normal: [0, 0, 1], angle: R.angle, seg: R.seg, jitter: R.jitter, wobble: R.wobble,
    tropism: { dir: [0, -1, 0], k: R.tropism },
  };
  const gens = [];
  for (let g = 1; g <= R.gens; g++) {
    const t = turtle(lsystem(R.axiom, R.rule, g), opts);
    pipeRadii(t.segs, { tipR: R.tipR, exp: R.exp, maxR: R.maxR });
    gens.push(t);
  }
  const segs = gens[R.gens - 1].segs;
  const index = new Map(segs.map((s, i) => [key(s), i]));
  const born = new Uint8Array(segs.length).fill(R.gens);
  const term = new Uint8Array(segs.length);
  const radius = [new Float32Array(segs.length)];
  const minNew = [0], maxD = [0];
  for (let g = 1; g <= R.gens; g++) {
    const r = new Float32Array(segs.length);
    let md = 0;
    const local = gens[g - 1].segs.map((s) => index.get(key(s)));
    gens[g - 1].segs.forEach((s, j) => {
      const i = local[j];
      if (i === undefined) return;
      r[i] = s.r;
      if (born[i] > g) born[i] = g;
      md = Math.max(md, s.d1);
    });
    for (const tip of gens[g - 1].tips) {
      const i = local[tip.seg];
      if (i !== undefined) term[i] |= 1 << g;
    }
    radius.push(r);
    maxD.push(md);
  }
  for (let g = 1; g <= R.gens; g++) {
    let mn = Infinity;
    segs.forEach((s, i) => { if (born[i] === g) mn = Math.min(mn, s.d0); });
    minNew.push(mn === Infinity ? 0 : mn);
  }
  return { segs, born, term, radius, minNew, maxD };
}

function findMaterial(root, name) {
  let found = null;
  root.traverse((o) => {
    if (found || !o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.name === name) { found = m; break; }
  });
  return found;
}

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const P = S.pit, F = S.face, SD = S.seed, R = S.roots, V = S.view, W = S.water, SP = S.sprout;
  const zW = P.zWall;

  // ---------- 땅 + 구덩이 (land.height로 파고 tint로 흙 층 색) ----------
  function dig(x, z) {
    const v = z - zW;
    if (v < -0.05 || v >= P.length) return 0;
    const a = Math.abs(x);
    if (a >= P.halfW) return 0;
    const ramp = 1 - smooth(P.flat, P.length, v);
    return Math.min(P.depth * ramp, (P.halfW - a) * P.sideK);
  }
  const tintC = new THREE.Color();
  const clear = [];
  for (let z = zW + P.clearR * 0.5; z < zW + P.length + P.clearR; z += P.clearR) {
    for (let x = -P.halfW; x <= P.halfW + 1e-6; x += P.clearR) clear.push({ x, z, r: P.clearR });
  }
  for (const x of SD.ridges) clear.push({ x, z: zW - 0.35, r: 0.6 });   // 씨앗 자리 이랑 (떡잎이 새싹 무리에 묻히지 않게)
  const st = buildStage(ctx, {
    land: {
      // 구덩이 면 = 이랑 없는 매끈한 −dig (바닥 평평), 가장자리 얕은 곳은 이랑 골이 그대로 남음
      height: (x, z, h) => { const d = dig(x, z); return d > 0 ? Math.min(h, -d) : h; },
      tint: (x, z, c, h) => {
        if (dig(x, z) <= 0.004) return;
        const d = Math.max(0, -h);
        strataColor(THREE, F, d, tintC);
        tintC.multiplyScalar(1 - (1 - P.floorShade) * smooth(P.depth * 0.75, P.depth, d));
        const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
        tintC.offsetHSL(0, 0, ((n - Math.floor(n)) - 0.5) * 0.05);
        c.lerp(tintC, smooth(0, 0.1, d));
      },
      clear,
    },
  });
  const { scene, land } = st;
  const tex = glowTexture(THREE);

  // ---------- (배치 7 a1) 유령 뿌리: 심기 전 벽 안 희미한 빛 = 같은 문법의 첫 세대를 다 자란 크기(마디 × 2^(gens−1))로 ----------
  //   뿌리 원점과 같은 높이, 씨앗이 떠 있는 x. 첫 세대 20마디 → 4세대 뿌리와 거의 같은 폭·깊이 (앞으로 자랄 큰 줄기 미리보기)
  const GH = S.ghost;
  const ghostSegs = turtle(lsystem(R.axiom, R.rule, GH.gens), {
    origin: [GH.x, SD.y + SEED_H * SD.scale * 0.15, 0], heading: [0, -1, 0], normal: [0, 0, 1],
    angle: R.angle, seg: R.seg * 2 ** (R.gens - GH.gens), jitter: R.jitter, wobble: R.wobble, tropism: { dir: [0, -1, 0], k: R.tropism },
  }).segs;   // 배치 12: 3D 뿌리 — 유령 줄은 단면 셰이더 안이라 xy(벽에 비친 그림)만 씀

  // ---------- 벽 단면 판 (무대 좌표 그대로, 열마다 윗변 = 벽 바로 뒤 지면 높이 — 땅 격자 0.25 m 열에 맞춤) ----------
  function buildFace() {
    const step = 0.25;
    const x0 = -P.halfW - step, cols = Math.round((2 * P.halfW + 2 * step) / step) + 1;
    const yBot = -P.depth - 0.4;
    const pos = new Float32Array(cols * 6), top = new Float32Array(cols * 2), idx = [];
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * step;
      const yT = land.heightAt(x, zW - step);
      pos.set([x, yT, zW, x, yBot, zW], i * 6);
      top[i * 2] = top[i * 2 + 1] = yT;
      if (i < cols - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aTop', new THREE.BufferAttribute(top, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, soilFaceMaterial(THREE, F, ghostSegs.length, S.wet.n));
    m.name = 'm03_face';
    return m;
  }
  const face = buildFace();
  scene.add(face);
  const FU = face.material.uniforms;
  ghostSegs.forEach((sg, i) => FU.uGhostSeg.value[i].set(sg.a[0], sg.a[1], sg.b[0], sg.b[1]));
  FU.uGhostW.value = GH.width;
  FU.uGhostWave.value = GH.wave;
  FU.uGhostColor.value.set(GH.color);
  // (배치 8) 물기 번짐 셰이더 값
  const WT = S.wet, NW = FU.uWetPts.value.length;
  FU.uWetDark.value = WT.dark;
  FU.uWetTint.value.fromArray(WT.tint);
  FU.uWetNoise.value = WT.noise;
  FU.uWetEdge.value = WT.edge;
  FU.uWetRim.value = WT.rim;

  // ---------- 씨앗 (1학기 공용 _tree.js — 메시 이름 m03_seed 유지) ----------
  const seed = await loadSeed(ctx);
  seed.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });   // 빛나는 씨앗은 그림자 없음
  const sprout = seed.getObjectByName('m03_sprout');
  const seedMat = findMaterial(seed, 'm03_seed_glow');
  const sproutMat = sprout && findMaterial(sprout, 'm03_sprout');
  if (sproutMat) { sproutMat.emissive = sproutMat.color.clone(); sproutMat.emissiveIntensity = SP.emissive; }
  const keys = sprout?.morphTargetInfluences || [];   // [stage1, stage2, stage3] 절대 모양 → 합 1로 섞음
  if (sprout) sprout.visible = false;
  const hoverPos = new THREE.Vector3().fromArray(SD.hover);
  seed.position.copy(hoverPos);
  seed.scale.setScalar(SD.hoverScale);
  scene.add(seed);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, color: SD.halo.color, opacity: SD.halo.opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.name = 'm03_halo';
  halo.raycast = () => {};
  scene.add(halo);

  // ---------- 단면 묶음: 씨앗을 심은 이랑 x로 옮겨지는 group (원점 = 벽 위 그 이랑, z = 단면 평면) ----------
  const sec = new THREE.Group();
  sec.name = 'm03_section';
  sec.position.set(0, 0, zW);
  sec.visible = false;
  scene.add(sec);

  // 뿌리 L-System (#09): 세대 1..G 미리 계산 → 마디를 원통 InstancedMesh(_tree.js createBranches)로
  const RT = buildRoots(R, [0, SD.y + SEED_H * SD.scale * 0.15, 0]);
  const noise = createNoise(303);
  // 배치 12 (사용자 2026-12-12 "뿌리 2D → 3D"): 거북이 z를 벽 앞 반공간으로 — 벽 뒤(−z)는 앞으로 접고(|z|) knee 넘으면 max까지 부드럽게 눌러 담음.
  //   점마다 정해진 함수라 세대가 늘어도 옛 마디 자리 그대로 (buildRoots 짝 맞추기는 거북이 좌표로 이미 끝남)
  const DZ = R.depth, zSpan = DZ.max - DZ.knee;
  const fold = (z) => { const u = Math.abs(z); return u <= DZ.knee ? u : DZ.knee + zSpan * Math.tanh((u - DZ.knee) / zSpan); };
  const lift = (p) => { p[2] = R.zLift + R.zAmp * (0.5 + 0.5 * noise.noise3(p[0] * 2.2, p[1] * 2.2, 3.1)) + fold(p[2]); };
  for (const s of RT.segs) { s.a = s.a.slice(); s.b = s.b.slice(); lift(s.a); lift(s.b); }
  const rootMat = new THREE.MeshStandardMaterial({
    name: 'm03_root', color: '#FFFFFF', roughness: 0.8,
    emissive: new THREE.Color(R.emissive), emissiveIntensity: R.emissiveIntensity,
  });
  // 뿌리 최소 굵기는 이 무대 값 (공용 CONFIG.tree.branch.minR 0.015는 나무 가지용 — 6.6 cm 마디에는 뭉툭함)
  const treeCfg = { ...ctx.config.tree, branch: { ...ctx.config.tree.branch, minR: R.minR } };
  const roots = createBranches(THREE, treeCfg, { capacity: RT.segs.length, material: rootMat });
  roots.mesh.name = 'm03_roots';
  roots.mesh.castShadow = false;
  roots.mesh.receiveShadow = false;
  roots.mesh.frustumCulled = false;
  roots.mesh.raycast = () => {};
  sec.add(roots.mesh);
  const minR = R.minR;
  const cTip = new THREE.Color(R.color), cOld = new THREE.Color(R.oldColor), cTmp = new THREE.Color();

  // 자라는 뿌리 끝 빛 (분위기)
  const T = S.tips;
  const tips = createGlowPoints(THREE, { capacity: RT.segs.length, color: T.color, size: T.size, opacity: T.opacity, map: tex });
  tips.points.name = 'm03_tips';
  tips.points.renderOrder = 3;
  sec.add(tips.points);

  // 물기 (분위기 — Curl Noise): 단면 앞 평면 입자 → 가까운 뿌리 끝으로 끌려가 스며듦
  const WMAX = W.counts[W.counts.length - 1];
  const water = createGlowPoints(THREE, { capacity: WMAX, color: W.color, size: W.size, opacity: W.opacity, map: tex });
  water.points.name = 'm03_water';
  water.points.renderOrder = 4;
  sec.add(water.points);
  const wAge = new Float32Array(WMAX), wLife = new Float32Array(WMAX);
  const wIn = new Float32Array(WMAX);   // 배치 10: 새로 보이기 시작한 물 알갱이가 W.appear s 동안 서서히 (세대마다 수가 늘 때 한 번에 생기지 않게)
  let wShown = 0;
  const rnd = mulberry32(303);
  const [bx0, bx1, by0, by1] = W.box;
  const wz = R.zLift + R.zAmp + 0.02;
  function spawnWater(i, randomAge) {
    water.pos[i * 3] = bx0 + rnd() * (bx1 - bx0);
    water.pos[i * 3 + 1] = by0 + rnd() * (by1 - by0);
    water.pos[i * 3 + 2] = wz;
    wLife[i] = W.life[0] + rnd() * (W.life[1] - W.life[0]);
    wAge[i] = randomAge ? rnd() * wLife[i] : 0;
  }
  for (let i = 0; i < WMAX; i++) spawnWater(i, true);
  const GC = W.cell, GX = Math.ceil((bx1 - bx0) / GC), GY = Math.ceil((by1 - by0) / GC);
  const nearTip = new Int32Array(GX * GY).fill(-1);
  const tipXY = new Float32Array(RT.segs.length * 2);
  let tipN = 0;

  // 봄비 (분위기 — GPU)
  const rain = createRain(THREE, S.rain);
  scene.add(rain.mesh);

  // 밭 새싹 (사용자 지시 2026-12-10): 처음엔 맨 이랑 → 심은 뒤 처음 밭 위로 올라갈 때 씨앗 자리에서 바깥으로 물결처럼,
  // 심은 새싹과 같은 모델(m03_sprout)·같은 자람(닫힌 눈이 흙을 밀고 올라옴 → 떡잎 펼침 → 떡잎 둘 + 본잎 눈)으로 서서히 돋음
  // ("내가 심은 씨앗처럼 위로 서서히"). 자리 = 땅 이랑 새싹 층(stage_tufts_N — 이랑 꼭대기·구덩이 비킴)을 빌리고 그 층은 숨김
  // — 공용 _land.js 그대로. InstancedMesh 하나 + 인스턴스 Shape Key(setMorphAt → morphTexture)
  const FS = S.fieldSprouts;
  const tufts = scene.getObjectByName(`stage_tufts_${FS.layer}`);
  if (tufts) tufts.visible = false;
  const fsN = tufts && sprout ? tufts.count : 0;
  const fsX = new Float32Array(fsN * 3), fsYaw = new Float32Array(fsN * 2), fsS = new Float32Array(fsN), fsDelay = new Float32Array(fsN);
  const pose = [0, 0, 0];
  let field = null, fsMorph = null, fsT = -1, fsEnd = 0;      // fsT: −1 = 아직(숨김) · ≥ 0 = 돋기 시작 뒤 시간
  if (fsN) {
    const ta = tufts.instanceMatrix.array, r = mulberry32(311);
    for (let i = 0; i < fsN; i++) {
      fsX.set([ta[i * 16 + 12], ta[i * 16 + 13], ta[i * 16 + 14]], i * 3);
      const a = r() * Math.PI * 2;
      fsYaw[i * 2] = Math.cos(a); fsYaw[i * 2 + 1] = Math.sin(a);
      fsS[i] = FS.scale[0] + r() * (FS.scale[1] - FS.scale[0]);
    }
    const mat = (sproutMat || sprout.material).clone();
    mat.emissiveIntensity = FS.emissive;
    field = new THREE.InstancedMesh(sprout.geometry, mat, fsN);
    field.name = 'm03_field_sprouts';
    field.frustumCulled = false;        // 처음 크기가 0이라 경계 구가 틀림 — 밭 하나라 그냥 그림
    field.receiveShadow = true;
    field.visible = false;
    const c = new THREE.Color(), zero = { morphTargetInfluences: new Array(keys.length).fill(0) };
    for (let i = 0; i < fsN; i++) {
      field.setColorAt(i, c.setRGB(1, 1, 1).offsetHSL((r() - 0.5) * 0.03, 0, -r() * FS.tint));
      field.setMorphAt(i, zero);
    }
    fsMorph = field.morphTexture.source.data.data;
    scene.add(field);
  }
  function startFieldSprouts() {
    if (!field || fsT >= 0) return;
    const r = mulberry32(313);
    for (let i = 0; i < fsN; i++) {
      const d = Math.hypot(fsX[i * 3] - px, fsX[i * 3 + 2] - zW);
      fsDelay[i] = FS.delay + d / FS.speed + r() * FS.jitter;
      fsEnd = Math.max(fsEnd, fsDelay[i] + FS.dur);
    }
    fsT = 0;
    writeFieldSprouts();
    field.visible = true;
  }
  function writeFieldSprouts() {
    const a = field.instanceMatrix.array, L = keys.length + 1, rel = sprout.geometry.morphTargetsRelative;
    for (let i = 0; i < fsN; i++) {
      const p = clamp01((fsT - fsDelay[i]) / FS.dur) * G;        // 심은 새싹과 같은 진행 0..G
      sproutPose(p, pose);
      const s = p > 0 ? fsS[i] * (0.3 + 0.7 * pose[0]) : 1e-3;   // 0 크기는 법선이 NaN — 아주 작게
      const o = i * 16, cs = fsYaw[i * 2] * s, sn = fsYaw[i * 2 + 1] * s;
      a[o] = cs; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = s; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = cs; a[o + 11] = 0;
      a[o + 12] = fsX[i * 3]; a[o + 13] = fsX[i * 3 + 1] - FS.sink * (1 - pose[0]); a[o + 14] = fsX[i * 3 + 2]; a[o + 15] = 1;
      const m = i * L;
      fsMorph[m] = rel ? 1 : 1 - pose[1] - pose[2];
      fsMorph[m + 1] = pose[1]; fsMorph[m + 2] = pose[2];
    }
    field.instanceMatrix.needsUpdate = true;
    field.morphTexture.needsUpdate = true;
  }

  // ---------- 상태 ----------
  let phase = 'hover';          // hover → falling → planted
  let px = 0;                   // 심은 이랑 x
  let fallT = 0, pulseT = -1;
  let growP = 0;                // 뿌리 진행 0..gens (세대 = ceil)
  let growing = false, growDelay = 0, growT = 0, shownGen = 0, done = false;
  let inSection = false, moving = false, viewTok = 0, alive = true;
  let rootsDirty = false, tipClock = 0, doneT = -1, stepped = false;
  let riseT = -1;               // 다 자란 뒤 저절로 밭 위로까지 남은 시간 (−1 = 없음)
  // 배치 10 (사용자 2026-12-12 "한번에 바꾸지 말고 서서히"): 씨앗이 닿은 뒤 SD.settle s 동안 공중 빛 → 묻힌 빛 · 새싹 · 벽 빛이 서서히
  let landT = -1, plantK = 0, rotFrom = 0;
  let down = null;
  const segOut = [];
  const curl = [0, 0];
  const fallFrom = new THREE.Vector3(), fallTo = new THREE.Vector3(), _d = new THREE.Vector3();
  const dbs = new THREE.Vector2();
  const G = R.gens;
  const genStart = [0];
  for (let g = 0; g < G; g++) genStart.push(genStart[g] + R.genDur[g]);
  /** 자란 시간 → 진행 0..G (세대 g 안에서 genDur[g]에 걸쳐 0..1) */
  function progressAt(tt) {
    for (let g = 0; g < G; g++) if (tt < genStart[g + 1]) return g + (tt - genStart[g]) / R.genDur[g];
    return G;
  }

  function hint() {
    if (phase !== 'planted' || !growing) return;
    const g = Math.min(G, Math.max(1, Math.ceil(growP)));
    ctx.ui.setHint(done ? `뿌리가 다 자랐습니다. (${G} / ${G})` : `뿌리가 자라는 중… (${g} / ${G})`);
  }

  // ---- 시점 (ctx.view): 단면 = 벽 앞 정면. ctx.view는 지금 수평 방향을 유지 → 비스듬하면 먼저 대표 구도로 (정면 +Z) ----
  function facingWall() {
    ctx.camera.getWorldDirection(_d);
    return Math.abs(_d.x) < 0.03 * Math.hypot(_d.x, _d.z) && _d.z < 0;
  }
  //   단면에 도착하면 궤도 카메라를 다시 켬 — 한계는 V.orbit (사용자 2026-12-12: 뿌리가 자라는 동안 돌려 보기).
  //   이미 단면에서 물러날 때(세대 3)는 대표 구도로 돌아가지 않음 — ctx.view가 사용자가 돌려 놓은 수평 방향을 지키고 거리·높이만 바꿈
  async function toSection(dur = V.dur) {
    const tok = ++viewTok;
    const already = inSection;
    inSection = true;
    moving = true;
    ctx.orbit(false);                                   // 이동 동안만 끔 (두 이동 사이 한 프레임에 한계로 튀지 않게)
    if (!already && !facingWall()) {
      await ctx.view(null);
      if (tok !== viewTok || !alive) return false;
    }
    const far = stepped || growP > V.stepAt;              // 가까이(세대 1·2) → 물러난 뒤(세대 3·4)
    const dist = far ? V.dist : V.near.dist, lookY = far ? V.lookY : V.near.lookY;
    const h = V.eyeY - lookY;
    if (far) stepped = true;
    ctx.orbitLimits(V.orbit);                           // ctx.view 전에 — 거리 한계가 단면 값을 따르게
    await ctx.view({ target: [px + V.offX, lookY, zW], distance: Math.hypot(dist, h), height: h, dur });
    if (tok !== viewTok) return false;
    moving = false;
    if (alive) ctx.orbit(true);
    return alive;
  }
  function toAbove() {
    const tok = ++viewTok;
    inSection = false;
    moving = true;
    ctx.orbit(false);
    ctx.orbitLimits(null);        // 대표 구도 한계로 (ctx.view(null)의 거리 한계도 이걸 따름)
    startFieldSprouts();          // 심은 뒤 처음 올라갈 때 한 번 — 밭 새싹이 씨앗 자리에서 바깥으로 돋음
    ctx.view(null).then(() => {
      if (tok !== viewTok || !alive) return;
      moving = false;
      ctx.orbit(true);
    });
  }

  function plant(x) {
    let best = SD.ridges[0];
    for (const r of SD.ridges) if (Math.abs(r - x) < Math.abs(best - x)) best = r;
    px = best;
    sec.position.x = px;
    FU.uSeed.value.set(px, SD.y + SEED_H * SD.scale * 0.5);
    phase = 'falling';
    fallT = 0;
    fallFrom.copy(seed.position);
    rotFrom = ((seed.rotation.y % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;   // 닿을 때 0이 되게 (돌다 툭 멈추지 않게)
    fallTo.set(px, SD.y, zW + SD.zOut);
    ctx.ui.setHint('씨앗이 흙에 묻히는 중…');   // (배치 7 a1) 낙하·카메라 이동 동안 — 착지 안내("밭을 클릭…")가 남아 있지 않게
    toSection().then((ok) => { if (ok) { growing = true; growDelay = R.startDelay; hint(); } });
  }

  function landSeed() {
    phase = 'planted';
    seed.position.copy(fallTo);
    seed.scale.setScalar(SD.scale);
    seed.rotation.set(0, 0, 0);
    if (sprout) sprout.visible = true;
    sec.visible = true;
    pulseT = 0;
    landT = 0; plantK = 0;
    applySprout();
  }

  // ---- 뿌리 쓰기: 세대 g의 새 마디는 경로 거리 순으로 자라 나오고, 이전 마디 굵기는 다음 세대 파이프 굵기로 ----
  function writeRoots() {
    const g = Math.min(G, Math.max(1, Math.ceil(growP)));
    const f = clamp01(growP - (g - 1));
    const ef = easeInOut(f);
    const reveal = growP <= 0 ? -1 : RT.minNew[g] + (RT.maxD[g] + 0.01 - RT.minNew[g]) * ef;
    const rOld = RT.radius[g - 1], rNew = RT.radius[g];
    const bit = 1 << g;
    segOut.length = 0;
    tipN = 0;
    let n = 0;
    const segs = RT.segs;
    const tipLive = done ? 1 - easeInOut(clamp01(doneT / R.doneDur)) : 1;   // 배치 10: 다 자란 순간 끝 빛이 doneDur 동안 꺼짐
    for (let i = 0; i < segs.length; i++) {
      const b = RT.born[i];
      if (b > g) continue;
      const s = segs[i];
      if (b === g && s.d0 >= reveal) continue;
      const k = b < g ? 1 : Math.min(1, (reveal - s.d0) / (s.d1 - s.d0));
      const end = k >= 1 ? s.b : [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k, s.a[2] + (s.b[2] - s.a[2]) * k];
      const r = b < g ? rOld[i] + (rNew[i] - rOld[i]) * ef : rNew[i] * Math.min(1, 0.35 + 0.65 * k);
      segOut.push({ a: s.a, b: end, r });
      // 색: 가는 끝 = 밝은 상아색, 굵은 뿌리 = 갈색 쪽
      roots.mesh.setColorAt(n, cTmp.copy(cTip).lerp(cOld, smooth(minR, R.maxR, r)));
      // 끝 빛: 자라는 끝 = 1, 이번 세대 끝에 닿은 뒤 = fade(경로 m) 동안 줄어듦
      let a = 0;
      if (b === g && k < 1) a = 1;
      else if (RT.term[i] & bit) a = Math.max(0, 1 - (reveal - s.d1) / T.fade) * tipLive;
      // 배치 10: 세대가 바뀔 때 앞 세대 끝 빛이 툭 꺼지지 않고 새 세대 첫 1/4 동안 줄어듦
      if (g > 1 && b < g && (RT.term[i] & (bit >> 1)) && f < 0.25) a = Math.max(a, Math.max(0, 1 - (RT.maxD[g - 1] + 0.01 - s.d1) / T.fade) * (1 - f / 0.25) * tipLive);
      if (a > 0) {
        tips.pos[n * 3] = end[0]; tips.pos[n * 3 + 1] = end[1]; tips.pos[n * 3 + 2] = end[2] + 0.02;
      }
      tips.alpha[n] = a;
      if (RT.term[i] & bit || (b === g && k < 1)) { tipXY[tipN * 2] = end[0]; tipXY[tipN * 2 + 1] = end[1]; tipN++; }
      n++;
    }
    roots.set(segOut);
    if (roots.mesh.instanceColor) roots.mesh.instanceColor.needsUpdate = true;
    tips.setCount(n);
    tips.commit();
    rootsDirty = false;
  }

  function updateTipGrid() {
    nearTip.fill(-1);
    if (!tipN) return;
    const reach2 = W.reach * W.reach;
    for (let gy = 0; gy < GY; gy++) {
      const y = by0 + (gy + 0.5) * GC;
      for (let gx = 0; gx < GX; gx++) {
        const x = bx0 + (gx + 0.5) * GC;
        let best = reach2, bi = -1;
        for (let t = 0; t < tipN; t++) {
          const dx = tipXY[t * 2] - x, dy = tipXY[t * 2 + 1] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 < best) { best = d2; bi = t; }
        }
        nearTip[gy * GX + gx] = bi;
      }
    }
  }

  // ---- (배치 8) 물기 번짐: 젖은 점 NW개가 뿌리 끝을 하나씩 맡아 따라감 (단면 셰이더 uWetPts — 무대 좌표 = 끝 + 이랑 x) ----
  //   점마다 가까운(아직 다른 점이 맡지 않은) 끝을 every초마다 다시 고름. jump보다 멀면 따라가지 않고 그 자리 젖은 자국으로 남음 →
  //   남은 점이 없을 때만 가장 오래 남은 자국을 거둬(세기 → 0) 새 끝으로. 다 자란 뒤엔 그대로 (젖은 자국이 남음)
  const wX = new Float32Array(NW), wY = new Float32Array(NW), wR = new Float32Array(NW), wA = new Float32Array(NW), wetAge = new Float32Array(NW);
  const wTip = new Int32Array(NW).fill(-1), wOn = new Uint8Array(NW), wGo = new Uint8Array(NW);   // 맡은 끝 (−1 = 없음) · 쓰는 점 · 거두는 중
  const claimed = new Uint8Array(RT.segs.length);
  let wetClock = 0;
  function retargetWet() {
    if (!tipN) return;
    claimed.fill(0, 0, tipN);
    const jump2 = WT.jump * WT.jump;
    for (let k = 0; k < NW; k++) {
      if (!wOn[k] || wGo[k]) { wTip[k] = -1; continue; }
      let best = jump2, bi = -1;
      for (let t = 0; t < tipN; t++) {
        if (claimed[t]) continue;
        const dx = tipXY[t * 2] + px - wX[k], dy = tipXY[t * 2 + 1] - wY[k], d2 = dx * dx + dy * dy;
        if (d2 < best) { best = d2; bi = t; }
      }
      wTip[k] = bi;                              // 없으면 −1 = 그 자리 젖은 자국으로 남음
      if (bi >= 0) claimed[bi] = 1;
    }
    // 아직 아무 점도 맡지 않은 끝 → 빈 점에 (끝 목록을 고르게 건너뛰며). 빈 점이 없으면 가장 오래 남은 자국 하나를 거둠
    let free = 0;
    for (let t = 0; t < tipN; t++) if (!claimed[t]) free++;
    if (!free) return;
    const stride = Math.max(1, Math.floor(free / NW));
    let seen = 0;
    for (let t = 0; t < tipN; t++) {
      if (claimed[t] || (seen++ % stride)) continue;
      let k = wOn.indexOf(0);
      if (k < 0) {
        let old = -1, oa = -1;
        for (let j = 0; j < NW; j++) if (wTip[j] < 0 && !wGo[j] && wetAge[j] > oa) { oa = wetAge[j]; old = j; }
        if (old >= 0) wGo[old] = 1;
        break;
      }
      wOn[k] = 1; wGo[k] = 0; wTip[k] = t; claimed[t] = 1;
      wX[k] = tipXY[t * 2] + px; wY[k] = tipXY[t * 2 + 1];
      wR[k] = WT.r[0]; wA[k] = 0; wetAge[k] = 0;
    }
  }
  function stepWet(dt) {
    if (!done) {
      wetClock -= dt;
      if (wetClock <= 0) { wetClock = WT.every; retargetWet(); }
    }
    const kf = 1 - Math.exp(-WT.follow * dt);
    for (let k = 0; k < NW; k++) {
      const U4 = FU.uWetPts.value[k];
      if (!wOn[k]) { U4.w = 0; continue; }
      const t = wTip[k];
      if (t >= 0 && t < tipN && !done) { wX[k] += (tipXY[t * 2] + px - wX[k]) * kf; wY[k] += (tipXY[t * 2 + 1] - wY[k]) * kf; }
      wetAge[k] += dt;
      if (wGo[k]) {
        wA[k] = Math.max(0, wA[k] - dt / WT.fadeIn);
        if (wA[k] <= 0) { wOn[k] = 0; wGo[k] = 0; wTip[k] = -1; }
      } else wA[k] = Math.min(1, wA[k] + dt / WT.fadeIn);
      wR[k] = WT.r[0] + (WT.r[1] - WT.r[0]) * easeOutCubic(clamp01(wetAge[k] / WT.grow));
      U4.set(wX[k], wY[k], wR[k], wA[k]);
    }
    FU.uWetSeed.value.set(WT.seedR[0] + (WT.seedR[1] - WT.seedR[0]) * easeOutCubic(growP / G), clamp01(growP * 2));
  }

  function stepWater(dt, t, count, pull) {
    const ct = t * W.curlTime;
    for (let i = wShown; i < count; i++) wIn[i] = 0;
    wShown = count;
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      wIn[i] = Math.min(1, wIn[i] + dt / W.appear);
      wAge[i] += dt;
      if (wAge[i] >= wLife[i]) spawnWater(i, false);
      let x = water.pos[o], y = water.pos[o + 1];
      noise.curl2(x * W.curlScale, y * W.curlScale, ct, 1e-3, curl);
      let vx = curl[0] * W.curlAmp, vy = curl[1] * W.curlAmp;
      let soak = 1;
      const gx = Math.floor((x - bx0) / GC), gy = Math.floor((y - by0) / GC);
      if (pull > 0 && gx >= 0 && gx < GX && gy >= 0 && gy < GY) {
        const ti = nearTip[gy * GX + gx];
        if (ti >= 0) {
          const dx = tipXY[ti * 2] - x, dy = tipXY[ti * 2 + 1] - y, d = Math.hypot(dx, dy) || 1;
          if (d < W.absorb) { spawnWater(i, false); water.alpha[i] = 0; continue; }   // 뿌리 끝에 스며듦
          const k = pull * (1 - d / (W.reach * 1.4));
          vx += (dx / d) * k; vy += (dy / d) * k;
          soak = Math.min(1, d / 0.3);
        }
      }
      x += vx * dt; y += vy * dt;
      if (x < bx0 || x > bx1 || y < by0 || y > by1) { spawnWater(i, false); water.alpha[i] = 0; continue; }
      water.pos[o] = x; water.pos[o + 1] = y;
      const k = wAge[i] / wLife[i];
      water.alpha[i] = Math.min(1, k * 4) * Math.min(1, (1 - k) * 3) * soak * wIn[i];
    }
    water.setCount(count);
    water.commit();
  }

  /** 새싹 Shape Key: 진행 0..open[0] 닫힌 눈이 자람 → open 떡잎 펼침(stage1) → grow 떡잎 둘 + 본잎 눈(stage2) */
  /** 새싹 모양 (진행 0..G — 심은 새싹·밭 새싹이 같이 씀) → out = [눈 자람 0..1, stage1, stage2] */
  function sproutPose(p, out) {
    out[0] = easeOutCubic(clamp01(p / SP.open[0]));
    if (p <= SP.grow[0]) { out[1] = easeInOut(clamp01((p - SP.open[0]) / (SP.open[1] - SP.open[0]))); out[2] = 0; }
    else { const k = easeInOut(clamp01((p - SP.grow[0]) / (SP.grow[1] - SP.grow[0]))); out[1] = 1 - k; out[2] = k; }
    return out;
  }
  function applySprout() {
    if (!sprout) return;
    sproutPose(growP, pose);
    sprout.scale.setScalar(Math.max((0.4 + 0.6 * pose[0]) * plantK, 1e-4));
    keys.fill(0);
    keys[0] = pose[1]; keys[1] = pose[2];
  }

  function finish() {
    done = true;
    doneT = 0;
    pulseT = 0;
    rootsDirty = true;
    riseT = V.autoRise;
    hint();
    if (alive) ctx.ui.stamp();
  }

  const C = S.camera;
  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { phase, growP, growing, done }; },
    camera: {
      pose: { position: [...C.position], target: [...C.target] },
      orbit: { ...C.orbit },
    },
    update(dt, t) {
      const end = ctx.perf.time('m03');
      const hb = heartbeat((t / SD.pulsePeriod) % 1);
      const grownK = growP / G;
      if (phase === 'planted' && plantK < 1) {
        landT += dt;
        plantK = easeInOut(clamp01(landT / SD.settle));
        applySprout();
      }
      if (seedMat) {
        const [g0, g1] = SD.plantedGlow, air = SD.glowBase + SD.glowAmp * hb;
        seedMat.emissiveIntensity = phase === 'planted' ? air + (g0 + g1 * hb - air) * plantK : air;
      }
      rain.uniforms.uTime.value = t;
      ctx.renderer.getDrawingBufferSize(dbs);
      const sc = dbs.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
      tips.uniforms.uScale.value = water.uniforms.uScale.value = sc;

      // 유령 뿌리: 공중에서 박동과 함께 숨 쉬고, 떨어지는 동안 사라짐 (심은 뒤 = 0 — 진짜 뿌리가 자람)
      const ghostK = phase === 'hover' ? 1 : (phase === 'falling' ? 1 - easeInOut(fallT) : 0);
      FU.uGhost.value = GH.opacity * ghostK * (1 - GH.pulse + GH.pulse * hb);
      FU.uGhostT.value = t * GH.flow;
      if (phase === 'hover') {
        seed.position.set(hoverPos.x, hoverPos.y + Math.sin(t * 1.1) * SD.hoverBob, hoverPos.z);
        seed.rotation.y = t * 0.3;
        halo.position.copy(seed.position).y += SEED_H * SD.hoverScale * 0.5;
        halo.scale.setScalar(SD.halo.size * (1 + SD.halo.pulse * hb));
      } else if (phase === 'falling') {
        fallT = Math.min(1, fallT + dt / SD.fallDur);
        const e = easeInOut(fallT);
        seed.position.lerpVectors(fallFrom, fallTo, e);
        seed.position.y += Math.sin(fallT * Math.PI) * SD.arc;
        seed.scale.setScalar(SD.hoverScale + (SD.scale - SD.hoverScale) * e);
        seed.rotation.y = rotFrom * (1 - e) + Math.sin(fallT * Math.PI) * SD.fallSpin;
        halo.position.copy(seed.position).y += SEED_H * seed.scale.x * 0.5;
        halo.scale.setScalar(SD.halo.size + (SD.halo.planted - SD.halo.size) * e);
        if (fallT >= 1) landSeed();
      }

      if (phase === 'planted') {
        halo.position.set(px, SD.y + SEED_H * SD.scale * 0.5, zW + SD.zOut + 0.25 * plantK);
        halo.scale.setScalar(SD.halo.planted * (1 + SD.halo.pulse * hb * plantK) * (1 + 0.4 * grownK));
        halo.material.opacity = SD.halo.opacity + (SD.halo.plantedOpacity - SD.halo.opacity) * plantK;
        FU.uGlow.value = F.glow * (0.75 + 0.25 * hb) * (1 + 0.5 * grownK) * plantK;
        if (pulseT >= 0) {
          pulseT += dt;
          const k = clamp01(pulseT / F.pulseDur);
          FU.uPulse.value = easeOutCubic(k) * F.pulseR;
          FU.uPulseA.value = 1 - k;
          if (k >= 1) pulseT = -1;
        }
        if (fsT >= 0 && fsT < fsEnd) { fsT = Math.min(fsEnd, fsT + dt); writeFieldSprouts(); }
        if (growing && growP < G) {
          if (growDelay > 0) growDelay -= dt;
          else {
            growT += dt;
            growP = progressAt(growT);
            rootsDirty = true;
            applySprout();
            const g = Math.ceil(growP);
            if (g !== shownGen) { shownGen = g; hint(); }
            if (growP >= G) finish();
          }
        }
        if (rootsDirty) writeRoots();
        if (doneT >= 0 && doneT < R.doneDur) {   // 다 자란 순간: 뿌리 빛이 조금 더 따뜻해짐
          doneT += dt;
          rootMat.emissiveIntensity = R.emissiveIntensity + (R.doneEmissive - R.emissiveIntensity) * easeInOut(clamp01(doneT / R.doneDur));
          rootsDirty = true;                       // 끝 빛이 서서히 꺼지게 (writeRoots tipLive)
        }
        // 다 자라면 잠시 뒤 저절로 밭 위로 (이미 올라가 있으면 그대로) → 처음이면 밭 새싹 물결
        if (riseT >= 0 && !moving) {
          riseT -= dt;
          if (riseT < 0 && inSection) toAbove();
        }
        // 세대 3이 시작되면 단면 시점이 한 번 물러남 (뿌리가 화면 밖으로 넘치기 전에)
        if (!stepped && growP > V.stepAt && inSection && !moving) { stepped = true; toSection(V.stepDur); }
        tipClock -= dt;
        if (tipClock <= 0) { tipClock = 1 / 3; updateTipGrid(); }
        const gi = Math.min(G, Math.ceil(growP));
        stepWater(dt, t, W.counts[gi], growing ? W.pull[gi] : 0);
        if (growP > 0) stepWet(dt);
      }
      end();
    },
    onExit() {
      alive = false;            // 이탈: 시점 약속(then)·도장 무시 — 장면은 hide()에서 dispose
      ++viewTok;
      down = null;
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') { down = { x: ev.native.clientX, y: ev.native.clientY, t: performance.now() }; return; }
      if (ev.type !== 'up' || !down) return;
      const moved = Math.hypot(ev.native.clientX - down.x, ev.native.clientY - down.y);
      const quick = performance.now() - down.t < 600;
      down = null;
      if (moved > 6 || !quick || moving) return;   // 드래그(궤도 카메라)·시점 이동 중 제외
      if (phase === 'hover') {
        if (ev.point) plant(ev.point.x);
      } else if (phase === 'planted') {
        if (inSection) toAbove(); else toSection();
      }
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      st.dispose();
    },
  };
}
