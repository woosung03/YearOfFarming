// 9월 고뇌 — 혼자 짓는 넓은 농사 (배치 6 2단계 wt-b · 피드백 1라운드). SoT = design-works/m09.md §C안 무대 · §배치 6 구현 · §피드백 1라운드
// 그 달 땅(9월: 출렁이는 대지 waves + 마른 황금 풀) 한가운데 새싹 이랑 밭. 알고리즘 = TSP Art(#31) 하나:
// 땅 전체 원판에 흩은 점(Poisson)을 밭 가운데(0번)에서 시작해 한 번씩만 지나는 한붓 경로(가까운 점 잇기 + 2-opt)로 미리 계산
// → 그 경로가 땅의 균열. 클릭마다 황폐 한 단계 — 균열이 경로를 따라 길어지고 넓어짐 · 이랑 새싹이 마름 → 쓰러짐 → 사라짐 ·
// 땅 색이 바램(물을 안 줘서) · 카메라가 한 단계 물러남 → 10단계 = 황폐한 땅 전체에 한붓 균열 → 도장.
// 바람결 선(Flow Field) = 분위기(카드에 안 씀). 허수아비는 피드백 1라운드(사용자 2026-12-10)에서 삭제.
// 재사용 원천 = works/m09.js (Flow Field 유선 셰이더·tspPath·띠 셰이더) · 새싹 = 3월 새싹 모델(m03_sprout, _tree.js loadSeed).
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m09.js (ctx.config.stages[9])
import { buildStage } from './_stage.js';
import { loadSeed } from './_tree.js';
import { mulberry32 } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';

