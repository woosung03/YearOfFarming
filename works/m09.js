// 9월 · 고뇌 — 광활한 대지에 혼자 농사짓는 기분. 설계 = .claude/skills/design-works/m09.md (§배치 2 퀄업)
// 주 fBm(#06): 대지 높이 = 옥타브 합. 부채꼴 + 160 m 너머까지 낮게 출렁이고, 고랑 둔덕이 그 위를 따라 휨 (작품 자체 메시).
// 보조 Flow Field(#01): 같은 fBm 높이의 회전(등고선 방향) + 바람 → 벡터장. 마른 풀 결 수천 줄이 그 위를 흐름 (셰이더, CPU 0).
// 보조 Poisson Disk(#20): 클릭마다 허수아비에서 번져 나가는 Bridson 한 걸음 → 최소 간격을 지키는 다음 자리에 씨 한 알.
// FIELD 진입 → 카메라가 천천히 물러남(ctx.view). 10알이면 도장. "심은 칸 n / 끝없음".
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  const P = W.plant;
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

  // ---------- 씨 (Poisson Disk: Bridson 한 걸음씩) ----------
  const sampler = new PoissonSampler({
    minDist: P.minDist,
    bounds: { minX: sx - P.range, maxX: sx + P.range, minZ: sz - P.range, maxZ: sz + P.range },
    contains: (x, z) => ctx.sector.contains(x, z) && Math.abs(x) < halfAt(z) - 1 && Math.hypot(x - sx, z - sz) <= P.range,
    seed: P.seed,
  });
  sampler.add(sx, sz);                     // 허수아비 자리 = 첫 점 (씨는 허수아비에서 minDist 이상)
  const active = [0];                      // Bridson 활성 목록
  const prand = rng(P.seed + 1);
  /** 활성 점 하나의 고리 [r, 2r]에서 자리 찾기. 심는 줄 = 가장 가까운 둔덕 꼭대기 (간격 검사도 그 자리로) */
  function nextSpot() {
    while (active.length) {
      const ai = Math.floor(prand() * active.length);
      const p = active[ai];
      const px = sampler.points[p * 2], pz = sampler.points[p * 2 + 1];
      for (let t = 0; t < P.tries; t++) {
        const a = prand() * Math.PI * 2;
        const d = P.minDist * (1 + prand());
        const x = px + Math.cos(a) * d;
        const z = ridgeZ(pz + Math.sin(a) * d);
        if (sampler.fits(x, z)) { active.push(sampler.add(x, z)); return [x, z]; }
      }
      active[ai] = active[active.length - 1];
      active.pop();
    }
    return null;
  }

  const mkIM = (geo, color, name) => {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), P.max);
    im.count = 0;
    im.frustumCulled = false;
    im.castShadow = true;
    im.name = name;
    group.add(im);
    return im;
  };
  const clods = mkIM(new THREE.SphereGeometry(P.clodR, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), P.clod, 'm09_clods');
  const seeds = mkIM(new THREE.SphereGeometry(0.05, 8, 6).scale(1, 0.75, 1.3), P.seedColor, 'm09_seeds');
  const sprouts = mkIM(sproutGeo(THREE), P.sprout, 'm09_sprouts');
  clods.castShadow = false;
  clods.receiveShadow = true;

  const m4 = new THREE.Matrix4();
  const anims = [];   // { i, t, x, y, z }
  let planted = 0;

  function setPlant(a) {
    const tDrop = Math.min(1, a.t / P.dropDur);
    const tGrow = smooth((a.t - P.dropDur) / P.growDur);
    const tClod = smooth(a.t / P.dropDur);
    m4.makeScale(tClod, tClod, tClod).setPosition(a.x, a.y - 0.02, a.z);
    clods.setMatrixAt(a.i, m4);
    m4.makeTranslation(a.x, a.y + P.clodR * 0.4 + (1 - tDrop * tDrop) * P.dropH, a.z);
    seeds.setMatrixAt(a.i, m4);
    const s = Math.max(1e-3, tGrow) * P.sproutScale;
    m4.makeScale(s, s, s).setPosition(a.x, a.y + P.clodR * 0.3, a.z);
    sprouts.setMatrixAt(a.i, m4);
  }
  const commitPlants = () => {
    for (const im of [clods, seeds, sprouts]) im.instanceMatrix.needsUpdate = true;
  };

  function plant() {
    planted++;
    ctx.ui.setHint(`심은 칸 ${planted} / 끝없음`);
    if (planted === P.stampAt) ctx.ui.stamp();
    const i = clods.count;
    if (i >= P.max) return;                // 보이는 것은 여기까지, 카운터는 계속
    const spot = nextSpot();
    if (!spot) return;                     // 허수아비 둘레가 다 찼으면 셈만
    const a = { i, t: 0, x: spot[0], y: heightAt(spot[0], spot[1]), z: spot[1] };
    clods.count = seeds.count = sprouts.count = i + 1;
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
      if (state === 'idle') return;                       // 멀리서는 멈춤 (유니폼도 그대로)
      flowT.value += dt * (state === 'field' ? 1 : FL.focusRate);
      swayT += dt;
      scarecrow.rotation.z = Math.sin(swayT * 0.9) * W.sway;
      if (viewIn > 0 && state === 'field') {
        viewIn -= dt;
        if (viewIn <= 0) {
          const v = W.view;
          ctx.view({ target: [sx + v.target[0], v.target[1], sz + v.target[2]], distance: v.distance, height: v.height, dur: v.dur });
        }
      }
      if (anims.length) {
        for (let k = anims.length - 1; k >= 0; k--) {
          const a = anims[k];
          a.t += dt;
          setPlant(a);
          if (a.t >= P.dropDur + P.growDur) anims.splice(k, 1);
        }
        commitPlants();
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
      commitPlants();
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) plant();
    },
    dispose() { disposeTree(group); },
  };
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

/** 작은 싹: 줄기 + 잎 두 장 (높이 ~0.2 m, 인스턴스가 키움) */
function sproutGeo(THREE) {
  const stem = new THREE.CylinderGeometry(0.01, 0.015, 0.17, 5).translate(0, 0.085, 0);
  const leaf = (sx) => new THREE.SphereGeometry(0.06, 6, 4)
    .scale(1, 0.25, 0.55).rotateZ(sx * 0.5).translate(sx * 0.05, 0.17, 0);
  return mergeGeometries([stem, leaf(1), leaf(-1)]);
}
