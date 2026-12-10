// 9월 고뇌 — 혼자 짓는 넓은 농사 (배치 6 2단계 wt-b · 피드백 1라운드). SoT = design-works/m09.md §C안 무대 · §배치 6 구현 · §피드백 1라운드
// 그 달 땅(9월: 출렁이는 대지 waves + 마른 황금 풀) 한가운데 새싹 이랑 밭. 알고리즘 = TSP Art(#31) 하나:
// 땅 전체 원판에 흩은 점(Poisson)을 밭 가운데(0번)에서 시작해 한 번씩만 지나는 한붓 경로(가까운 점 잇기 + 2-opt)로 미리 계산
// → 그 경로가 땅의 균열. 클릭마다 황폐 한 단계 — 균열이 경로를 따라 길어지고 넓어짐 · 이랑 새싹이 마름 → 쓰러짐 → 사라짐 ·
// 땅 색이 바램(물을 안 줘서) · 카메라가 한 단계 물러남 → 10단계 = 황폐한 땅 전체에 한붓 균열 → 도장.
// 바람결 선(Flow Field) = 분위기(카드에 안 씀). 허수아비는 피드백 1라운드(사용자 2026-12-10)에서 삭제.
// 피드백 2라운드(사용자 2026-12-10): 착지 = 6월 끝(푸른 나무·여름 밭 — 땅색·하늘·안개는 공용 buildStage intro) → 약 5 s에
// 나무가 흐려져 사라지고 새싹 이랑이 돋음 · 둘레 풀·먼 나무가 9월 색으로 → 그다음 클릭 메마름(그대로). 변화 중 클릭은 무시.
// 재사용 원천 = works/m09.js (Flow Field 유선 셰이더 · 한붓 균열 = stages/m09/fx.js — 10월 착지도 같이 씀) · 새싹 = 3월 새싹 모델(m03_sprout, _tree.js loadSeed).
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m09.js (ctx.config.stages[9])
import { buildStage } from './_stage.js';
import {
  loadSeed, treeSkeleton, treeAt, mergeBranches, mergeClumps, leafClumpGeometry, barkMaterial, patchClumpNormal,
  fieldSpots, fieldMatrices,
} from './_tree.js';
import { mulberry32 } from '../src/algo/noise.js';
import { buildCrack, patchFromTint, sub01 } from './m09/fx.js';

