// 10월 해탈 — 휴경 (배치 6 2단계 wt-b). SoT = design-works/m10.md §C안 무대 · §배치 6 구현
// 그 달 땅(10월: 다락 단 + 그루터기 + 단풍) 한가운데 멈춘 작업대, 그 뒤로 그려지지 않은 에셋 상자(단단한 나무 테두리 +
// 빈 캔버스 면)가 탑처럼 쌓여 감(관람 중 2.4 s마다 하나). 주인공 = 작업대와 상자 탑, 알고리즘 = Boids(#28) 하나:
// 화면을 길게 눌러 놓아주기 게이지(3 s)가 차면 → 위 상자부터 차례로 에이전트가 되어 분리·정렬·응집(격자 버킷 이웃)으로
// 무리 지어 밭 위를 한 바퀴 돌다 하늘로 흩어지며 작아짐(무너지지 않음) → 고요(Easing — 낙엽 바람이 잦아듦, 분위기)
// → 작업대 위 작은 빛 하나 → 도장. 피드백 1라운드(사용자 2026-12-10): 밭 이랑마다 작은 상자 더미 — 놓아줄 때 탑에서
// 바깥으로 물결처럼 떠올라 같은 무리에 합류. 피드백 2라운드(사용자 2026-12-10): 착지 = 9월 끝(메마른 균열 땅 — 땅색·하늘·안개는
// 공용 buildStage intro, 9월 바램은 tintFrom) → 피드백 3라운드(★): 9 s에 단계로 하나씩 — 균열이 끝에서부터 아묾 → 낙엽이 흩날려 내림 →
// 그루터기가 솟음 → 작업대가 땅에서 올라옴 → 이랑 상자 더미가 올라옴 → 탑이 하늘에서 아래부터 쌓임 → 그다음 놓아주기(그대로). 변화 중 누르기 = skip. 재사용 원천 = works/m10.js (Boids·격자 버킷·낙엽 셰이더) — 와이어 상자는 버림.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m10.js (ctx.config.stages[10])
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildStage } from './_stage.js';
import { createFieldMask } from './_land.js';
import { mulberry32 } from '../src/algo/noise.js';
import { buildCrack, patchFromTint, sub01 } from './m09/fx.js';

export const month = 10;
export const assets = ['models/m10_workbench.glb'];

