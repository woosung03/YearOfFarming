// 9월 고뇌 — 혼자 짓는 넓은 농사 (배치 6 2단계 wt-b). SoT = design-works/m09.md §C안 무대 · §배치 6 구현
// 그 달 땅(9월: 출렁이는 대지 waves + 마른 황금 풀) 한가운데 허수아비 하나(주인공). 알고리즘 = TSP Art(#31) 하나:
// 허수아비에서 지평선(−Z) 쪽으로 벌어지는 부채꼴 안에 앞으로 갈 지점(Poisson 말뚝)을 흩고, 허수아비(0번)에서 시작하는
// 한붓 경로(가까운 점 잇기 + 2-opt)를 미리 계산 → 클릭마다 다음 한 구간이 고랑으로 파임 + 카메라가 한 단계 천천히 물러남
// → "고랑 n m / 끝없음", 10구간째를 다 파면 도장. 바람결 선(Flow Field) = 분위기(카드에 안 씀).
// 재사용 원천 = works/m09.js (Flow Field 유선 셰이더·Poisson 말뚝·tspPath·고랑 리본 셰이더) — fBm 대지 메시는 버리고 공용 땅 하나.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m09.js (ctx.config.stages[9])
import { buildStage } from './_stage.js';
import { mulberry32 } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';

