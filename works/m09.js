// 9월 · 고뇌 — 광활한 대지에 혼자 농사짓는 기분. 설계 = .claude/skills/design-works/m09.md (§배치 3 재기획)
// 주 fBm(#06): 대지 높이 = 옥타브 합. 부채꼴 + 160 m 너머까지 낮게 출렁이고, 고랑 둔덕이 그 위를 따라 휨 (작품 자체 메시).
// 보조 Flow Field(#01): 같은 fBm 높이의 회전(등고선 방향) + 바람 → 벡터장. 마른 풀 결 수천 줄이 그 위를 흐름 (셰이더, CPU 0).
// 보조 TSP Art(#31): 대지 위 앞으로 갈 지점(Poisson 말뚝 200개)을 허수아비(나)에서 시작하는 한붓 경로로 미리 이음
//   (가까운 점 잇기 + 2-opt). 클릭마다 다음 한 구간이 고랑으로 파임 → 부감에서 광활한 대지 위 가는 선 하나.
// FIELD 진입 → 카메라가 천천히 물러남(ctx.view). 10구간이면 도장. "고랑 n m / 끝없음".
import { createNoise } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';
import { rng, clickTracker, smooth, disposeTree } from './_lib_e.js';

export const month = 9;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w09;
  const LD = W.land;
  const F = W.furrow;
  const FL = W.flow;
  const R = ctx.sector.center.length();          // 밭 중심 반지름 (로컬 원점 → 마당 중심 거리)
  const tanH = Math.tan(ctx.sector.span / 2);
  const cosH = Math.cos(ctx.sector.span / 2);
  const group = new THREE.Group();
  group.name = 'work_m09';
  const rand = rng(LD.seed);

  // ---------- fBm 대지 ----------
  const N = createNoise(LD.seed);
  const fbmOpt = { octaves: LD.octaves, lacunarity: LD.lacunarity, gain: LD.gain };
  const halfAt = (z) => (R - z) * tanH - F.edgeMargin;            // 로컬 z에서 대지 반폭
  const zStart = R - (ctx.sector.innerR + F.innerGap);             // 마당 쪽 첫 줄
  /** 순수 fBm 높이 (둔덕·가장자리 처리 전) ≈ [0, 2·amp] */
  const fbmH = (x, z) => LD.amp * (1 + N.fbm2(x * LD.scale + 13.7, z * LD.scale - 4.1, fbmOpt));
  /** 가장자리(흙길·마당)에서 평지로 내려앉는 비율 0..1 */
  function taper(x, z) {
    const dEdge = (halfAt(z) - Math.abs(x)) * cosH;
    const dIn = zStart - z;
    const flat = 1 - smooth((Math.hypot(x, R - z) - LD.flatR0) / (LD.flatR1 - LD.flatR0));   // 160 m 너머 평지로
    return smooth(dEdge / LD.edgeTaper) * smooth(dIn / LD.innerTaper) * flat;
  }
  /** 160 m 너머: 대지가 서서히 world 바닥(평면 y=0) 아래로 가라앉아 바깥 땅으로 이어짐 */
  const sinkAt = (x, z) => LD.sinkDepth * smooth((Math.hypot(x, R - z) - LD.sinkR0) / (LD.sinkR1 - LD.sinkR0));
  /** 둔덕 없는 매끈한 대지 높이 (바람 결·가장자리 계산용) */
  const landH = (x, z) => LD.lift + taper(x, z) * fbmH(x, z) - sinkAt(x, z);

  // 격자: 줄(z 고정, 둔덕 꼭대기·골 번갈아) × 열(u = x / 반폭, -1..1). 줄이 곧 고랑이라 고랑이 대지를 따라 휨
  const dz = F.spacing / 2;
  const zEnd = R - LD.sinkR1;
  const rowsN = Math.floor((zStart - zEnd) / dz) + 1;
  const colsN = LD.cols;
  const vCount = rowsN * colsN;
  const pos = new Float32Array(vCount * 3);
  const colr = new Float32Array(vCount * 3);
  const hgt = new Float32Array(vCount);
  const cLow = new THREE.Color(LD.colorLow);
  const cHigh = new THREE.Color(LD.colorHigh);
  const c = new THREE.Color();
  for (let i = 0; i < rowsN; i++) {
    const z = zStart - i * dz;
    const half = halfAt(z);
    const top = i % 2 === 1;                                       // 골(0)·꼭대기(1) 번갈아
    const rowJit = 1 - F.jitter + rand() * F.jitter * 2;
    const rr = R - z;
    const ridgeK = 1 - smooth((rr - F.fadeR0) / (F.fadeR1 - F.fadeR0));   // 먼 둔덕은 서서히 평평하게 (모아레)
    for (let j = 0; j < colsN; j++) {
      const u = -1 + (2 * j) / (colsN - 1);
      const x = u * half;
      const k = i * colsN + j;
      const tp = taper(x, z);
      const f = fbmH(x, z);
      const edge = smooth((half - Math.abs(x)) * cosH / 1.2);
      const h = LD.lift + tp * f - sinkAt(x, z) + (top ? F.ridgeH * ridgeK * edge * rowJit : 0);
      hgt[k] = h;
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      // 높은 곳은 밝은 마른 풀빛, 낮은 곳은 그늘진 흙빛 → 부감에서도 fBm 굴곡이 읽힘
      c.copy(cLow).lerp(cHigh, smooth(f / (2 * LD.amp) * LD.contrast - (LD.contrast - 1) / 2));
      const stripe = top ? F.topShade : F.troughShade;
      const s = (1 + (stripe - 1) * Math.max(ridgeK, F.farStripe)) * rowJit;
      colr[k * 3] = c.r * s; colr[k * 3 + 1] = c.g * s; colr[k * 3 + 2] = c.b * s;
    }
  }
  const idx = new Uint32Array((rowsN - 1) * (colsN - 1) * 6);
  let n = 0;
  for (let i = 0; i < rowsN - 1; i++) {
    for (let j = 0; j < colsN - 1; j++) {
      const a = i * colsN + j, b = a + 1, cc = a + colsN, d = cc + 1;
      idx[n++] = a; idx[n++] = b; idx[n++] = cc;                  // 위(+Y)를 보게 (z가 줄마다 줄어듦)
      idx[n++] = b; idx[n++] = d; idx[n++] = cc;                  // 대각선 b–c (heightAt과 같게)
    }
  }
  const landGeo = new THREE.BufferGeometry();
  landGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  landGeo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  landGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  landGeo.computeVertexNormals();
  const landMat = new THREE.MeshLambertMaterial({ color: F.color, vertexColors: true });
  // 160 m 너머: 대지 색이 안개색으로 녹아 world 바깥 땅(그 반지름에서 이미 안개색)과 이음매 없이 이어짐
  landMat.onBeforeCompile = (sh) => yardFade(sh, LD.fogR0, LD.fogR1, false);
  const land = new THREE.Mesh(landGeo, landMat);
  land.name = 'm09_land';
  land.receiveShadow = true;
  land.frustumCulled = false;
  group.add(land);

  /** 메시와 같은 삼각형 보간 높이 (둔덕 포함) — 씨·허수아비를 땅에 붙임 */
  function heightAt(x, z) {
    const fi = Math.min(rowsN - 1.001, Math.max(0, (zStart - z) / dz));
    const i = Math.floor(fi);
    const fz = fi - i;
    const fu = Math.min(colsN - 1.001, Math.max(0, (x / halfAt(z) + 1) * 0.5 * (colsN - 1)));
    const j = Math.floor(fu);
    const fx = fu - j;
    const a = i * colsN + j;
    const ha = hgt[a], hb = hgt[a + 1], hc = hgt[a + colsN], hd = hgt[a + colsN + 1];
    return fx + fz <= 1 ? ha + (hb - ha) * fx + (hc - ha) * fz : hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
  }
  /** 가장 가까운 둔덕 꼭대기 줄의 z */
  function ridgeZ(z) {
    const i = Math.round(((zStart - z) / dz - 1) / 2) * 2 + 1;
    return zStart - Math.max(1, i) * dz;
  }

  // ---------- 허수아비 ----------
  const scarecrow = await ctx.loadGLB('models/m09_scarecrow.glb');
  scarecrow.name = 'm09_scarecrow';
  const [sx, , sz0] = W.scarecrow;
  const sz = ridgeZ(sz0);
  scarecrow.position.set(sx, heightAt(sx, sz) - 0.04, sz);
  group.add(scarecrow);

  // ---------- Flow Field: 마른 풀 결 ----------
  // 벡터장 v = 바람 방향 + fBm 높이의 회전(∂H/∂z, −∂H/∂x) — 언덕을 등고선 따라 휘감아 도는 바람.
  // 줄마다 벡터장을 미리 적분해 둔 유선(정적), 셰이더가 그 위로 짧은 꼬리 하나를 흘려 보냄.
  const wind = [Math.cos(FL.windAngle), Math.sin(FL.windAngle)];
  const vel = [0, 0];
  function flowAt(x, z) {
    const e = FL.eps;
    const dHx = (fbmH(x + e, z) - fbmH(x - e, z)) / (2 * e);
    const dHz = (fbmH(x, z + e) - fbmH(x, z - e)) / (2 * e);
    let vx = wind[0] * FL.windW + dHz * FL.curlW;
    let vz = wind[1] * FL.windW - dHx * FL.curlW;
    const l = Math.hypot(vx, vz) || 1;
    vel[0] = vx / l; vel[1] = vz / l;
    return vel;
  }
  const inFlow = (x, z) => {
    const r = Math.hypot(x, R - z);
    return r > ctx.sector.innerR + 1.5 && r < FL.rMax && Math.abs(x) < halfAt(z) - 1;
  };
  const segMax = FL.steps - 1;
  const lp = new Float32Array(FL.count * segMax * 2 * 3);
  const ls = new Float32Array(FL.count * segMax * 2);
  const lseed = new Float32Array(FL.count * segMax * 2 * 3);
  let lv = 0;
  const pts = [];
  for (let l = 0; l < FL.count; l++) {
    // 면적 비례 반지름 + 쐐기 안 각도
    const r = Math.sqrt(ctx.sector.innerR ** 2 + rand() * (FL.rMax ** 2 - ctx.sector.innerR ** 2));
    const a = (rand() * 2 - 1) * ctx.sector.span / 2;
    let x = Math.sin(a) * r;
    let z = R - Math.cos(a) * r;
    if (!inFlow(x, z)) continue;
    pts.length = 0;
    const lift = FL.hMin + rand() * (FL.hMax - FL.hMin);
    for (let s = 0; s < FL.steps && inFlow(x, z); s++) {
      pts.push(x, landH(x, z) + lift + F.ridgeH, z);
      const v = flowAt(x, z);
      x += v[0] * FL.step; z += v[1] * FL.step;
    }
    const m = pts.length / 3;
    if (m < 4) continue;
    const ph = rand();
    const sp = FL.speed * (0.7 + rand() * 0.6) * FL.steps / m;   // 짧은 줄도 같은 m/s로
    const br = 0.75 + rand() * 0.5;
    for (let s = 0; s < m - 1; s++) {
      for (let e = 0; e < 2; e++) {
        const q = (s + e) * 3;
        lp[lv * 3] = pts[q]; lp[lv * 3 + 1] = pts[q + 1]; lp[lv * 3 + 2] = pts[q + 2];
        ls[lv] = (s + e) / (m - 1);
        lseed[lv * 3] = ph; lseed[lv * 3 + 1] = sp; lseed[lv * 3 + 2] = br;
        lv++;
      }
    }
  }
  const flowGeo = new THREE.BufferGeometry();
  flowGeo.setAttribute('position', new THREE.BufferAttribute(lp.subarray(0, lv * 3), 3));
  flowGeo.setAttribute('aS', new THREE.BufferAttribute(ls.subarray(0, lv), 1));
  flowGeo.setAttribute('aSeed', new THREE.BufferAttribute(lseed.subarray(0, lv * 3), 3));
  const flowT = { value: 0 };
  const flowMat = new THREE.LineBasicMaterial({
    color: FL.color, transparent: true, opacity: FL.opacity, depthWrite: false,
  });
  flowMat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlowT = flowT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uFlowT;
        attribute float aS;
        attribute vec3 aSeed;
        varying float vA;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        // 머리가 유선을 따라 0 → 1+꼬리+쉼 으로 지나감. 머리 뒤 꼬리 길이만큼만 보임
        float head = fract(uFlowT * aSeed.y + aSeed.x) * (1.0 + ${(FL.tail + FL.gap).toFixed(3)});
        float d = head - aS;
        vA = smoothstep(0.0, 0.015, d) * (1.0 - smoothstep(0.0, ${FL.tail.toFixed(3)}, d)) * aSeed.z;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vA;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.a *= vA;
        if (diffuseColor.a < 0.01) discard;`);
    // 카메라 바로 앞 줄은 긴 흰 선으로 보이니 흐리게
    sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vA *= smoothstep(${FL.nearFade[0].toFixed(1)}, ${FL.nearFade[1].toFixed(1)}, -mvPosition.z);`);
    yardFade(sh, LD.fogR0, FL.rMax, true);
  };
  const flow = new THREE.LineSegments(flowGeo, flowMat);
  flow.name = 'm09_flow';
  flow.frustumCulled = false;
  group.add(flow);

  // ---------- 보조 TSP Art (#31): 앞으로 갈 지점(말뚝) + 허수아비에서 시작하는 한붓 고랑 ----------
  // 말뚝 = Poisson Disk로 대지 위에 고르게 흩음(희미하게). 경로 = 가까운 점 잇기 → 2-opt 다듬기 (열린 경로, 시작 고정).
  const SK = W.stakes;
  const TS = W.tsp;
  const stakePts = stakeSpots();
  const order = tspPath(stakePts, TS.twoOptPasses);              // order[0] = 허수아비
  const NODES = order.length;
  const nodeX = (k) => stakePts[order[k] * 2];
  const nodeZ = (k) => stakePts[order[k] * 2 + 1];

  /** 허수아비 둘레 대지에 Poisson 말뚝 — 넘치면 허수아비에서 먼 것부터 버림. 반환 납작 [x0, z0(허수아비), x1, z1, …] */
  function stakeSpots() {
    const ps = new PoissonSampler({
      minDist: SK.minDist,
      bounds: { minX: sx - SK.range, maxX: sx + SK.range, minZ: sz - SK.range, maxZ: sz + SK.range },
      contains: (x, z) => {
        const r = Math.hypot(x, R - z);
        return r > ctx.sector.innerR + SK.innerGap && r < SK.rMax && Math.abs(x) < halfAt(z) - SK.edge
          && Math.hypot(x - sx, z - sz) <= SK.range;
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

  // 고랑 띠: 경로를 따라 step m마다 대지 높이에 붙인 리본. 정점 셰이더가 폭을 펼치고(멀면 최소 화면 폭), aS ≤ 판 길이만 보임
  const segEnd = new Float32Array(NODES);                         // segEnd[k] = 노드 k까지 누적 길이 (m)
  const fp = [], fperp = [], fside = [], fs = [], fidx = [];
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
      const y = heightAt(x, z) + TS.lift;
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
  const furrowMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF', side: THREE.DoubleSide });
  furrowMat.onBeforeCompile = (sh) => furrowShader(sh, TS, dugU);
  furrowMat.customProgramCacheKey = () => 'm09-furrow';
  const furrow = new THREE.Mesh(furrowGeo, furrowMat);
  furrow.name = 'm09_furrow';
  furrow.frustumCulled = false;
  furrow.receiveShadow = true;
  furrow.renderOrder = 1;
  group.add(furrow);

  // 말뚝: 앞으로 갈 지점 (희미) → 다음 지점 (밝게) → 지나온 지점 (짙은 나무색)
  const stakeGeo = new THREE.CylinderGeometry(SK.r * 0.7, SK.r, SK.h, 5).translate(0, SK.h / 2 - 0.1, 0);
  const stakes = new THREE.InstancedMesh(stakeGeo, new THREE.MeshLambertMaterial({ color: '#FFFFFF' }), NODES - 1);
  stakes.name = 'm09_stakes';
  stakes.castShadow = true;
  stakes.frustumCulled = false;
  const sm4 = new THREE.Matrix4();
  const sq = new THREE.Quaternion();
  const se = new THREE.Euler();
  const srand = rng(SK.seed + 3);
  for (let k = 1; k < NODES; k++) {
    const x = nodeX(k), z = nodeZ(k);
    se.set((srand() - 0.5) * SK.lean, srand() * 6.28, (srand() - 0.5) * SK.lean);
    sm4.compose(new THREE.Vector3(x, heightAt(x, z), z), sq.setFromEuler(se), new THREE.Vector3(1, 0.8 + srand() * 0.4, 1));
    stakes.setMatrixAt(k - 1, sm4);
  }
  const cFar = new THREE.Color(SK.colorFar), cNext = new THREE.Color(SK.colorNext), cDone = new THREE.Color(SK.colorDone);
  function paintStakes(reached) {
    for (let k = 1; k < NODES; k++) stakes.setColorAt(k - 1, k <= reached ? cDone : k === reached + 1 ? cNext : cFar);
    stakes.instanceColor.needsUpdate = true;
  }
  group.add(stakes);

  let reached = 0;        // 고랑이 닿은 노드 수 (클릭 수, 경로 끝에서 멈춤)
  let clicks = 0;         // 클릭 수 (끝없음 — 경로가 끝나도 셈)
  let dug = 0;            // 지금 판 길이 (m)
  let digFrom = 0;
  let digT = -1;          // ≥0 이면 파는 중 (s)
  paintStakes(0);
  const hintNow = () => `고랑 ${Math.round(dug)} m / 끝없음`;

  function dig() {
    clicks++;
    if (clicks === TS.stampAt) ctx.ui.stamp();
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
    const k = smooth(Math.min(1, digT / TS.digDur));
    dug = digFrom + (segEnd[reached] - digFrom) * k;
    dugU.value = dug;
    ctx.ui.setHint(hintNow());
    if (k >= 1) digT = -1;
  }

  // ---------- 상태 ----------
  const click = clickTracker(W.clickPx);
  let viewIn = -1;   // >0 이면 물러나기까지 남은 초
  let swayT = 0;
  let yaw = 0;       // 허수아비가 바라보는 쪽 (+Z = 관람자 쪽)

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') return;                       // 멀리서는 멈춤 (유니폼도 그대로)
      flowT.value += dt * (state === 'field' ? 1 : FL.focusRate);
      swayT += dt;
      scarecrow.rotation.z = Math.sin(swayT * 0.9) * W.sway;
      if (state !== 'field') return;
      if (viewIn > 0) {
        viewIn -= dt;
        if (viewIn <= 0) {
          const v = W.view;
          ctx.view({ target: [sx + v.target[0], v.target[1], sz + v.target[2]], distance: v.distance, height: v.height, dur: v.dur });
        }
      }
      if (digT >= 0) stepDig(dt);
      // 허수아비(나)는 고랑이 향하는 다음 말뚝 쪽을 바라봄
      if (reached > 0) {
        const want = Math.atan2(nodeX(reached) - sx, nodeZ(reached) - sz);
        yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * Math.min(1, dt * W.turnRate);
        scarecrow.rotation.y = yaw;
      }
    },
    onEnter() {
      ctx.ui.setHint(clicks ? hintNow() : ctx.info.hint);
      viewIn = W.view.delay;
    },
    onExit() {
      viewIn = -1;
      click.reset();
      // 파던 구간은 끝까지 판 모습으로
      if (digT >= 0) { digT = TS.digDur; stepDig(0); }
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) dig();
    },
    dispose() { disposeTree(group); },
  };
}