const GAUGE_CELLS = 10;
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth01 = (k) => { const x = clamp01(k); return x * x * (3 - 2 * x); };
const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const BN = S.bench, T = S.tower, PL = S.piles, CR = S.crate, RL = S.release, B = S.boids, V = S.view, CA = S.calm, LT = S.light, LV = S.leaves;
  const BT = S.beat;
  const IN = S.intro, S9 = ctx.config.stages[9];
  const [bx, bz] = BN.at;
  const [tx, tz] = T.at;

  // ---------- 땅 = 공용 10월 땅 (다락 단·그루터기·단풍). 작업대·탑 자리만 그루터기 비움 ----------
  //   착지 = 9월 끝: 공용 intro가 9월 땅색에서 섞음 + tintFrom = 9월 무대 손질(밭 밝은 흙 · 끝 단계 바램)을 그 색에 다시 칠함
  const st = buildStage(ctx, {
    land: { clear: [{ x: bx, z: bz, r: BN.clearR }, { x: tx, z: tz, r: T.clearR }] },
    light: { ...S.sun },
    intro: { ...IN.stage, tintFrom: septemberEnd() },
  });
  const { scene, land, intro } = st;
  const H = land.heightAt;
  const rand = mulberry32(1010);

  /** 9월 끝 땅색 (stages/m09.js 땅 바램 셰이더를 CPU로): 밭 흙 = 9월 무대 soil 비율 · 휘도 + 먼지색 쪽으로 fade.amount (멀수록 0.35배) */
  function septemberEnd() {
    const FD = S9.fade, M9 = ctx.config.land.months[9];
    const fm = createFieldMask(ctx);
    const s9 = new THREE.Color(S9.land?.soil ?? M9.soil), c9 = new THREE.Color(M9.soil);
    const soilK = [s9.r / c9.r, s9.g / c9.g, s9.b / c9.b];
    const dust = new THREE.Color(FD.dust), tgt = new THREE.Color();
    return (x, z, c) => {
      const f = fm(x, z);
      c.r *= 1 + (soilK[0] - 1) * f; c.g *= 1 + (soilK[1] - 1) * f; c.b *= 1 + (soilK[2] - 1) * f;
      const r = Math.hypot(x, z);
      const far = Math.min(1, Math.max(0, (r - FD.far[0]) / (FD.far[1] - FD.far[0])));
      const amt = FD.amount * (1 - 0.65 * far * far * (3 - 2 * far));
      const l = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
      tgt.setRGB(l, l, l).lerp(dust, 0.6);
      c.lerp(tgt, amt);
    };
  }

  // ---------- 9월 끝 대역 (착지 변화 동안만) ----------
  //   한붓 균열 = 9월과 같은 TSP 경로 전체(stages/m09/fx.js, 9월 수치·9월 끝 폭) — 끝에서부터 밭 가운데로 아물어 닫힘
  //   (닫히는 끝 = 긴 가늘어짐 crackTip m → 지퍼처럼 좁아지며 닫힘, 폭 전체가 한 번에 줄지 않음)
  const crackW = { value: 1 };
  const { mesh: crack, openU: crackOpen, total: crackTotal } = buildCrack(THREE, { H, fieldR: land.fieldR, CK: { ...S9.crack, tipLen: IN.crackTip }, widthU: crackW, sun: st.lights.key.position, name: 'm10_crack9' });
  scene.add(crack);
  //   그루터기(땅 rows 층 stage_tufts_0)가 솟음 · 먼 나무 왕관 9월 황금 → 단풍
  const riseU = { value: 0 }, fromU = { value: 1 };
  const stubble = scene.getObjectByName('stage_tufts_0');
  if (stubble) {
    const mat = stubble.material;
    const prevKey = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uM10Rise = riseU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uM10Rise;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y *= max(uM10Rise, 0.0001);');
    };
    mat.customProgramCacheKey = () => `${prevKey()}|m10-rise`;
    mat.needsUpdate = true;
  }
  {
    const LM = ctx.config.land.months, FROM = LM[intro.from], NOW = LM[ctx.month];
    if (FROM?.trees && NOW.trees) {
      patchFromTint(THREE, scene.getObjectByName('stage_tree_crowns')?.material, { fromColors: FROM.trees.crowns, toColors: NOW.trees.crowns, uFrom: fromU, key: 'm10-from-crowns' });
    }
  }

  // ---------- 멈춘 작업대 ----------
  const bench = await ctx.loadGLB('models/m10_workbench.glb');
  bench.name = 'm10_workbench';
  bench.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  bench.scale.setScalar(BN.scale);
  const benchY = H(bx, bz);
  bench.position.set(bx, benchY, bz);
  scene.add(bench);
  bench.updateMatrixWorld(true);
  const lightAt = new THREE.Vector3();
  (bench.getObjectByName('m10_light') ?? bench).getWorldPosition(lightAt);
  const benchH = new THREE.Box3().setFromObject(bench).max.y - benchY;
  /** 착지 변화: 땅 아래에서 천천히 올라옴 (k 0 = 다 묻힘 → 1 = 제자리) — 땅이 가려 줌 */
  function setBench(k) {
    bench.position.y = benchY - (1 - smooth01(k)) * (benchH + 0.1);
    bench.visible = k > 0;
  }

  // ---------- 그려지지 않은 에셋 상자: 나무 테두리 + 빈 캔버스 면 (InstancedMesh 1개) ----------
  //   번호 0..P−1 = 이랑 상자 더미 (처음부터 놓임), P.. = 탑 (관람 중 하나씩 늘어남)
  const pileSpots = pileLayout();
  const P = pileSpots.reduce((n, pl) => n + pl.n, 0);
  const N = P + T.max;
  const crateMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0,
    emissive: new THREE.Color(CR.glow), emissiveIntensity: 0,
  });
  // 놓아주기 진행 (배치 7 b4): 금빛이 아래에서 위로 차오름 — 월드 높이 uFill 아래만 emissive, 차오르는 선은 조금 더 밝게.
  //   uFill = 게이지에 따라 탑 바닥 → 꼭대기 (놓아준 뒤 = 아주 높이 → 전체)
  const fillU = { value: 1e4 };
  const FL = CR.fill;
  // 배치 8 반짝임: 날아가는 동안(uGlint 0 → 1) 캔버스 면이 해(키 빛) 반사 방향에 맞으면 노을빛 HDR
  const GL = B.glint;
  const glintU = { value: 0 }, sunDirU = { value: new THREE.Vector3(0, 1, 0) };
  crateMat.onBeforeCompile = (sh) => {
    sh.uniforms.uFill = fillU;
    sh.uniforms.uGlint = glintU;
    sh.uniforms.uSunDir = sunDirU;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying float vM10Y;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vM10Y = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;
        #else
          vM10Y = (modelMatrix * vec4(transformed, 1.0)).y;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uFill;
        uniform float uGlint;
        uniform vec3 uSunDir;
        varying float vM10Y;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float m10b = uFill - vM10Y;                                   // 차오른 선 아래 깊이 (m)
        totalEmissiveRadiance *= smoothstep(0.0, ${(FL.band * 0.35).toFixed(4)}, m10b) * (1.0 + ${FL.rim.toFixed(4)} * (1.0 - smoothstep(0.0, ${FL.band.toFixed(4)}, m10b)));
        if (uGlint > 0.0) {                                           // 날며 반짝 (배치 8): 반 벡터 · 면 법선, 밝은 캔버스 면만 (정점색 밝기)
          vec3 m10L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
          vec3 m10H = normalize(m10L + normalize(vViewPosition));
          float m10s = pow(max(dot(normal, m10H), 0.0), ${GL.shine.toFixed(2)});
          float m10c = smoothstep(${GL.canvas[0].toFixed(3)}, ${GL.canvas[1].toFixed(3)}, dot(vColor.rgb, vec3(0.299, 0.587, 0.114)));
          totalEmissiveRadiance += vec3(${glintVec(THREE, GL.color)}) * (uGlint * ${GL.amt.toFixed(3)} * m10s * m10c);
        }`);
  };
  crateMat.customProgramCacheKey = () => 'm10-crates-fill-glint';
  const crates = new THREE.InstancedMesh(crateGeometry(THREE, CR), crateMat, N);
  crates.name = 'm10_crates';
  crates.castShadow = true;
  crates.receiveShadow = true;
  crates.frustumCulled = false;     // 날아오르며 넓게 퍼짐
  crates.raycast = () => {};
  crates.count = 0;
  scene.add(crates);
  sunDirU.value.copy(st.lights.key.position).normalize();          // 반짝임 = 노을(키 빛) 방향

  // 상자 상태 (탑에 얹힌 자리 → 놓아준 뒤 Boids 에이전트)
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
  const restY = new Float32Array(N), dropT = new Float32Array(N), delay = new Float32Array(N);
  const scl = new Float32Array(N * 3), sc = new Float32Array(N), quat = new Float32Array(N * 4);
  const acc = new Float32Array(N * 3);          // 배치 8: 부드럽게 한 가속 (나는 자세 기울기)
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3();
  const _m = new THREE.Matrix4(), _c = new THREE.Color(), _dir = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _up = new THREE.Vector3(), _px = new THREE.Vector3(), _bm = new THREE.Matrix4();
  let count = 0;

  const lastOX = new Float32Array(N), lastOZ = new Float32Array(N);   // 배치 10: 마지막 떨림 자리 (놓아줄 때 툭 제자리로 돌아가지 않게)
  function writeBox(i, ox = 0, oz = 0) {
    lastOX[i] = ox; lastOZ[i] = oz;
    const k = Math.max(sc[i], 1e-3);      // 0 배율은 법선이 NaN — 아주 작게
    _p.set(px[i] + ox, py[i], pz[i] + oz);
    _s.set(scl[i * 3] * k, scl[i * 3 + 1] * k, scl[i * 3 + 2] * k);
    crates.setMatrixAt(i, _m.compose(_p, _q.fromArray(quat, i * 4), _s));
  }

  // 탑: 기둥마다 높이, 무게로 나눈 높이가 가장 낮은 기둥에 얹힘 → 가운데가 솟은 탑
  const cols = T.columns.map(([dx, dz, w]) => {
    const x = tx + dx, z = tz + dz, base = H(x, z) - 0.02;
    return { x, z, w, base, h: base };
  });
  let topH = 1;
  const fillBase = Math.min(...cols.map((c) => c.base)) - 0.2;   // 차오르는 금빛 시작 높이 (이랑 더미 ≈ 땅)
  function addBox(animate) {
    if (count >= N) return;
    let col = cols[0];
    for (const c of cols) if ((c.h - c.base) / c.w < (col.h - col.base) / col.w) col = c;
    const s = T.size[0] + rand() * (T.size[1] - T.size[0]);
    const i = count++;
    scl[i * 3] = s * (0.9 + rand() * 0.2); scl[i * 3 + 1] = s * T.flat; scl[i * 3 + 2] = s * (0.9 + rand() * 0.2);
    px[i] = col.x + (rand() * 2 - 1) * T.jitter;
    pz[i] = col.z + (rand() * 2 - 1) * T.jitter;
    restY[i] = col.h + scl[i * 3 + 1] / 2;
    col.h += scl[i * 3 + 1];
    topH = Math.max(topH, col.h);
    _q.setFromAxisAngle(UP, (rand() * 2 - 1) * T.yaw).toArray(quat, i * 4);
    dropT[i] = animate ? 0 : T.dropDur;
    py[i] = restY[i] + (animate ? T.dropH : 0);
    sc[i] = animate ? 0 : 1;
    crates.setColorAt(i, _c.setScalar(1 + (rand() * 2 - 1) * CR.tint));
    writeBox(i);
    crates.count = count;
    crates.instanceMatrix.needsUpdate = true;
    crates.instanceColor.needsUpdate = true;
  }
  // 이랑 상자 더미: 이랑 꼭대기에 1~3개 (아래가 크고 위로 갈수록 작게, 어긋나게)
  const pileOf = new Int32Array(N).fill(-1);
  for (const [pi, pl] of pileSpots.entries()) {
    let y = H(pl.x, pl.z) - 0.02;
    let s = pl.s;
    for (let k = 0; k < pl.n; k++) {
      const i = count++;
      pileOf[i] = pi;
      scl[i * 3] = s * (0.9 + rand() * 0.2); scl[i * 3 + 1] = s * T.flat; scl[i * 3 + 2] = s * (0.9 + rand() * 0.2);
      px[i] = pl.x + (rand() * 2 - 1) * s * 0.18;
      pz[i] = pl.z + (rand() * 2 - 1) * s * 0.18;
      restY[i] = py[i] = y + scl[i * 3 + 1] / 2;
      y += scl[i * 3 + 1];
      _q.setFromAxisAngle(UP, rand() * Math.PI * 2).toArray(quat, i * 4);
      dropT[i] = T.dropDur;
      sc[i] = 1;
      crates.setColorAt(i, _c.setScalar(1 + (rand() * 2 - 1) * CR.tint));
      writeBox(i);
      s *= 0.72 + rand() * 0.16;
    }
  }
  crates.count = count;
  crates.instanceMatrix.needsUpdate = true;
  if (crates.instanceColor) crates.instanceColor.needsUpdate = true;

  /** 이랑 꼭대기 자리 (furrow angle 0 → x = spacing 배수) — 밭 안 · 작업대·탑·카메라 앞·시선 길 비킴 · 서로 minDist */
  function pileLayout() {
    const r = mulberry32(PL.seed);
    const F = land.state.furrow, R = land.fieldR * 1.1;
    const [camX, , camZ] = S.camera.position;
    const [lx0, lx1, lz] = PL.lane;
    const out = [];
    for (let tries = 0; out.length < PL.count && tries < PL.count * 60; tries++) {
      const rr = R * Math.sqrt(r()), a = r() * Math.PI * 2;
      const x = Math.round((Math.cos(a) * rr) / F.spacing) * F.spacing, z = Math.sin(a) * rr;
      if (land.fieldMask(x, z) < 0.6) continue;
      if (Math.hypot(x - bx, z - bz) < BN.clearR + 0.6 || Math.hypot(x - tx, z - tz) < T.clearR + 0.8) continue;
      if (Math.hypot(x - camX, z - camZ) < PL.avoidCam) continue;
      if (x > lx0 && x < lx1 && z > lz) continue;
      if (out.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < PL.minDist * PL.minDist)) continue;
      out.push({ x, z, n: PL.boxes[0] + Math.floor(r() * (PL.boxes[1] - PL.boxes[0] + 1)), s: PL.size[0] + r() * (PL.size[1] - PL.size[0]) });
    }
    return out;
  }

  for (let i = 0; i < T.start; i++) addBox(false);

  // ---------- 작업대 위 작은 빛 (놓아준 뒤): 발광 구 + 가산 스프라이트 + 점광 (처음부터 있음, 세기 0 → 셰이더 재컴파일 없음) ----------
  const light = new THREE.Group();
  light.name = 'm10_light';
  light.position.copy(lightAt);
  const coreMat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color(LT.color), emissiveIntensity: 0 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(LT.core, 16, 10), coreMat);
  core.raycast = () => {};
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(THREE), color: LT.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(LT.glow);
  halo.raycast = () => {};
  const point = new THREE.PointLight(LT.color, 0, LT.pointDist, 2);
  light.add(core, halo, point);
  core.visible = halo.visible = false;      // 묶음은 늘 보임 — 점광이 처음부터 장면 조명 수에 들어가게
  scene.add(light);
  function setLight(k) {
    coreMat.emissiveIntensity = LT.emissive * k;
    halo.material.opacity = LT.glowOpacity * k;
    point.intensity = LT.point * k;
  }

  // ---------- 낙엽 (분위기): 셰이더가 시간 하나로 떨어뜨림 (CPU 0). 시간 속도 = 바람 → 놓아준 뒤 Easing으로 잦아듦 ----------
  const leaves = buildLeaves();
  scene.add(leaves.mesh);
  function buildLeaves() {
    const r = mulberry32(LV.seed);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0.35, 0, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, -0.35, 0, 0], 3));
    const seed = new Float32Array(LV.count * 4), ground = new Float32Array(LV.count);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });   // 역광에서도 잎 색이 보이게 (조명 없음)
    const time = { value: 0 }, grow = { value: 0 };
    const f = (v) => Number(v).toFixed(3);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uLeafT = time;
      sh.uniforms.uLeafK = grow;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uLeafT;
          uniform float uLeafK;     // 착지 변화: 0 → 1 하늘에서 흩날려 내려옴 (잎마다 차례)
          attribute vec4 aLeaf;     // x, z, 위상, 속도
          attribute float aGround;  // 땅 높이
          mat3 rotXYZ(vec3 a) {
            vec3 s = sin(a), c = cos(a);
            return mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y)
                 * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x)
                 * mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
          }`)
        .replace('#include <begin_vertex>', `
          float tt = uLeafT * aLeaf.w + aLeaf.z * 6.2832;
          float fy = ${f(LV.top)} - mod(uLeafT * ${f(LV.fall)} * aLeaf.w + aLeaf.z * ${f(LV.top)}, ${f(LV.top)});
          float sw = sin(tt * 1.3);
          float arr = smoothstep(0.0, 1.0, clamp((uLeafK - aLeaf.z * ${f(LV.arriveStagger)}) / ${f(1 - LV.arriveStagger)}, 0.0, 1.0));
          vec3 c0 = vec3(aLeaf.x + sw * ${f(LV.drift)} * (1.0 + 2.0 * (1.0 - arr)), aGround + fy + 0.03 + (1.0 - arr) * ${f(LV.arriveLift)}, aLeaf.y + cos(tt * 0.9) * ${f(LV.drift * 0.5)});
          vec3 transformed = c0 + rotXYZ(vec3(sw * 1.2, tt, cos(tt * 1.7) * 0.8)) * (position * ${f(LV.size)});`);
    };
    mat.customProgramCacheKey = () => 'm10-leaves';
    const mesh = new THREE.InstancedMesh(geo, mat, LV.count);
    mesh.name = 'm10_leaves';
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    const cx = (bx + tx) / 2, cz = (bz + tz) / 2;
    for (let i = 0; i < LV.count; i++) {
      const [camX, , camZ] = S.camera.position;
      let x = cx, z = cz;
      for (let k = 0; k < 30; k++) {
        const d = Math.sqrt(r()) * LV.r, a = r() * Math.PI * 2;
        x = cx + Math.cos(a) * d; z = cz + Math.sin(a) * d;
        if (Math.hypot(x - camX, z - camZ) > LV.avoidCam) break;
      }
      seed.set([x, z, r(), 0.7 + r() * 0.6], i * 4);
      ground[i] = H(x, z);
      mesh.setColorAt(i, _c.set(LV.colors[i % LV.colors.length]).offsetHSL(0, 0, (r() - 0.5) * 0.08));
    }
    geo.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(seed, 4));
    geo.setAttribute('aGround', new THREE.InstancedBufferAttribute(ground, 1));
    return { mesh, time, grow };
  }

  // ---------- Boids (#28): 격자 버킷 이웃 탐색 (works/m10.js) ----------
  const bucket = new Map();
  const nextIdx = new Int32Array(N);
  const cellKey = (gx, gy, gz) => ((gx + 512) * 1024 + (gy + 512)) * 1024 + (gz + 512);
  function buildBuckets() {
    bucket.clear();
    for (let i = 0; i < count; i++) {
      if (relT < delay[i] || sc[i] <= 0) continue;
      const k = cellKey(Math.floor(px[i] / B.viewR), Math.floor(py[i] / B.viewR), Math.floor(pz[i] / B.viewR));
      nextIdx[i] = bucket.has(k) ? bucket.get(k) : -1;   // 버킷 = 연결 리스트
      bucket.set(k, i);
    }
  }
  const lapC = B.lap.center;
  const target = new THREE.Vector3();
  /** 한 바퀴 도는 목표점: 진행 k(0..1)에 ease-in-out — 천천히 출발해 돌고 천천히 위로 */
  function lapTarget(k) {
    const u = easeInOutCubic(clamp01(k));
    const a = B.lap.start + u * Math.PI * 2;
    return target.set(lapC[0] + Math.sin(a) * B.lap.rx, lapC[1] + u * B.lap.rise, lapC[2] + Math.cos(a) * B.lap.rz);
  }
  const steer = [0, 0, 0];
  function limit(x, y, z, max) {
    const l = Math.hypot(x, y, z);
    const k = l > max ? max / l : 1;
    steer[0] = x * k; steer[1] = y * k; steer[2] = z * k;
  }
  /** 상자 i의 나는 자세 → out (Quaternion). _dir = 속도 방향(길이 1). 앞(+Z) = 속도, 옆축 = 위 × 앞 (위 = 중력 반대 + 옆 가속 × bank, 최대 maxBank) */
  function orientBox(i, out) {
    const a = dot3(acc, i, _dir);
    _up.set(acc[i * 3] - _dir.x * a, acc[i * 3 + 1] - _dir.y * a, acc[i * 3 + 2] - _dir.z * a).multiplyScalar(B.bank);   // 앞에 수직인 가속 × bank
    const lat = _up.length(), cap = Math.tan(B.maxBank);
    if (lat > cap) _up.multiplyScalar(cap / lat);
    _up.y += 1;
    _bx.crossVectors(_up, _dir);
    const w = _bx.length();
    _px.set(1, 0, 0).applyQuaternion(_q.fromArray(quat, i * 4));            // 지금 자세의 옆축 — 거의 수직으로 솟을 때 이어 씀
    _px.addScaledVector(_dir, -_px.dot(_dir));
    if (w > 1e-4) _bx.multiplyScalar(1 / w);
    const k = smooth01((w - 0.08) / 0.25);
    _bx.multiplyScalar(k).addScaledVector(_px.normalize(), 1 - k);
    _bx.addScaledVector(_dir, -_bx.dot(_dir)).normalize();
    _by.crossVectors(_dir, _bx);
    return out.setFromRotationMatrix(_bm.makeBasis(_bx, _by, _dir));
  }
  const dot3 = (arr, i, v) => arr[i * 3] * v.x + arr[i * 3 + 1] * v.y + arr[i * 3 + 2] * v.z;

  function stepBoids(dt) {
    buildBuckets();
    const scat = smooth01((relT - B.lap.dur) / B.scatter.ease);   // 흩어짐 0 → 1
    const wSep = B.sep * (1 + scat * (B.scatter.sepMul - 1));
    const wAli = B.ali * (1 - scat * 0.7);
    const wCoh = B.coh * (1 - scat);
    const wSeek = B.seek * (1 - scat);
    const wUp = B.up + scat * B.scatter.up;
    const tg = lapTarget(relT / B.lap.dur);
    const vr2 = B.viewR * B.viewR, sr2 = B.sepR * B.sepR;
    const maxV = B.maxSpeed * (1 + scat * 0.4);
    let alive = false;
    for (let i = 0; i < count; i++) {
      if (relT < delay[i]) { alive = true; continue; }
      if (sc[i] <= 0) continue;
      alive = true;
      let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, nA = 0, nS = 0;
      const gx = Math.floor(px[i] / B.viewR), gy = Math.floor(py[i] / B.viewR), gz = Math.floor(pz[i] / B.viewR);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
        let j = bucket.get(cellKey(gx + ox, gy + oy, gz + oz));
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
        limit((x / l) * maxV - vx[i], (y / l) * maxV - vy[i], (z / l) * maxV - vz[i], B.maxForce);
        fx += steer[0] * w; fy += steer[1] * w; fz += steer[2] * w;
      };
      if (nS) reynolds(sx, sy, sz, wSep);                                          // 분리
      if (nA) reynolds(ax, ay, az, wAli);                                          // 정렬
      if (nA) reynolds(cx / nA - px[i], cy / nA - py[i], cz / nA - pz[i], wCoh);   // 응집
      reynolds(tg.x - px[i], tg.y - py[i], tg.z - pz[i], wSeek);                    // 밭 위 한 바퀴
      fy += B.maxForce * wUp;                                                      // 위쪽 힘
      if (py[i] < B.floor) fy += (B.floor - py[i]) * B.maxForce;                   // 땅·작업대에 닿지 않게
      const ox = vx[i], oy = vy[i], oz = vz[i];
      vx[i] += fx * dt; vy[i] += fy * dt; vz[i] += fz * dt;
      limit(vx[i], vy[i], vz[i], maxV);
      vx[i] = steer[0]; vy[i] = steer[1]; vz[i] = steer[2];
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      // 나는 자세 (배치 8): 앞 = 속도, 위 = 중력 반대 + 옆 가속 × bank → 도는 쪽으로 기울고, 오르내림에 고개를 듦 (부드럽게)
      const ka = Math.min(1, dt * B.accSmooth), ia = dt > 1e-5 ? 1 / dt : 0;
      acc[i * 3] += ((vx[i] - ox) * ia - acc[i * 3]) * ka;
      acc[i * 3 + 1] += ((vy[i] - oy) * ia - acc[i * 3 + 1]) * ka;
      acc[i * 3 + 2] += ((vz[i] - oz) * ia - acc[i * 3 + 2]) * ka;
      _dir.set(vx[i], vy[i], vz[i]).normalize();
      orientBox(i, _q2);
      _q.fromArray(quat, i * 4).slerp(_q2, Math.min(1, dt * B.turn)).toArray(quat, i * 4);
      // 흩어지는 동안 작아지며 사라짐 (먼저 떠난 상자가 먼저)
      // 배치 10: 천장(B.ceiling)에 닿으면 툭 사라지지 않고 아래 B.ceilFade m 동안 작아짐
      sc[i] = Math.min(smooth01((B.ceiling - py[i]) / B.ceilFade), 1 - smooth01((relT - B.lap.dur - Math.min(1.2, delay[i] / RL.stagger) * B.scatter.spread) / B.scatter.fade));
      writeBox(i);
    }
    crates.instanceMatrix.needsUpdate = true;
    return alive;
  }

  // ---------- 착지 변화 (k 0 = 9월 끝 → 1 = 이 달 — 피드백 3라운드: 단계로 하나씩, 조용하고 부드럽게) ----------
  //   균열이 끝에서부터 아묾 → 낙엽이 하늘에서 흩날려 내림 → 그루터기가 솟음 → 작업대가 땅에서 올라옴 → 이랑 상자 더미가 이랑에서 올라옴
  //   (탑 쪽부터 바깥으로, 더미째) → 탑 상자가 하늘에서 아래부터 내려앉음
  const introAt = new Float32Array(count);
  {
    let far = 1;
    for (let i = 0; i < P; i++) far = Math.max(far, Math.hypot(px[i] - tx, pz[i] - tz));
    const pr = mulberry32(PL.seed + 3), pileJit = pileSpots.map(() => pr());
    for (let i = 0; i < count; i++) {
      if (i < P) {
        const pl = pileSpots[pileOf[i]];
        introAt[i] = IN.piles[0] + (IN.piles[1] - IN.piles[0] - IN.pileW) * Math.min(1, Math.hypot(pl.x - tx, pl.z - tz) / far * 0.8 + pileJit[pileOf[i]] * 0.2);
      } else {
        introAt[i] = IN.tower[0] + (IN.tower[1] - IN.tower[0] - IN.boxW) * (i - P) / Math.max(1, count - P - 1);
      }
    }
  }
  function applyIntro(k) {
    const c = sub01(k, IN.crack);
    crackOpen.value = crackTotal * Math.pow(1 - c, IN.crackCurve);
    crack.visible = c < 1;
    riseU.value = smooth01(sub01(k, IN.stubble));
    fromU.value = 1 - k;
    setBench(sub01(k, IN.bench));
    leaves.grow.value = sub01(k, IN.leaves);
    for (let i = 0; i < count; i++) {
      if (i < P) {                                      // 이랑에서 올라옴 (크기 그대로 — 땅이 가려 줌)
        const p = smooth01(sub01(k, [introAt[i], introAt[i] + IN.pileW]));
        py[i] = restY[i] - (1 - p) * IN.pileRise;
        sc[i] = p > 0 ? 1 : 0;
      } else {                                          // 하늘에서 떨어지듯 내려앉음 (배치 2라운드 그대로 — 사용자 "좋음")
        const p = sub01(k, [introAt[i], introAt[i] + IN.boxW]);
        py[i] = restY[i] + T.dropH * (1 - p * p);
        sc[i] = smooth01(p / 0.3);
      }
      writeBox(i);
    }
    crates.instanceMatrix.needsUpdate = true;
  }
  applyIntro(0);
  let introShown = false;

  // ---------- 상태 ----------
  let phase = 'tower';          // tower → flock → quiet
  let addT = 0, gauge = 0, shownCells = -1, holding = false, trembled = false;
  let beatPh = 0;               // 배치 8: 게이지 박동 위상 (금빛·떨림이 같이 씀)
  let relT = 0, quietT = 0, wind = 1, lightOn = false, stamped = false;
  let viewTok = 0, alive = true, viewChain = Promise.resolve();

  /** ctx.view를 차례로 (이동이 겹치면 순간이동) — 이탈하면 남은 이동은 버림 */
  function go(opts) {
    const tok = viewTok;
    viewChain = viewChain.then(() => (tok === viewTok && alive ? ctx.view(opts) : null));
    return viewChain.then(() => tok === viewTok && alive);
  }

  function showGauge() {
    const n = Math.min(GAUGE_CELLS, Math.floor(gauge * GAUGE_CELLS));   // 내림 — 10칸 = 정말 참(놓아주기 시작과 같은 기준). 반올림이면 95 %에서 떼도 가득으로 보임
    if (n === shownCells) return;
    shownCells = n;
    if (n === 0 && !holding) { ctx.ui.setHint(ctx.info.hint); return; }   // 다 빠지면 처음 안내로
    ctx.ui.setHint(`놓아주기 ${'■'.repeat(n)}${'□'.repeat(GAUGE_CELLS - n)}`);
  }

  function startRelease() {
    phase = 'flock';
    relT = 0;
    holding = false;
    crateMat.emissiveIntensity = CR.glowMax;
    fillU.value = 1e4;           // 놓아준 뒤 = 전체가 금빛 (그다음 흐려짐은 그대로)
    for (let i = 0; i < count; i++) {
      px[i] += lastOX[i]; pz[i] += lastOZ[i];   // 배치 10: 떨리던 자리에서 그대로 날아오름 (제자리로 툭 돌아가지 않게)
      sc[i] = 1;
      // 탑: 위에서부터 차례로 떠남 · 이랑 더미: 탑에서 바깥으로 물결처럼. 처음 속도 = 위로 + 탑에서 바깥으로 조금
      delay[i] = i < P
        ? RL.pileAt + Math.hypot(px[i] - tx, pz[i] - tz) / RL.ripple + rand() * 0.4
        : (1 - (restY[i] - cols[0].base) / Math.max(topH - cols[0].base, 1)) * RL.stagger + rand() * 0.3;
      const a = Math.atan2(pz[i] - tz, px[i] - tx) + (rand() - 0.5) * 0.8;
      vx[i] = Math.cos(a) * RL.launchOut;
      vz[i] = Math.sin(a) * RL.launchOut;
      vy[i] = RL.launchUp * (0.7 + rand() * 0.6);
      writeBox(i);
    }
    crates.instanceMatrix.needsUpdate = true;
    ctx.orbit(false);            // 하늘을 올려다보는 시점은 궤도 극각 제한 밖 — 빛에 다가간 뒤 켬
    go({ target: [...V.sky.target], distance: V.sky.distance, height: V.sky.height, dur: V.sky.dur });
  }

  function enterQuiet() {
    phase = 'quiet';
    quietT = 0;
    crates.visible = false;
    core.visible = halo.visible = true;
    go({ target: [lightAt.x, lightAt.y, lightAt.z], distance: V.light.distance, height: V.light.height, dur: V.light.dur })
      .then((ok) => { if (ok) ctx.orbit(true); });
  }

  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { phase, gauge, holding }; },
    camera: {
      pose: { position: [...S.camera.position], target: [...S.camera.target] },
      orbit: { ...S.camera.orbit },
    },
    intro,
    onEnter() { intro.start(); },
    update(dt, t) {
      const end = ctx.perf.time('m10');
      leaves.time.value += dt * wind;
      if (!introShown) {              // 착지 변화 — 그동안 탑은 안 늘고 게이지도 안 받음
        intro.update(dt);
        applyIntro(intro.k);
        introShown = intro.done;
      } else if (phase === 'tower') {
        let dirty = false;
        addT += dt;
        if (addT >= T.addEvery && count < N) { addT = 0; addBox(true); }
        for (let i = 0; i < count; i++) {
          if (dropT[i] >= T.dropDur) continue;
          dropT[i] = Math.min(T.dropDur, dropT[i] + dt);
          const k = dropT[i] / T.dropDur;
          py[i] = restY[i] + T.dropH * (1 - k * k);       // 떨어지듯 (가속)
          sc[i] = smooth01(k / 0.3);
          writeBox(i);
          dirty = true;
        }
        // 놓아주기 게이지: 누르는 동안 참, 떼면 2배로 빠짐. 찰수록 탑이 떨리고(위일수록 크게) 상자가 금빛으로
        gauge = holding ? gauge + dt / RL.hold : Math.max(0, gauge - (dt / RL.hold) * RL.drain);
        if (holding || gauge > 0 || shownCells > 0) showGauge();
        // 차오르는 금빛 (배치 7 b4): 바닥(이랑 더미 높이) → 탑 꼭대기. 세기는 처음부터 floor배라 차오르는 선이 보임
        const g1 = Math.min(1, gauge);
        // 박동 (배치 8 — 금빛과 떨림이 같은 리듬): 누르면 바로 첫 박동, 게이지가 찰수록 빨라짐. 다 빠지면 위상 처음으로
        beatPh = gauge > 0 ? beatPh + dt * (BT.hz[0] + (BT.hz[1] - BT.hz[0]) * g1) : 0;
        const pulse = gauge > 0 ? Math.exp(-(beatPh % 1) * BT.decay) : 0;
        const side = Math.floor(beatPh) % 2 ? -1 : 1;   // 박동마다 덜컥이는 쪽이 바뀜
        crateMat.emissiveIntensity = g1 > 0 ? CR.glowMax * (FL.floor + (1 - FL.floor) * g1) * (1 + BT.glow * pulse) : 0;
        fillU.value = fillBase - FL.band + g1 * (topH + FL.band - (fillBase - FL.band));
        if (gauge > 0 || trembled) {
          const amp = T.tremble * gauge * gauge;
          const jolt = amp * (BT.base + (1 - BT.base) * pulse) * side, buzz = amp * BT.buzz * pulse;
          for (let i = 0; i < count; i++) {
            if (dropT[i] < T.dropDur) continue;
            const h = i < P ? 0.3 : (restY[i] - cols[0].base) / Math.max(topH - cols[0].base, 1);   // 이랑 더미는 조금만
            // 떨림 = 박동마다 상자마다 정해진 방향으로 한 번 덜컥 + 박동 순간 잔떨림 (배치 7 b4 사인 위상 그대로 — rand()를 안 씀)
            const ux = Math.sin(i * 1.73), uz = Math.sin(i * 2.39 + 1.1);
            writeBox(i, (ux * jolt + Math.sin(t * T.trembleHz * 6.2832 + i * 1.73) * buzz) * h, (uz * jolt + Math.sin(t * T.trembleHz * 7.1 + i * 2.39 + 1.1) * buzz) * h);
          }
          trembled = gauge > 0;
          dirty = true;
        }
        if (dirty) crates.instanceMatrix.needsUpdate = true;
        if (gauge >= 1 - 1e-6) { gauge = 1; showGauge(); startRelease(); }   // 같은 프레임에 10칸 + 시작
      } else if (phase === 'flock') {
        relT += dt;
        crateMat.emissiveIntensity = CR.glowMax * (1 - smooth01(relT / 2));   // 금빛 → 본래 나무색
        glintU.value = smooth01(relT / B.glint.rampIn);                        // 날며 노을빛 반짝 (배치 8)
        if (!stepBoids(Math.min(dt, 0.05))) enterQuiet();
      } else {
        // 고요 (Easing): 낙엽 바람이 smoothstep으로 floor까지 → 빛이 켜짐 → 도장
        quietT += dt;
        wind = 1 + (CA.floor - 1) * smooth01(quietT / CA.dur);
        const lk = smooth01((quietT - CA.lightAt) / CA.lightIn);
        if (!lightOn) {
          setLight(lk);
          if (lk >= 1) {
            lightOn = true;
            ctx.ui.setHint('놓아주었습니다.');
            // 도장 = 'yof:stamp' → 공용 stampBeat. 이미 도장 있는 재방문이면 이벤트가 안 나가니 장면 보상만 직접
            if (alive && !stamped) { stamped = true; if (!ctx.ui.stamp()) st.post?.beat(); }
          }
        } else {
          halo.material.opacity = LT.glowOpacity * (0.85 + 0.15 * Math.sin(t * 1.4));   // 아주 약한 숨
        }
      }
      end();
    },
    onExit() {
      alive = false;            // 이탈: 시점 약속·도장 무시 — 장면은 hide()에서 dispose (다시 오면 처음부터)
      ++viewTok;
      holding = false;
    },
    onPointer(ev) {
      if (phase !== 'tower') return;
      // 배치 12 (사용자 2026-12-12 피드백 "화면 회전이 상호작용 중에 가능하게"): 누르는 동안에도 궤도 카메라는 켜 둠 — 끌면 화면이 돌고
      //   게이지는 그대로 참 (누르기는 화면 어디서나 · 탑 위 자리를 안 읽음). 떼기 = 어디서 떼든 (창 밖·버튼 0인 move도 — 6월과 같은 식)
      if ((ev.type === 'up' && ev.button === 0) || (ev.type === 'move' && holding && ev.native && ev.native.buttons === 0)) {
        holding = false;
        return;
      }
      if (ev.type !== 'down' || ev.button !== 0) return;   // move(끌기)는 누르기를 끊지 않음
      if (!intro.done) { intro.skip(); return; }           // 착지 변화 중 누르기 = 남은 변화 빨리 감기 (skip, 배치 10 — 놓아주기 게이지로 안 셈)
      holding = true;
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      bucket.clear();
      st.dispose();
    },
  };
}