export const month = 9;
export const assets = ['models/m03_seed.glb'];

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth01 = (k) => { const x = clamp01(k); return x * x * (3 - 2 * x); };
const fx = (v) => Number(v).toFixed(5);
const glslColor = (THREE, hex) => { const c = new THREE.Color(hex); return `vec3(${fx(c.r)}, ${fx(c.g)}, ${fx(c.b)})`; };

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const DR = S.dry, FD = S.fade, SP = S.sprouts, CK = S.crack, RT = S.retreat, FL = S.flow, IN = S.intro;

  // ---------- 땅 = 공용 9월 땅 (waves) 하나. 착지 = 6월 끝 → 이 달 (intro: 땅색·하늘·안개는 공용이 섞음) ----------
  const st = buildStage(ctx, { land: { ...S.land }, light: { ...S.sun }, intro: { ...IN.stage } });
  const { scene, land, intro } = st;
  const H = land.heightAt;
  const LM = ctx.config.land.months, FROM = LM[intro.from] || LM[6], NOW = LM[ctx.month];
  const fromU = { value: 1 };                                      // 1 = 앞 달(6월) 색 → 0 = 이 달

  // ---------- 메마름 (0..1) — 땅·풀·새싹·균열이 같은 값 하나를 봄 ----------
  const dryU = { value: 0 };

  // 땅 색 바램: 공용 땅 재질에 셰이더 고리만 담 (공용 _land.js 수정 없음). 회색빛 먼지색 쪽으로, 멀수록 조금 덜
  patchFade(land.mesh.material, 'm09-fade-land', FD.amount, 0);
  const grass = scene.getObjectByName('stage_tufts_0');           // 둘레 마른 황금 풀 (ring 층) — 바래고 주저앉음
  if (grass) patchFade(grass.material, 'm09-fade-grass', FD.grassAmount, FD.grassFlat);
  // 둘레 풀·먼 나무 왕관: 6월 초록 → 9월 황금 (그루마다 흔들림은 그대로, 색조만)
  const ringOf = (M) => (M.tufts || []).find((t) => t.mode === 'ring')?.colors;
  if (grass && ringOf(FROM)) patchFromTint(THREE, grass.material, { fromColors: ringOf(FROM), toColors: ringOf(NOW), uFrom: fromU, key: 'm09-from-grass' });
  if (FROM.trees && NOW.trees) {
    patchFromTint(THREE, scene.getObjectByName('stage_tree_crowns')?.material, { fromColors: FROM.trees.crowns, toColors: NOW.trees.crowns, uFrom: fromU, key: 'm09-from-crowns' });
  }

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
    const prevKey = mat.customProgramCacheKey.bind(mat);   // 공용 땅 재질의 앞 고리(이전 달 색 섞기 '|from')를 이어 감
    mat.customProgramCacheKey = () => `${prevKey()}|${key}`;
    mat.needsUpdate = true;
  }

  // ---------- 밭 새싹 (3월 새싹 모델 stage2를 굳혀 InstancedMesh 1개) — 마름 → 쓰러짐 → 사라짐은 셰이더가 dryU 하나로 ----------
  //   착지 변화: riseU 0 → 1 동안 밭 가운데부터 땅에서 돋아남 (aOff 차례 그대로)
  const riseU = { value: 0 };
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
      sh.uniforms.uM09Rise = riseU;
      const head = `
        uniform float uM09Dry;
        uniform float uM09Rise;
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
          float m09r = smoothstep(0.0, 1.0, clamp((uM09Rise - aOff / ${fx(1 - SP.span)} * ${fx(IN.sproutStagger)}) / ${fx(1 - IN.sproutStagger)}, 0.0, 1.0));
          transformed *= max(m09r, 0.0001);                           // 돋아남 (착지 변화)
          float m09hy = clamp(transformed.y / (${fx(top)} * max(m09r, 0.0001)), 0.0, 1.0);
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

  // ---------- 6월 끝 대역: 푸른 나무 (착지 변화 동안만 — 6월과 같은 한 그루 골격 stages[4].oneTree 템플릿, InstancedMesh 가지 1 + 잎 뭉치 1) ----------
  //   밭 작은 나무가 큰 나무 높이까지 자란 모습(사용자 2026-12-10) + 가운데 큰 나무 한 그루. 진짜 투명도로 흐려지며 잎이 9월 마른 색으로 바램,
  //   그림자는 깊이 재질 디더로 함께 옅어짐. 변화가 끝나면 visible = false (그 뒤 비용 0)
  const summer = buildSummerTrees(IN.trees);
  summer.meshes.forEach((m) => scene.add(m));

  function buildSummerTrees(TT) {
    const OT = ctx.config.stages[4].oneTree, TC = ctx.config.tree;
    const fadeU = { value: 0 };
    const skel = treeSkeleton(OT);
    const segs = treeAt(skel, { ...OT, scale: 1, lean: TT.lean, leanAz: 0, age: TT.age });
    const r = mulberry32(TT.seed);
    const barkGeo = mergeBranches(THREE, segs, { radial: (sg) => (sg.depth >= 3 ? TT.twigRadial : TT.radial), minR: TT.minR, extend: TT.extend });
    const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry);
    const items = [];
    for (const sg of segs) {
      if (sg.depth < 2 || !(sg.end || r() < TT.clumps.along)) continue;
      const sz = TT.clumps.size[0] + r() * (TT.clumps.size[1] - TT.clumps.size[0]);
      const k = sg.end ? 1 : 0.4 + r() * 0.5;
      items.push({
        pos: [sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k + sz * 0.25, sg.a[2] + (sg.b[2] - sg.a[2]) * k],
        size: sz, rot: [(r() - 0.5) * 0.8, r() * Math.PI * 2, 0], scale: [sz, sz * 0.8, sz],
        color: new THREE.Color().copy(fresh).lerp(dry, r() * TT.clumps.tint),
      });
    }
    const clumpGeo = leafClumpGeometry(THREE, { leaves: TT.clumps.leaves, cols: 4, rows: 2, fold: 0.4, seed: 63 });
    const leafGeo = mergeClumps(THREE, clumpGeo, items);
    clumpGeo.dispose();
    // 자리: 9월 땅 이랑 꼭대기 (대표 구도 카메라 → 밭 가운데 부채꼴은 비움) + 큰 나무 한 그루
    const C = S.camera;
    const spots = fieldSpots(land, {
      count: TT.count, seed: TT.seed, rMin: TT.rMin, rMax: TT.rMax, minDist: TT.minDist, maskMin: TT.maskMin,
      view: { ...TT.view, from: [C.position[0], C.position[2]], to: [C.target[0], C.target[2]] },
    });
    const mats = fieldMatrices(THREE, spots, { scale: TT.scale, tilt: TT.tilt, sink: TT.sink, seed: TT.seed + 1 });
    mats.push(new THREE.Matrix4().compose(
      new THREE.Vector3(TT.heroAt[0], H(TT.heroAt[0], TT.heroAt[1]) - TT.sink, TT.heroAt[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.4), new THREE.Vector3().setScalar(TT.hero),
    ));
    const bleach = (mat, isClump) => {
      mat.transparent = true;
      mat.onBeforeCompile = (sh) => {
        if (isClump) patchClumpNormal(sh);
        sh.uniforms.uM09Fade = fadeU;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uM09Fade;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor(THREE, TT.bleach)} * (0.7 + 0.3 * dot(diffuseColor.rgb, vec3(0.333))), ${fx(TT.bleachAmt)} * uM09Fade);`);
      };
      mat.customProgramCacheKey = () => `m09-summer-${isClump ? 'clump' : 'bark'}`;
      return mat;
    };
    const depthMat = (kind) => {   // 그림자: 화면 디더로 옅어짐 (그림자 맵 PCF가 번져서 점무늬로 안 보임)
      const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uM09Fade = fadeU;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uM09Fade;')
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) < uM09Fade) discard;`);
      };
      m.customProgramCacheKey = () => `m09-summer-depth-${kind}`;
      return m;
    };
    const barkM = bleach(barkMaterial(THREE, TC, 'fresh'), false);
    const leafM = bleach(new THREE.MeshStandardMaterial({
      name: 'm09_summer_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
    }), true);
    const extra = [];
    const meshes = [[barkGeo, barkM, 'm09_summer_trees'], [leafGeo, leafM, 'm09_summer_clumps']].map(([g, m, name]) => {
      const im = new THREE.InstancedMesh(g, m, mats.length);
      im.name = name;
      im.castShadow = im.receiveShadow = true;
      im.raycast = () => {};
      im.customDepthMaterial = depthMat(name);
      extra.push(im.customDepthMaterial);
      const c = new THREE.Color();
      mats.forEach((mm, i) => {
        im.setMatrixAt(i, mm);
        im.setColorAt(i, c.setScalar(1 + (r() - 0.5) * 2 * TT.jitter));
      });
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      return im;
    });
    return {
      meshes, extra,
      set(f) {
        fadeU.value = f;
        barkM.opacity = leafM.opacity = 1 - f;
        const on = f < 1;
        meshes.forEach((m) => { m.visible = on; });
      },
    };
  }

  // ---------- TSP Art (#31): 땅 전체 원판의 점 → 밭 가운데(0번)에서 시작하는 한붓 경로 = 땅의 균열 (stages/m09/fx.js — 10월 착지도 같은 균열) ----------
  const { mesh: crack, openU, total } = buildCrack(THREE, { H, fieldR: land.fieldR, CK, widthU: dryU });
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

  // ---------- 착지 변화 (k 0 = 6월 끝 → 1 = 이 달). 땅색·하늘·안개는 공용 intro가, 나머지는 여기서 ----------
  const flowOpacity = flow.lines.material.opacity;
  function applyIntro(k) {
    fromU.value = 1 - k;
    summer.set(sub01(k, IN.treesFade));
    riseU.value = sub01(k, IN.sprouts);
    flow.lines.material.opacity = flowOpacity * sub01(k, IN.flow);
    flow.lines.visible = flow.lines.material.opacity > 0;
    openU.value = CK.start * sub01(k, IN.crack);
    crack.visible = openU.value > 0;
  }
  applyIntro(0);
  let introShown = false;          // 변화가 끝난 뒤 마지막 값을 한 번 적용했는지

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
    intro,
    onEnter() { intro.start(); },
    update(dt, t) {
      const end = ctx.perf.time('m09');
      flow.time.value = t;
      if (!introShown) {
        intro.update(dt);
        applyIntro(intro.k);
        introShown = intro.done;
      }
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
      if (ev.button !== 0 || !intro.done) return;   // 착지 변화 중 클릭은 무시 (변화를 끝까지 보게)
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
      summer.extra.forEach((m) => m.dispose());   // 그림자 깊이 재질 (장면 추적기가 못 봄)
      st.dispose();
    },
  };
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