export const month = 9;
export const assets = ['models/m09_scarecrow.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth01 = (k) => { const x = clamp01(k); return x * x * (3 - 2 * x); };

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const SC = S.scarecrow, SK = S.stakes, TS = S.tsp, RT = S.retreat, FL = S.flow;
  const [sx, sz] = SC.at;

  // ---------- 땅 = 공용 9월 땅 (waves) 하나. 허수아비 발밑만 풀 비움 ----------
  const st = buildStage(ctx, { land: { ...S.land, clear: [{ x: sx, z: sz, r: SC.clearR }] }, light: { ...S.sun } });
  const { scene, land } = st;
  const H = land.heightAt;

  // ---------- 허수아비 (주인공) ----------
  const scarecrow = await ctx.loadGLB('models/m09_scarecrow.glb');
  scarecrow.name = 'm09_scarecrow';
  scarecrow.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scarecrow.scale.setScalar(SC.scale);
  scarecrow.position.set(sx, H(sx, sz) - SC.sink, sz);
  scene.add(scarecrow);

  // ---------- TSP Art (#31): 앞으로 갈 지점(말뚝) → 허수아비에서 시작하는 한붓 경로 ----------
  const stakePts = stakeSpots();
  const order = tspPath(stakePts, TS.twoOptPasses);            // order[0] = 허수아비
  const NODES = order.length;
  const nodeX = (k) => stakePts[order[k] * 2];
  const nodeZ = (k) => stakePts[order[k] * 2 + 1];

  /** 허수아비에서 −Z로 벌어지는 부채꼴 ∩ 거리 범위에 Poisson Disk — 넘치면 먼 것부터 버림. 반환 납작 [x0, z0(허수아비), …] */
  function stakeSpots() {
    const tanA = Math.tan(SK.halfAngle);
    const [r0, r1] = SK.r;
    const halfMax = SK.apexW + r1 * tanA;
    const ps = new PoissonSampler({
      minDist: SK.minDist,
      bounds: { minX: sx - halfMax, maxX: sx + halfMax, minZ: sz - r1, maxZ: sz + SK.apexW },
      contains: (x, z) => {
        const f = sz - z, d = Math.hypot(x - sx, z - sz);
        return f > -1 && d >= r0 && d <= r1 && Math.abs(x - sx) <= SK.apexW + Math.max(0, f) * tanA;
      },
      seed: SK.seed,
    });
    ps.add(sx, sz);
    ps.fill({ k: 30 });
    const rest = [];
    for (let i = 1; i < ps.count; i++) rest.push([ps.points[i * 2], ps.points[i * 2 + 1]]);
    rest.sort((a, b) => Math.hypot(a[0] - sx, a[1] - sz) - Math.hypot(b[0] - sx, b[1] - sz));
    rest.length = Math.min(rest.length, SK.count);
    return Float64Array.from([sx, sz, ...rest.flat()]);
  }

  // 고랑 띠: 경로를 step m마다 땅 높이에 붙인 리본 1개. 정점 셰이더가 폭을 펼치고(멀면 최소 화면 폭), 누적 길이 aS ≤ 판 길이만 보임
  const segEnd = new Float32Array(NODES);                       // segEnd[k] = 노드 k까지 누적 길이 (m)
  const fp = [], fperp = [], fside = [], fs = [], fidx = [];
  const wSide = TS.halfW * 1.1;
  let acc = 0;
  for (let k = 1; k < NODES; k++) {
    const ax = nodeX(k - 1), az = nodeZ(k - 1), bx = nodeX(k), bz = nodeZ(k);
    const len = Math.hypot(bx - ax, bz - az);
    const nx = -(bz - az) / len, nz = (bx - ax) / len;
    const steps = Math.max(1, Math.ceil(len / TS.step));
    const base = fs.length;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      // 이랑을 가로지를 때 띠 옆이 땅에 묻히지 않게: 가운데·양옆 땅 높이 중 높은 쪽
      const y = Math.max(H(x, z), H(x + nx * wSide, z + nz * wSide), H(x - nx * wSide, z - nz * wSide)) + TS.lift;
      for (const side of [-1, 1]) {
        fp.push(x, y, z); fperp.push(nx, nz); fside.push(side); fs.push(acc + len * u);
      }
      if (s > 0) {
        const a = base + (s - 1) * 2;
        fidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    acc += len;
    segEnd[k] = acc;
  }
  const furrowGeo = new THREE.BufferGeometry();
  furrowGeo.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  furrowGeo.setAttribute('aPerp', new THREE.Float32BufferAttribute(fperp, 2));
  furrowGeo.setAttribute('aSide', new THREE.Float32BufferAttribute(fside, 1));
  furrowGeo.setAttribute('aS', new THREE.Float32BufferAttribute(fs, 1));
  furrowGeo.setIndex(fidx);
  furrowGeo.computeBoundingSphere();
  const dugU = { value: 0 };
  const furrowMat = new THREE.MeshLambertMaterial({
    color: '#FFFFFF', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  furrowMat.onBeforeCompile = (sh) => furrowShader(sh, TS, dugU);
  furrowMat.customProgramCacheKey = () => 'm09-furrow';
  const furrow = new THREE.Mesh(furrowGeo, furrowMat);
  furrow.name = 'm09_furrow';
  furrow.frustumCulled = false;
  furrow.receiveShadow = true;
  furrow.renderOrder = 1;
  furrow.raycast = () => {};
  scene.add(furrow);

  // 말뚝: 앞으로 갈 지점 (희미) → 다음 지점 (밝게) → 지나온 지점 (짙은 나무색). InstancedMesh 1개
  const stakeGeo = new THREE.CylinderGeometry(SK.radius * 0.7, SK.radius, SK.h, 5).translate(0, SK.h / 2 - 0.1, 0);
  const stakes = new THREE.InstancedMesh(stakeGeo, new THREE.MeshLambertMaterial({ color: '#FFFFFF' }), NODES - 1);
  stakes.name = 'm09_stakes';
  stakes.castShadow = true;
  stakes.frustumCulled = false;
  stakes.raycast = () => {};
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const p = new THREE.Vector3(), s = new THREE.Vector3();
    const r = mulberry32(SK.seed + 3);
    for (let k = 1; k < NODES; k++) {
      const x = nodeX(k), z = nodeZ(k);
      e.set((r() - 0.5) * SK.lean, r() * 6.28, (r() - 0.5) * SK.lean);
      p.set(x, H(x, z), z);
      s.set(SK.scale, SK.scale * (0.8 + r() * 0.4), SK.scale);
      stakes.setMatrixAt(k - 1, m4.compose(p, q.setFromEuler(e), s));
    }
  }
  const cFar = new THREE.Color(SK.colorFar), cNext = new THREE.Color(SK.colorNext), cDone = new THREE.Color(SK.colorDone);
  function paintStakes(reached) {
    for (let k = 1; k < NODES; k++) stakes.setColorAt(k - 1, k <= reached ? cDone : k === reached + 1 ? cNext : cFar);
    stakes.instanceColor.needsUpdate = true;
  }
  paintStakes(0);
  scene.add(stakes);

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
  let reached = 0;        // 고랑이 닿은 노드 수 (경로 끝에서 멈춤)
  let clicks = 0;         // 클릭 수 (끝없음 — 경로가 끝나도 셈)
  let dug = 0, digFrom = 0, digT = -1;   // 판 길이 (m) · 파는 중이면 digT ≥ 0
  let level = 0;          // 물러난 단계 (0..levels)
  let moving = false, viewTok = 0, alive = true, stamped = false;
  let yaw = 0;
  let down = null;
  const hintNow = () => `고랑 ${Math.round(dug)} m / 끝없음`;

  function dig() {
    clicks++;
    if (reached < NODES - 1) {
      reached++;
      digFrom = dug;
      digT = 0;
      paintStakes(reached);
    }
    ctx.ui.setHint(hintNow());
  }
  function stepDig(dt) {
    digT += dt;
    const k = smooth01(digT / TS.digDur);
    dug = digFrom + (segEnd[reached] - digFrom) * k;
    dugU.value = dug;
    ctx.ui.setHint(hintNow());
    if (k >= 1) digT = -1;
  }

  /** 물러나기 단계 n의 시점 — 거리는 기하 보간(처음엔 조금씩, 뒤로 갈수록 크게), 높이·시선은 같은 곡선으로 지평선 쪽으로 */
  function retreatView(n, jump) {
    const k = n / RT.levels;
    const [d0, d1] = RT.distance;
    const dist = d0 * Math.pow(d1 / d0, k);
    const g = (dist - d0) / (d1 - d0);                 // 시선도 거리와 같은 곡선으로 → 카메라가 늘 뒤로만 (앞으로 밀리지 않게)
    const lin = ([a, b]) => a + (b - a) * g;
    return {
      target: [S.camera.target[0], lin(RT.targetY), lin(RT.targetZ)],
      distance: dist, height: lin(RT.height),
      dur: RT.dur + RT.perExtra * (jump - 1),
    };
  }
  /** 밀린 단계까지 한 번에 — 이동이 겹치면(endView snap) 순간이동하므로 끝난 뒤에만 다음 이동 */
  function retreat() {
    const want = Math.min(RT.levels, clicks);
    if (moving || want <= level) return;
    const jump = want - level;
    level = want;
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
      scarecrow.rotation.z = Math.sin(t * 0.9) * SC.sway;
      if (reached > 0) {   // 허수아비(나)는 고랑이 향하는 다음 말뚝 쪽을 천천히 바라봄
        const want = Math.atan2(nodeX(Math.min(reached + 1, NODES - 1)) - sx, nodeZ(Math.min(reached + 1, NODES - 1)) - sz);
        yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * Math.min(1, dt * SC.turnRate);
        scarecrow.rotation.y = yaw;
      }
      if (digT >= 0) stepDig(dt);
      if (!stamped && clicks >= TS.stampAt && digT < 0) {   // 10번째 구간을 다 판 순간
        stamped = true;
        if (alive) ctx.ui.stamp();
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
      if (moved > 6 || !quick) return;   // 드래그(궤도 카메라) 제외. 물러나는 중 클릭도 받음 (고랑은 계속 파임)
      dig();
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
 * pts = 납작 [x0, z0, x1, z1, …], 0번 = 시작(허수아비). 가까운 점 잇기로 초기 경로 → 2-opt(구간 뒤집기)로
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
 * 고랑 띠 셰이더 (works/m09.js furrowShader): 정점마다 경로 가운데 + 옆 방향(aPerp)·쪽(aSide). 반폭 = max(설정 반폭,
 * 거리 × screenHalf) → 물러난 뒤에도 몇 px 선 하나로 남음. aS(누적 길이) > 판 길이면 버림. 가운데 = 속흙(짙음),
 * 가장자리 = 파 올린 흙(가까이에서만), 막 판 자리 = 젖은 흙빛. 안개는 fogK만큼만 받음
 */
function furrowShader(sh, TS, dugU) {
  const f = (v) => Number(v).toFixed(5);
  const col = (h) => {
    const c = parseInt(h.slice(1), 16);
    return `vec3(${f(((c >> 16) & 255) / 255)}, ${f(((c >> 8) & 255) / 255)}, ${f((c & 255) / 255)})`;
  };
  sh.uniforms.uDug = dugU;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 aPerp;
      attribute float aSide;
      attribute float aS;
      uniform float uDug;
      varying float vSide;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(0.0, 1.0, 0.0);
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1.0, 0.0, 0.0);
      #endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float m09d = -(modelViewMatrix * vec4(position, 1.0)).z;
      float m09hw = max(${f(TS.halfW)}, m09d * ${f(TS.screenHalf)});
      transformed.xz += aPerp * aSide * m09hw;
      vSide = aSide;
      vCut = uDug - aS;
      vNear = ${f(TS.halfW)} / m09hw;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vSide;
      varying float vCut;
      varying float vNear;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (vCut < 0.0) discard;
      float m09e = smoothstep(0.62, 0.92, abs(vSide)) * vNear;   // 파 올린 흙은 가장자리 가는 띠만 — 밝은 밭흙 위에서 고랑 속이 짙게 읽히게
      vec3 m09c = mix(${col(TS.trench)}, ${col(TS.berm)}, m09e);
      m09c = mix(m09c, ${col(TS.fresh)}, (1.0 - m09e) * exp(-vCut / ${f(TS.freshLen)}));
      diffuseColor.rgb *= m09c;`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * ${f(TS.fogK)});
      #endif`);
}