/**
 * 그려지지 않은 에셋 상자 (한 변 1, 가운데 원점): 나무 각재 테두리 12개 + 안쪽 빈 캔버스 상자 1개 → 정점색 한 지오메트리
 * (테두리가 캔버스 면보다 frame×0.45만큼 나옴). 배치 7 b4: 캔버스 면 = 3×3 칸(안쪽 정점을 가장자리 쪽 edgeW로 당김) →
 * 면 가장자리(각재 옆)만 edge배로 어둡게 · 면마다 faceTint 흔들림 · 각재마다 faceTint 흔들림 + 아래 각재일수록 woodAO배.
 * 12 각재 144 + 캔버스 108 = 252 삼각형
 */
function crateGeometry(THREE, CR) {
  const t = CR.frame, h = 0.5 - t / 2, inner = 1 - 2 * t;
  const wood = new THREE.Color(CR.wood), canvas = new THREE.Color(CR.canvas);
  const edge = CR.edge ?? 1, edgeW = CR.edgeW ?? 1 / 3, faceTint = CR.faceTint ?? 0, woodAO = CR.woodAO ?? 1;
  // 면마다 밝기 = 고정 해시 (레이아웃 난수를 안 씀 — 같은 상자 모양이 늘 같음)
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const parts = [];
  const tmp = new THREE.Color();
  let bar = 0;
  const add = (sx, sy, sz, x, y, z, col) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    const ao = 1 - (1 - woodAO) * (y < -1e-4 ? 1 : y > 1e-4 ? 0 : 0.5);   // 아래 각재 = woodAO배, 세로 각재 = 반쯤, 위 = 1
    tmp.copy(col).multiplyScalar((1 + faceTint * hash(++bar)) * ao);
    for (let i = 0; i < n; i++) tmp.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  };
  for (const a of [-h, h]) {
    for (const b of [-h, h]) {
      add(1, t, t, 0, a, b, wood);          // x 방향 각재
      add(t, inner, t, a, 0, b, wood);      // 세로 각재
      add(t, t, inner, a, b, 0, wood);      // z 방향 각재
    }
  }
  // 빈 캔버스 면: 3×3 칸 → 안쪽 줄을 ±(half − edgeW·s)로 옮겨 가장자리 띠만 어둡게 (가운데 넓은 면은 밝은 캔버스 그대로)
  const s = 1 - t * 0.9, half = s / 2;
  const cg = new THREE.BoxGeometry(s, s, s, 3, 3, 3);
  const pos = cg.attributes.position, nor = cg.attributes.normal, n = pos.count;
  const cc = new Float32Array(n * 3);
  const inPos = half - edgeW * s, eps = 1e-4;
  for (let i = 0; i < n; i++) {
    const v = [pos.getX(i), pos.getY(i), pos.getZ(i)], nv = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    const ax = Math.abs(nv[0]) > 0.5 ? 0 : Math.abs(nv[1]) > 0.5 ? 1 : 2;
    let border = false;
    for (let d = 0; d < 3; d++) {
      if (d === ax) continue;
      if (Math.abs(Math.abs(v[d]) - half) < eps) border = true;
      else v[d] = Math.sign(v[d]) * inPos;                      // ±s/6 → 가장자리 쪽
    }
    pos.setXYZ(i, v[0], v[1], v[2]);
    const face = ax * 2 + (nv[ax] > 0 ? 1 : 0);
    tmp.copy(canvas).multiplyScalar((1 + faceTint * hash(100 + face)) * (border ? edge : 1));
    tmp.toArray(cc, i * 3);
  }
  cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  parts.push(cg);
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return geo;
}

/** 색 → GLSL vec3 인자 문자열 (선형) */
function glintVec(THREE, hex) {
  const c = new THREE.Color(hex);
  return `${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)}`;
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