export const month = 9;
export const assets = ['models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth01 = (k) => { const x = clamp01(k); return x * x * (3 - 2 * x); };
const fx = (v) => Number(v).toFixed(5);
const glslColor = (THREE, hex) => { const c = new THREE.Color(hex); return `vec3(${fx(c.r)}, ${fx(c.g)}, ${fx(c.b)})`; };

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const DR = S.dry, FD = S.fade, SP = S.sprouts, CK = S.crack, RT = S.retreat, FL = S.flow;

  // ---------- 땅 = 공용 9월 땅 (waves) 하나 ----------
  const st = buildStage(ctx, { land: { ...S.land }, light: { ...S.sun } });
  const { scene, land } = st;
  const H = land.heightAt;

  // ---------- 메마름 (0..1) — 땅·풀·새싹·균열이 같은 값 하나를 봄 ----------
  const dryU = { value: 0 };

  // 땅 색 바램: 공용 땅 재질에 셰이더 고리만 담 (공용 _land.js 수정 없음). 회색빛 먼지색 쪽으로, 멀수록 조금 덜
  patchFade(land.mesh.material, 'm09-fade-land', FD.amount, 0);
  const grass = scene.getObjectByName('stage_tufts_0');           // 둘레 마른 황금 풀 (ring 층) — 바래고 주저앉음
  if (grass) patchFade(grass.material, 'm09-fade-grass', FD.grassAmount, FD.grassFlat);

  function patchFade(mat, key, amount, flat) {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      sh.uniforms.uM09Dry = dryU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uM09Dry;
          varying vec2 vM09XZ;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.y *= 1.0 - ${fx(flat)} * uM09Dry;
          #ifdef USE_INSTANCING
            vM09XZ = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;
          #else
            vM09XZ = (modelMatrix * vec4(transformed, 1.0)).xz;
          #endif`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uM09Dry;
          varying vec2 vM09XZ;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float m09f = uM09Dry * ${fx(amount)} * mix(1.0, 0.35, smoothstep(${fx(FD.far[0])}, ${fx(FD.far[1])}, length(vM09XZ)));
          float m09l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(m09l), ${glslColor(THREE, FD.dust)}, 0.6), m09f);`);
    };
    mat.customProgramCacheKey = () => key;
    mat.needsUpdate = true;
  }

  // ---------- 밭 새싹 (3월 새싹 모델 stage2를 굳혀 InstancedMesh 1개) — 마름 → 쓰러짐 → 사라짐은 셰이더가 dryU 하나로 ----------
  const seed = await loadSeed(ctx);
  const sproutSrc = seed.getObjectByName('m03_sprout');
  const sprouts = sproutSrc ? buildSprouts(sproutSrc) : null;   // 씨앗 본체는 장면에 넣지 않음 (그리지 않으니 GPU 자원 없음)
  if (sprouts) scene.add(sprouts);

  function buildSprouts(src) {
    const geo = bakeSprout(THREE, src);
    const top = geo.boundingBox.max.y;
    const mat = [src.material].flat()[0].clone();
    if (mat.emissive) { mat.emissive.copy(mat.color); mat.emissiveIntensity = SP.emissive; }
    const im = new THREE.InstancedMesh(geo, mat, SP.count);
    im.name = 'm09_field_sprouts';
    im.receiveShadow = true;            // 그림자는 안 냄 (깊이 재질에는 쓰러짐이 없음)
    im.raycast = () => {};
    const F = land.state.furrow, R = land.fieldR * 1.15;
    const r = mulberry32(SP.seed);
    const off = new Float32Array(SP.count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    const UP = new THREE.Vector3(0, 1, 0);
    let made = 0;
    for (let tries = 0; made < SP.count && tries < SP.count * 30; tries++) {
      const rr = R * Math.sqrt(r()), a = r() * Math.PI * 2;
      const x = Math.round((Math.cos(a) * rr) / F.spacing) * F.spacing, z = Math.sin(a) * rr;   // 이랑 꼭대기 (furrow angle 0 → x)
      if (land.fieldMask(x, z) < 0.6) continue;
      const k = (SP.h[0] + r() * (SP.h[1] - SP.h[0])) / top;
      p.set(x, H(x, z) - 0.02, z);
      im.setMatrixAt(made, m4.compose(p, q.setFromAxisAngle(UP, r() * Math.PI * 2), s.setScalar(k)));
      im.setColorAt(made, c.setScalar(SP.green).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06));
      // 마르는 차례: 밭 가운데(균열 시작)에서 가까울수록 먼저 + 무작위 → 끝 단계(1)에서는 모두 사라짐
      off[made] = (1 - SP.span) * (SP.order * Math.min(1, Math.hypot(x, z) / R) + (1 - SP.order) * r());
      made++;
    }
    im.count = made;
    geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 1));
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uM09Dry = dryU;
      const head = `
        uniform float uM09Dry;
        attribute float aOff;
        varying float vW;
        varying float vF;
        float m09p() { return clamp((uM09Dry - aOff) / ${fx(SP.span)}, 0.0, 1.0); }
        vec3 m09fall(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }`;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>${head}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float m09pp = m09p();
          float m09w = smoothstep(0.0, ${fx(SP.wither)}, m09pp);
          float m09fa = smoothstep(${fx(SP.wither)}, ${fx(SP.fall)}, m09pp);
          float m09g = smoothstep(${fx(SP.fall)}, 1.0, m09pp);
          objectNormal = m09fall(objectNormal, m09fa * ${fx(SP.fallAngle)});`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float m09hy = clamp(transformed.y / ${fx(top)}, 0.0, 1.0);
          transformed.y *= 1.0 - 0.25 * m09w * m09hy;                 // 처짐
          transformed.xz *= 1.0 + 0.18 * m09w * m09hy;
          transformed = m09fall(transformed, m09fa * ${fx(SP.fallAngle)});   // 쓰러짐 (포기마다 방향 = 인스턴스 회전)
          transformed *= max(1.0 - m09g, 0.0001);                     // 가라앉아 사라짐
          transformed.y -= 0.04 * m09g;
          vW = m09w; vF = m09fa;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vW;
          varying float vF;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor(THREE, SP.dry)}, vW);
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor(THREE, SP.dead)}, vF);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance *= 1.0 - vW;`);
    };
    mat.customProgramCacheKey = () => 'm09-sprouts';
    return im;
  }

  // ---------- TSP Art (#31): 땅 전체 원판의 점 → 밭 가운데(0번)에서 시작하는 한붓 경로 = 땅의 균열 ----------
  const pts = crackSpots();
  const order = tspPath(pts, CK.twoOptPasses);                // order[0] = 밭 가운데
  const NODES = order.length;

  /** 밭 가운데를 첫 점으로 원판 안 Poisson Disk — 넘치면 먼 것부터 버림. 반환 납작 [x0, z0(가운데), …] */
  function crackSpots() {
    const ps = new PoissonSampler({
      minDist: CK.minDist,
      bounds: { minX: -CK.r, maxX: CK.r, minZ: -CK.r, maxZ: CK.r },
      contains: (x, z) => Math.hypot(x, z) <= CK.r,
      seed: CK.seed,
    });
    ps.add(0, 0);
    ps.fill({ k: 30 });
    const rest = [];
    for (let i = 1; i < ps.count; i++) rest.push([ps.points[i * 2], ps.points[i * 2 + 1]]);
    rest.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
    rest.length = Math.min(rest.length, CK.count);
    return Float64Array.from([0, 0, ...rest.flat()]);
  }

  // 갈지자 균열 선: 경로 구간마다 가운데 점을 옆으로 흔들기(중점 변위, jag 깊이) → 촘촘한 꺾은선
  const line = [pts[0], pts[1]];
  {
    const r = mulberry32(CK.seed + 7);
    const sub = (ax, az, bx, bz, depth) => {
      if (depth === 0) { line.push(bx, bz); return; }
      const len = Math.hypot(bx - ax, bz - az);
      const d = (r() * 2 - 1) * CK.jagAmp * len;
      const mx = (ax + bx) / 2 - ((bz - az) / len) * d, mz = (az + bz) / 2 + ((bx - ax) / len) * d;
      sub(ax, az, mx, mz, depth - 1);
      sub(mx, mz, bx, bz, depth - 1);
    };
    for (let k = 1; k < NODES; k++) {
      const a = order[k - 1], b = order[k];
      sub(pts[a * 2], pts[a * 2 + 1], pts[b * 2], pts[b * 2 + 1], CK.jag);
    }
  }

  // 균열 띠: 꺾은선을 땅 높이에 붙인 리본 1개. 정점 셰이더가 폭을 펼치고(넓어짐·끝 가늘게·멀면 최소 화면 폭), 누적 길이 aS ≤ 갈라진 길이만 보임
  const cp = [], cperp = [], cside = [], cs = [], cidx = [];
  const wSide = CK.halfW[1] * 1.1;
  let total = 0;
  for (let k = 2; k < line.length; k += 2) {
    const ax = line[k - 2], az = line[k - 1], bx = line[k], bz = line[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-4) continue;
    const nx = -(bz - az) / len, nz = (bx - ax) / len;
    const step = Math.hypot(ax, az) < land.fieldR + 3 ? CK.step : CK.step * 3;   // 밭 이랑 위만 촘촘히 (바깥 땅은 매끈)
    const steps = Math.max(1, Math.ceil(len / step));
    const base = cs.length;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      const y = Math.max(H(x, z), H(x + nx * wSide, z + nz * wSide), H(x - nx * wSide, z - nz * wSide)) + CK.lift;
      for (const side of [-1, 1]) { cp.push(x, y, z); cperp.push(nx, nz); cside.push(side); cs.push(total + len * u); }
      if (s > 0) {
        const a = base + (s - 1) * 2;
        cidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    total += len;
  }
  const crackGeo = new THREE.BufferGeometry();
  crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  crackGeo.setAttribute('aPerp', new THREE.Float32BufferAttribute(cperp, 2));
  crackGeo.setAttribute('aSide', new THREE.Float32BufferAttribute(cside, 1));
  crackGeo.setAttribute('aS', new THREE.Float32BufferAttribute(cs, 1));
  crackGeo.setIndex(cidx);
  crackGeo.computeBoundingSphere();
  const openU = { value: CK.start };                           // 갈라진 길이 (m)
  const crackMat = new THREE.MeshLambertMaterial({
    color: '#FFFFFF', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  crackMat.onBeforeCompile = (sh) => crackShader(sh, THREE, CK, openU, dryU);
  crackMat.customProgramCacheKey = () => 'm09-crack';
  const crack = new THREE.Mesh(crackGeo, crackMat);
  crack.name = 'm09_crack';
  crack.frustumCulled = false;
  crack.receiveShadow = true;
  crack.renderOrder = 1;
  crack.raycast = () => {};
  scene.add(crack);
  const openAt = (k) => CK.start + (total - CK.start) * Math.pow(k, CK.grow);   // 메마름 k(0..1) → 갈라진 길이

  // ---------- 바람결 선 (분위기 — Flow Field): v = 바람 + 땅 높이의 회전(∂H/∂z, −∂H/∂x) → 언덕을 등고선 따라 휘감음 ----------
  const flow = buildFlow();
  scene.add(flow.lines);

  function buildFlow() {
    const rand = mulberry32(FL.seed);
    const wind = [Math.cos(FL.windAngle), Math.sin(FL.windAngle)];
    const vel = [0, 0];
    const [fr0, fr1] = FL.r;
    // 땅 높이 격자 캐시 (load 시간: 줄마다 heightAt 5번 × 3.6만 걸음 ≈ 1 s → 격자 3.7만 번). 칸 = 이랑 간격 × 2라
    // 표본이 모두 이랑 꼭대기 위상 → 밭에서도 선이 이랑 위에 뜨고, 기울기에서 이랑 굴곡은 빠지고 대지 굴곡만 남음
    const c = FL.cell, half = Math.ceil((fr1 + 2 * c) / c) * c, gn = Math.round((2 * half) / c) + 1;
    const hg = new Float32Array(gn * gn);
    for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) hg[j * gn + i] = H(-half + i * c, -half + j * c);
    function hAt(x, z) {
      const fx = Math.min(gn - 1.001, Math.max(0, (x + half) / c)), fz = Math.min(gn - 1.001, Math.max(0, (z + half) / c));
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * gn + i;
      return (hg[k] * (1 - u) + hg[k + 1] * u) * (1 - v) + (hg[k + gn] * (1 - u) + hg[k + gn + 1] * u) * v;
    }
    function flowAt(x, z) {
      const dHx = (hAt(x + c, z) - hAt(x - c, z)) / (2 * c);
      const dHz = (hAt(x, z + c) - hAt(x, z - c)) / (2 * c);
      const vx = wind[0] * FL.windW + dHz * FL.curlW;
      const vz = wind[1] * FL.windW - dHx * FL.curlW;
      const l = Math.hypot(vx, vz) || 1;
      vel[0] = vx / l; vel[1] = vz / l;
      return vel;
    }
    const inFlow = (x, z) => { const r = Math.hypot(x, z); return r > fr0 && r < fr1; };
    const segMax = FL.steps - 1;
    const lp = new Float32Array(FL.count * segMax * 2 * 3);
    const ls = new Float32Array(FL.count * segMax * 2);
    const lseed = new Float32Array(FL.count * segMax * 2 * 3);
    let lv = 0;
    const pts = [];
    for (let l = 0; l < FL.count; l++) {
      const r = Math.sqrt(fr0 * fr0 + rand() * (fr1 * fr1 - fr0 * fr0));   // 면적 비례
      const a = rand() * Math.PI * 2;
      let x = Math.cos(a) * r, z = Math.sin(a) * r;
      pts.length = 0;
      const lift = FL.hMin + rand() * (FL.hMax - FL.hMin);
      for (let s = 0; s < FL.steps && inFlow(x, z); s++) {
        pts.push(x, hAt(x, z) + lift, z);
        const v = flowAt(x, z);
        x += v[0] * FL.step; z += v[1] * FL.step;
      }
      const m = pts.length / 3;
      if (m < 4) continue;
      const ph = rand();
      const sp = FL.speed * (0.7 + rand() * 0.6) * FL.steps / m;   // 짧은 줄도 같은 m/s로
      const br = 0.75 + rand() * 0.5;
      for (let s = 0; s < m - 1; s++) {
        for (let k = 0; k < 2; k++) {
          const q = (s + k) * 3;
          lp[lv * 3] = pts[q]; lp[lv * 3 + 1] = pts[q + 1]; lp[lv * 3 + 2] = pts[q + 2];
          ls[lv] = (s + k) / (m - 1);
          lseed[lv * 3] = ph; lseed[lv * 3 + 1] = sp; lseed[lv * 3 + 2] = br;
          lv++;
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(lp.slice(0, lv * 3), 3));
    geo.setAttribute('aS', new THREE.BufferAttribute(ls.slice(0, lv), 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(lseed.slice(0, lv * 3), 3));
    const time = { value: 0 };
    const mat = new THREE.LineBasicMaterial({ color: FL.color, transparent: true, opacity: FL.opacity, depthWrite: false });
    const f = (v) => Number(v).toFixed(3);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uFlowT = time;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uFlowT;
          attribute float aS;
          attribute vec3 aSeed;
          varying float vA;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          // 머리가 유선을 따라 0 → 1+꼬리+쉼 으로 지나감. 머리 뒤 꼬리 길이만큼만 보임
          float head = fract(uFlowT * aSeed.y + aSeed.x) * (1.0 + ${f(FL.tail + FL.gap)});
          float d = head - aS;
          vA = smoothstep(0.0, 0.015, d) * (1.0 - smoothstep(0.0, ${f(FL.tail)}, d)) * aSeed.z;
          vA *= 1.0 - smoothstep(${f(FL.farFade[0])}, ${f(FL.farFade[1])}, length(position.xz));`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>
          vA *= smoothstep(${f(FL.nearFade[0])}, ${f(FL.nearFade[1])}, -mvPosition.z);   // 카메라 바로 앞 줄은 긴 흰 선 → 흐리게`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vA;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.a *= vA;
          if (diffuseColor.a < 0.01) discard;`);
    };
    mat.customProgramCacheKey = () => 'm09-flow';
    const lines = new THREE.LineSegments(geo, mat);
    lines.name = 'm09_flow';
    lines.frustumCulled = false;
    lines.raycast = () => {};
    return { lines, time };
  }

  // ---------- 상태 ----------
  let clicks = 0;         // 누른 단계 (0..levels)
  let lv = 0;             // 지금 메마름 단계 (실수, clicks 쪽으로 단계마다 stepDur s)
  let level = 0;          // 물러난 단계 (0..levels)
  let moving = false, viewTok = 0, alive = true, stamped = false;
  let down = null;

  function parch() {
    if (clicks >= DR.levels) return;
    clicks++;
    ctx.ui.setHint(`땅이 갈라집니다 (${clicks} / ${DR.levels})`);
  }

  /** 물러나기 단계 n의 시점 — 거리는 기하 보간(처음엔 조금씩, 뒤로 갈수록 크게), 높이·시선은 같은 곡선으로 */
  function retreatView(n, jump) {
    const k = n / DR.levels;
    const [d0, d1] = RT.distance;
    const dist = d0 * Math.pow(d1 / d0, k);
    const g = (dist - d0) / (d1 - d0);                 // 시선도 거리와 같은 곡선으로 → 카메라가 늘 뒤로만 (앞으로 밀리지 않게)
    const lin = ([a, b]) => a + (b - a) * g;
    return {
      target: [lin(RT.targetX), lin(RT.targetY), lin(RT.targetZ)],
      distance: dist, height: lin(RT.height),
      dur: RT.dur + RT.perExtra * (jump - 1),
    };
  }
  /** 밀린 단계까지 한 번에 — 이동이 겹치면(endView snap) 순간이동하므로 끝난 뒤에만 다음 이동 */
  function retreat() {
    if (moving || clicks <= level) return;
    const jump = clicks - level;
    level = clicks;
    moving = true;
    const tok = ++viewTok;
    ctx.view(retreatView(level, jump)).then(() => {
      if (tok !== viewTok || !alive) return;
      moving = false;
    });
  }

  return {
    scene,
    camera: {
      pose: { position: [...S.camera.position], target: [...S.camera.target] },
      orbit: { ...S.camera.orbit },
    },
    update(dt, t) {
      const end = ctx.perf.time('m09');
      flow.time.value = t;
      if (lv < clicks) {
        lv = Math.min(clicks, lv + dt / DR.stepDur);
        const i = Math.floor(lv), k = (i + smooth01(lv - i)) / DR.levels;   // 단계마다 천천히 출발해 천천히 멈춤
        dryU.value = k;
        openU.value = openAt(k);
        if (!stamped && lv >= DR.levels) {                // 마지막 단계가 다 번진 순간
          stamped = true;
          ctx.ui.setHint(`땅이 다 말랐습니다. (${DR.levels} / ${DR.levels})`);
          if (alive) ctx.ui.stamp();
        }
      }
      retreat();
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
      if (moved > 6 || !quick) return;   // 드래그(궤도 카메라) 제외. 물러나는 중 클릭도 받음 (밀린 단계는 이어서)
      parch();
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
// TSP Art (#31) — 열린 경로, 시작점 고정 (works/m09.js tspPath 그대로)
// =====================================================================================
/**
 * pts = 납작 [x0, z0, x1, z1, …], 0번 = 시작(밭 가운데). 가까운 점 잇기로 초기 경로 → 2-opt(구간 뒤집기)로
 * 교차를 풀며 다듬음. 열린 경로라 마지막 점은 돌아오지 않음 (끝 간선 없음). 반환 = 방문 순서 (order[0] = 0)
 */
function tspPath(pts, passes) {
  const n = pts.length / 2;
  const d = (a, b) => Math.hypot(pts[a * 2] - pts[b * 2], pts[a * 2 + 1] - pts[b * 2 + 1]);
  const order = [0];
  const used = new Uint8Array(n);
  used[0] = 1;
  for (let k = 1; k < n; k++) {
    const last = order[k - 1];
    let best = -1, bd = Infinity;
    for (let j = 0; j < n; j++) if (!used[j]) { const dd = d(last, j); if (dd < bd) { bd = dd; best = j; } }
    used[best] = 1;
    order.push(best);
  }
  // 2-opt: 간선 (i-1,i)·(j,j+1)을 (i-1,j)·(i,j+1)로 — order[i..j] 뒤집기. j가 끝이면 뒤 간선 없음
  for (let pass = 0; pass < passes; pass++) {
    let improved = false;
    for (let i = 1; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = order[i - 1], b = order[i], c = order[j], e = j + 1 < n ? order[j + 1] : -1;
        const before = d(a, b) + (e >= 0 ? d(c, e) : 0);
        const after = d(a, c) + (e >= 0 ? d(b, e) : 0);
        if (after < before - 1e-6) {
          for (let l = i, r = j; l < r; l++, r--) { const tmp = order[l]; order[l] = order[r]; order[r] = tmp; }
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return order;
}

/**
 * 균열 띠 셰이더 (works/m09.js furrowShader에서): 정점마다 경로 가운데 + 옆 방향(aPerp)·쪽(aSide).
 * 반폭 = 메마름에 따라 halfW[0] → [1] × 길이 따라 흔들림 × 끝(갈라지는 머리) 가늘게, 멀면 거리 × screenHalf 이상
 * (부감에서도 선 하나). aS(누적 길이) > 갈라진 길이면 버림. 가운데 = 갈라진 속(짙음), 가장자리 = 들뜬 마른 흙(가까이에서만)
 */
function crackShader(sh, THREE, CK, openU, dryU) {
  sh.uniforms.uOpen = openU;
  sh.uniforms.uM09Dry = dryU;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 aPerp;
      attribute float aSide;
      attribute float aS;
      uniform float uOpen;
      uniform float uM09Dry;
      varying float vSide;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(0.0, 1.0, 0.0);
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1.0, 0.0, 0.0);
      #endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float m09d = -(modelViewMatrix * vec4(position, 1.0)).z;
      float m09tip = smoothstep(0.0, ${fx(CK.tipLen)}, uOpen - aS);
      float m09wob = 1.0 + ${fx(CK.wobble)} * (0.6 * sin(aS * 1.7) + 0.4 * sin(aS * 0.53 + 1.3));
      float m09base = mix(${fx(CK.halfW[0])}, ${fx(CK.halfW[1])}, uM09Dry) * m09wob * m09tip;
      float m09hw = max(m09base, m09d * ${fx(CK.screenHalf)} * (0.35 + 0.65 * m09tip));
      transformed.xz += aPerp * aSide * m09hw;
      vSide = aSide;
      vCut = uOpen - aS;
      vNear = m09base / m09hw;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vSide;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (vCut < 0.0) discard;
      float m09e = smoothstep(0.55, 0.95, abs(vSide)) * vNear;   // 들뜬 흙은 가장자리 가는 띠만 (가까이에서)
      diffuseColor.rgb *= mix(${glslColor(THREE, CK.deep)}, ${glslColor(THREE, CK.lip)}, m09e);`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * ${fx(CK.fogK)});
      #endif`);
}

/** 3월 새싹(m03_sprout)을 stage2 모양(떡잎 둘 + 본잎 눈)으로 굳힌 지오메트리 — 밑 = 0 (stages/m12.js bakeSprout와 같은 방식, 키만 stage2) */
function bakeSprout(THREE, src) {
  const g = src.geometry.clone();
  const morph = g.morphAttributes.position;
  if (morph && morph.length) {
    const M = morph[Math.min(1, morph.length - 1)], P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      if (g.morphTargetsRelative) P.setXYZ(i, P.getX(i) + M.getX(i), P.getY(i) + M.getY(i), P.getZ(i) + M.getZ(i));
      else P.setXYZ(i, M.getX(i), M.getY(i), M.getZ(i));
    }
    g.morphAttributes = {};
    g.computeVertexNormals();
  }
  src.updateMatrix();
  const s = new THREE.Vector3();
  src.matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
  g.scale(s.x, s.y, s.z);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);
  g.computeBoundingBox();
  return g;
}