// =====================================================================================
// 보조 알고리즘: TSP Art (#31) — 열린 경로, 시작점 고정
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
 * 고랑 띠 셰이더: 정점마다 경로 가운데 + 옆 방향(aPerp)·쪽(aSide). 반폭 = max(설정 반폭, 거리 × screenHalf) →
 * 부감에서도 몇 px 선 하나로 남음. aS(누적 길이) > 판 길이면 버림. 가운데 = 속흙(짙음), 가장자리 = 파 올린 흙(밝음),
 * 막 판 자리 = 젖은 흙빛. 안개는 fogK만큼만 받음 (먼 데서도 선이 읽히게)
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
      float m09e = smoothstep(0.45, 0.8, abs(vSide)) * vNear;
      vec3 m09c = mix(${col(TS.trench)}, ${col(TS.berm)}, m09e);
      m09c = mix(m09c, ${col(TS.fresh)}, (1.0 - m09e) * exp(-vCut / ${f(TS.freshLen)}));
      diffuseColor.rgb *= m09c;`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * ${f(TS.fogK)});
      #endif`);
}

/**
 * 마당 중심(월드 원점)에서 먼 정도로 색을 안개색에 녹이거나(alpha=false) 투명하게(alpha=true).
 * onBeforeCompile 안에서 부른다. world 바깥 땅이 같은 반지름에서 안개색으로 바뀌는 것과 맞춤
 */
function yardFade(sh, r0, r1, alpha) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      varying float vYardR;`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      vYardR = length((modelMatrix * vec4(transformed, 1.0)).xz);`);
  const k = `smoothstep(${r0.toFixed(1)}, ${r1.toFixed(1)}, vYardR)`;
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vYardR;`)
    .replace('#include <fog_fragment>', alpha
      ? `gl_FragColor.a *= 1.0 - ${k};
        #include <fog_fragment>`
      : `#ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ${k});
        #endif
        #include <fog_fragment>`);
}
