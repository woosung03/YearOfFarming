// 9월 고뇌 — 혼자 짓는 넓은 농사 (배치 6 2단계 wt-b · 피드백 1라운드). SoT = design-works/m09.md §C안 무대 · §배치 6 구현 · §피드백 1라운드
// 그 달 땅(9월: 출렁이는 대지 waves + 마른 황금 풀) 한가운데 새싹 이랑 밭. 알고리즘 = TSP Art(#31) 하나:
// 땅 전체 원판에 흩은 점(Poisson)을 밭 가운데(0번)에서 시작해 한 번씩만 지나는 한붓 경로(가까운 점 잇기 + 2-opt)로 미리 계산
// → 그 경로가 땅의 균열. 클릭마다 황폐 한 단계 — 균열이 경로를 따라 길어지고 넓어짐 · 이랑 새싹이 마름 → 쓰러짐 → 사라짐 ·
// 땅 색이 바램(물을 안 줘서) · 카메라가 한 단계 물러남 → 10단계 = 황폐한 땅 전체에 한붓 균열 → 도장.
// 바람결 선(Flow Field) = 분위기(카드에 안 씀). 허수아비는 피드백 1라운드(사용자 2026-12-10)에서 삭제.
// 피드백 2·3라운드(사용자 2026-12-10): 착지 = 6월 끝(6월 배치 — 밭 가운데 큰 나무 + 밭 작은 나무 · 여름 밭, 땅색·하늘·안개색은 공용
// buildStage intro) → 9 s에 단계로 하나씩: 잎이 갈색 → 떨어짐 → 나무가 꼭대기부터 먼지로 부서짐(배치 12) → 지평선이 멀어짐 → 새싹 이랑이 돋음 →
// 그다음 클릭 메마름(그대로). 변화 중 클릭 = skip.
// 재사용 원천 = works/m09.js (Flow Field 유선 셰이더 · 한붓 균열 = stages/m09/fx.js — 10월 착지도 같이 씀) · 새싹 = 3월 새싹 모델(m03_sprout, _tree.js loadSeed).
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m09.js (ctx.config.stages[9])
import { buildStage } from './_stage.js';
import {
  loadSeed, treeSkeleton, treeAt, mergeBranches, mergeClumps, leafClumpGeometry, barkMaterial, patchClumpNormal,
  fieldSpots, fieldMatrices,
} from './_tree.js';
import { mulberry32 } from '../src/algo/noise.js';
import { buildCrack, crackBurst, soilSpray, patchFromTint, sub01 } from './m09/fx.js';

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
  const SW = SP.wind || { amp: 0, speed: 0, wave: 0, gust: 0, dryAmp: 1, flutter: 0 };

  // ---------- 땅 = 공용 9월 땅 (waves) 하나. 착지 = 6월 끝 → 이 달 (intro: 땅색·하늘·안개는 공용이 섞음) ----------
  const st = buildStage(ctx, { land: { ...S.land }, light: { ...S.sun }, intro: { ...IN.stage } });
  const { scene, land, intro } = st;
  const H = land.heightAt;
  const LM = ctx.config.land.months, FROM = LM[intro.from] || LM[6], NOW = LM[ctx.month];
  const fromU = { value: 1 };                                      // 1 = 앞 달(6월) 색 → 0 = 이 달

  // ---------- 메마름 (0..1) — 땅·풀·새싹·균열이 같은 값 하나를 봄 ----------
  const dryU = { value: 0 };

  // ---------- TSP Art (#31): 땅 전체 원판의 점 → 밭 가운데(0번)에서 시작하는 한붓 경로 = 땅의 균열 (stages/m09/fx.js — 10월 착지도 같은 균열) ----------
  //   배치 7 b1: 첫 구간이 카메라 쪽(CK.aim) · 해 쪽 입술 밝게(키 빛 방향) · 마른 후광 = 땅 셰이더가 거리장으로 (아래 patchFade)
  const { mesh: crack, openU, total, headAt, haloField } = buildCrack(THREE, { H, fieldR: land.fieldR, CK, widthU: dryU, sun: st.lights.key.position });
  scene.add(crack);
  const openAt = (k) => CK.start + (total - CK.start) * Math.pow(k, CK.grow);   // 메마름 k(0..1) → 갈라진 길이
  // 마른 후광 세기: amount × scale (절반 확정 2026-12-12). ?halo=now|half|off (또는 globalThis.__yofHalo9)면 presets 배율로 바꿔 봄
  const haloMode = globalThis.__yofHalo9 ?? (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('halo') : null);
  const haloK = CK.halo.presets?.[haloMode] ?? CK.halo.scale ?? 1;
  const HL = { ...CK.halo, amount: CK.halo.amount * haloK };
  const halo = haloField(HL.res, HL.w[1] + 0.2);

  // 땅 색 바램: 공용 땅 재질에 셰이더 고리만 담 (공용 _land.js 수정 없음). 회색빛 먼지색 쪽으로, 멀수록 조금 덜
  patchFade(land.mesh.material, 'm09-fade-land', FD.amount, 0, halo);
  const grass = scene.getObjectByName('stage_tufts_0');           // 둘레 마른 황금 풀 (ring 층) — 바래고 주저앉음
  if (grass) patchFade(grass.material, 'm09-fade-grass', FD.grassAmount, FD.grassFlat);
  // 둘레 풀·먼 나무 왕관: 6월 초록 → 9월 황금 (그루마다 흔들림은 그대로, 색조만)
  const ringOf = (M) => (M.tufts || []).find((t) => t.mode === 'ring')?.colors;
  if (grass && ringOf(FROM)) patchFromTint(THREE, grass.material, { fromColors: ringOf(FROM), toColors: ringOf(NOW), uFrom: fromU, key: 'm09-from-grass' });
  if (FROM.trees && NOW.trees) {
    patchFromTint(THREE, scene.getObjectByName('stage_tree_crowns')?.material, { fromColors: FROM.trees.crowns, toColors: NOW.trees.crowns, uFrom: fromU, key: 'm09-from-crowns' });
  }

  function patchFade(mat, key, amount, flat, hf = null) {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      sh.uniforms.uM09Dry = dryU;
      if (hf) { sh.uniforms.uM09Halo = { value: hf.texture }; sh.uniforms.uM09Open = openU; }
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
          ${hf ? 'uniform sampler2D uM09Halo;\nuniform float uM09Open;' : ''}
          varying vec2 vM09XZ;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${hf ? `
          // 마른 후광 (배치 7 b1): 갈라진 데(누적 길이 s ≤ 갈라진 길이)에서 HL.w m 안 땅이 먼저 바램 — 머리 쪽 tip m 동안 차오름
          vec2 m09hs = texture(uM09Halo, vM09XZ / ${fx(2 * hf.R)} + 0.5).rg;
          float m09hw = mix(${fx(HL.w[0])}, ${fx(HL.w[1])}, uM09Dry);
          float m09ho = 1.0 - smoothstep(uM09Open - ${fx(HL.tip)}, uM09Open + 0.2, m09hs.x);
          float m09h = m09ho * (1.0 - smoothstep(m09hw * ${fx(HL.core)}, m09hw, m09hs.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor(THREE, HL.color)}, m09h * ${fx(HL.amount)} * (1.0 - ${fx(HL.endFade)} * uM09Dry));` : ''}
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
  const windT = { value: 0 };                                     // 배치 8: 새싹 바람 (시간)
  const sproutExtra = [];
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
    im.receiveShadow = true;            // 그림자 = 아래 깊이 재질 (SP.shadow — 배치 7 b1)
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
    // 정점 고리 (본 재질 + 그림자 깊이 재질이 같이 씀 — 배치 7 b1: 새싹 그림자). 깊이 재질엔 beginnormal이 없어서 변수는 begin_vertex 앞에서
    const head = `
      uniform float uM09Dry;
      uniform float uM09Rise;
      uniform float uM09T;
      attribute float aOff;
      varying float vW;
      varying float vF;
      float m09p() { return clamp((uM09Dry - aOff) / ${fx(SP.span)}, 0.0, 1.0); }
      vec3 m09fall(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }`;
    const vars = `
      float m09pp = m09p();
      float m09w = smoothstep(0.0, ${fx(SP.wither)}, m09pp);
      float m09fa = smoothstep(${fx(SP.wither)}, ${fx(SP.fall)}, m09pp);
      float m09g = smoothstep(${fx(SP.fall)}, 1.0, m09pp);`;
    const body = `
      float m09r = smoothstep(0.0, 1.0, clamp((uM09Rise - aOff / ${fx(1 - SP.span)} * ${fx(IN.sproutStagger)}) / ${fx(1 - IN.sproutStagger)}, 0.0, 1.0));
      transformed *= max(m09r, 0.0001);                           // 돋아남 (착지 변화)
      float m09hy = clamp(transformed.y / (${fx(top)} * max(m09r, 0.0001)), 0.0, 1.0);
      transformed.y *= 1.0 - 0.25 * m09w * m09hy;                 // 처짐
      transformed.xz *= 1.0 + 0.18 * m09w * m09hy;
      {   // 배치 8 바람 (바람결 선과 같은 방향): 돌풍 물결이 밭을 건너감 — 월드 방향 흔들림을 인스턴스 좌표로 (인스턴스 = 회전 × 배율)
        vec3 m09ip = vec3(instanceMatrix[3]);
        float m09ph = uM09T * ${fx(SW.speed)} - dot(m09ip.xz, vec2(${fx(Math.cos(FL.windAngle))}, ${fx(Math.sin(FL.windAngle))})) * ${fx(SW.wave)};
        float m09gu = 1.0 + ${fx(SW.gust)} * sin(m09ph * 0.37 + 1.3);
        float m09sw = (0.55 + 0.45 * sin(m09ph)) * m09gu + ${fx(SW.flutter)} * sin(uM09T * 7.3 + aOff * 41.0) * m09w;
        float m09am = ${fx(SW.amp)} * mix(1.0, ${fx(SW.dryAmp)}, m09w) * (1.0 - m09fa) * m09hy * m09hy;
        vec3 m09wl = transpose(mat3(instanceMatrix)) * vec3(${fx(Math.cos(FL.windAngle))}, 0.0, ${fx(Math.sin(FL.windAngle))});
        transformed += m09wl / max(dot(m09wl, m09wl), 1e-6) * m09sw * m09am;
      }
      transformed = m09fall(transformed, m09fa * ${fx(SP.fallAngle)});   // 쓰러짐 (포기마다 방향 = 인스턴스 회전)
      transformed *= max(1.0 - m09g, 0.0001);                     // 가라앉아 사라짐
      transformed.y -= 0.04 * m09g;
      vW = m09w; vF = m09fa;`;
    const uni = (sh) => { sh.uniforms.uM09Dry = dryU; sh.uniforms.uM09Rise = riseU; sh.uniforms.uM09T = windT; };
    mat.onBeforeCompile = (sh) => {
      uni(sh);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>${head}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${vars}
          objectNormal = m09fall(objectNormal, m09fa * ${fx(SP.fallAngle)});`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${body}`);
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
    if (SP.shadow) {                    // 긴 저녁 그림자 — 깊이 재질도 같은 돋아남·마름·쓰러짐 (장면 추적기가 못 봄 → dispose 직접)
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      dm.onBeforeCompile = (sh) => {
        uni(sh);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>${head}`)
          .replace('#include <begin_vertex>', `${vars}
          #include <begin_vertex>${body}`);
      };
      dm.customProgramCacheKey = () => 'm09-sprouts-depth';
      im.customDepthMaterial = dm;
      im.castShadow = true;
      sproutExtra.push(dm);
    }
    mat.customProgramCacheKey = () => 'm09-sprouts';
    return im;
  }

  // ---------- 6월 끝 대역 (착지 변화 동안만 — 피드백 3라운드, 사용자 2026-12-10 ★): 6월 배치 그대로 = 밭 가운데 큰 나무 하나 + 밭 작은 나무들 ----------
  //   자리·키 = 6월 수치(stages[6].fieldTrees · tree · camera)를 그대로 읽음 → 6월 끝이 바뀌면 따라감. 골격 = stages[4].oneTree 템플릿,
  //   InstancedMesh 가지 1 + 잎 뭉치 1 (큰 나무 = 같은 템플릿 확대). 단계(셰이더 유니폼 셋): 잎이 갈색으로 → 잎이 한 장씩 떨어짐
  //   → 앙상한 나무가 꼭대기부터 먼지로 부서짐(작은 나무 먼저, 큰 나무 마지막 — 배치 12, 가라앉음 대신) + 경계에서 먼지 (CPU Points).
  //   그림자도 같은 식(깊이 재질). 끝나면 visible = false (그 뒤 비용 0)
  const summer = buildSummerTrees(IN.trees);
  summer.meshes.forEach((m) => scene.add(m));
  scene.add(summer.dust.points);

  function buildSummerTrees(TT) {
    const OT = ctx.config.stages[4].oneTree, TC = ctx.config.tree;
    const S6 = ctx.config.stages[6], FT = S6.fieldTrees, C6 = S6.camera;
    const U = { uM09Brown: { value: 0 }, uM09Fall: { value: 0 }, uM09Sink: { value: 0 } };
    const skel = treeSkeleton(OT);
    const segs = treeAt(skel, { ...OT, scale: 1, lean: FT.lean, leanAz: 0, age: FT.age[1] });
    const r = mulberry32(TT.seed);
    const barkGeo = mergeBranches(THREE, segs, { radial: (sg) => (sg.depth >= 3 ? TT.twigRadial : TT.radial), minR: FT.minR, extend: FT.extend });
    const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry);
    const items = [];
    let lumSum = 0;
    for (const sg of segs) {
      if (sg.depth < 2 || !(sg.end || r() < TT.along)) continue;
      const sz = FT.clumps.size[0] + r() * (FT.clumps.size[1] - FT.clumps.size[0]);
      const k = sg.end ? 1 : 0.4 + r() * 0.5;
      const color = new THREE.Color().copy(fresh).lerp(dry, r() * TT.tint);
      lumSum += color.r * 0.299 + color.g * 0.587 + color.b * 0.114;
      items.push({
        pos: [sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k + sz * 0.25, sg.a[2] + (sg.b[2] - sg.a[2]) * k],
        size: sz, rot: [(r() - 0.5) * 0.8, r() * Math.PI * 2, 0], scale: [sz, sz * 0.8, sz], color,
      });
    }
    const clumpGeo = leafClumpGeometry(THREE, { leaves: FT.clumps.leaves, cols: 4, rows: 2, fold: 0.4, seed: 63 });
    const perLeaf = clumpGeo.attributes.position.count / FT.clumps.leaves;   // 잎 한 장 = 연속 정점 (leafClumpGeometry)
    const leafGeo = mergeClumps(THREE, clumpGeo, items);
    clumpGeo.dispose();
    {   // 잎 한 장마다 가운데 + 난수 (떨어지는 차례·흔들림)
      const P = leafGeo.attributes.position.array, nv = P.length / 3;
      const fall = new Float32Array(nv * 4);
      const fr = mulberry32(TT.seed + 5);
      for (let v0 = 0; v0 < nv; v0 += perLeaf) {
        let cx = 0, cy = 0, cz = 0;
        for (let v = v0; v < v0 + perLeaf; v++) { cx += P[v * 3]; cy += P[v * 3 + 1]; cz += P[v * 3 + 2]; }
        const w = fr();
        for (let v = v0; v < v0 + perLeaf; v++) fall.set([cx / perLeaf, cy / perLeaf, cz / perLeaf, w], v * 4);
      }
      leafGeo.setAttribute('aM09Leaf', new THREE.BufferAttribute(fall, 4));
    }
    const refLum = (lumSum / Math.max(1, items.length)) * TT.ao;
    // 자리: 6월 무대와 같은 식 (6월 대표 구도 카메라 → 주인공 부채꼴 비움) — 땅 높이만 9월 땅 + 밭 가운데 큰 나무 (마지막에 가라앉음)
    const spots = fieldSpots(land, {
      count: FT.count, seed: FT.seed, rMin: FT.rMin, rMax: FT.rMax, minDist: FT.minDist, maskMin: FT.maskMin,
      view: { ...FT.view, from: [C6.position[0], C6.position[2]], to: [C6.target[0], C6.target[2]] },
    });
    const mats = fieldMatrices(THREE, spots, { scale: FT.scale.map((v) => v * FT.grow), tilt: FT.tilt, sink: FT.sink, seed: FT.seed + 1 });
    mats.push(new THREE.Matrix4().compose(
      new THREE.Vector3(0, H(0, 0) - S6.tree.sink, 0),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), S6.tree.leanAz), new THREE.Vector3().setScalar(S6.tree.scale * TT.hero),
    ));
    const sk = TT.crumble;
    const lagA = new Float32Array(mats.length);
    for (let i = 0; i < mats.length; i++) lagA[i] = i === mats.length - 1 ? 1 - sk.span : r() * (1 - sk.span) * sk.smallMax;
    barkGeo.setAttribute('aM09Lag', new THREE.InstancedBufferAttribute(lagA.slice(), 1));
    leafGeo.setAttribute('aM09Lag', new THREE.InstancedBufferAttribute(lagA.slice(), 1));
    barkGeo.computeBoundingBox();
    const topH = Math.max(1e-3, barkGeo.boundingBox.max.y);       // 템플릿 키 (높이 비율 1 = 꼭대기 가지)
    const dust = buildDust(IN.dust, segs, items, mats, lagA, topH, sk, TT.fall);

    const LF = TT.fall;
    const vert = (isClump) => `
      { ${isClump ? `
        float m09fr = aM09Leaf.w;
        float m09fp = smoothstep(0.0, 1.0, clamp((uM09Fall - m09fr * ${fx(LF.stagger)}) / ${fx(1 - LF.stagger)}, 0.0, 1.0));
        vec3 m09rel = transformed - aM09Leaf.xyz;
        float m09a = m09fp * (${fx(LF.spin)} + m09fr * ${fx(LF.spin)});
        float m09c = cos(m09a), m09s = sin(m09a);
        m09rel = vec3(m09rel.x * m09c - m09rel.y * m09s, m09rel.x * m09s + m09rel.y * m09c, m09rel.z);   // 뒤집히며
        m09rel = vec3(m09rel.x, m09rel.y * m09c - m09rel.z * m09s, m09rel.y * m09s + m09rel.z * m09c);
        m09rel.y *= 1.0 - 0.85 * smoothstep(0.85, 1.0, m09fp);                                        // 땅에 내려앉아 납작
        m09rel *= 1.0 - ${fx(LF.shrink)} * m09fp;                                                      // 마르며 오그라듦
        float m09sw = sin(m09fp * 3.1416) * ${fx(LF.sway)};
        vec3 m09c0 = vec3(aM09Leaf.x * (1.0 + ${fx(LF.spread)} * m09fp) + sin(m09fp * 9.0 + m09fr * 6.2832) * m09sw,
                          mix(aM09Leaf.y, ${fx(LF.ground)}, m09fp),
                          aM09Leaf.z * (1.0 + ${fx(LF.spread)} * m09fp) + cos(m09fp * 7.0 + m09fr * 6.2832) * m09sw);
        transformed = m09c0 + m09rel;` : ''}
        vM09Sp = smoothstep(0.0, 1.0, clamp((uM09Sink - aM09Lag) / ${fx(sk.span)}, 0.0, 1.0));   // 배치 12: 부서짐 진행 (그루마다)
        vM09P = transformed;                                                                               // 템플릿 좌표 (잎은 떨어진 자리)
      }`;
    const head = (isClump) => `
      uniform float uM09Fall, uM09Sink;
      attribute float aM09Lag;
      varying vec3 vM09P; varying float vM09Sp;
      ${isClump ? 'attribute vec4 aM09Leaf; varying float vM09R;' : ''}`;
    // 배치 12 (사용자 2026-12-12 피드백 "땅 속으로가 아니라 먼지로"): 꼭대기부터 아래로 부서짐 — 템플릿 높이 비율 + 잡음이 경계 위면 버림.
    //   본 재질·그림자 깊이 재질이 같은 식 → 그림자도 같이 부서짐. 경계 바로 아래 얇은 밝은 테두리 (m09e — 본 재질만 씀)
    const fragHead = `
      varying vec3 vM09P; varying float vM09Sp;
      float m09hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float m09noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(m09hash(i), m09hash(i + vec3(1, 0, 0)), f.x), mix(m09hash(i + vec3(0, 1, 0)), m09hash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(m09hash(i + vec3(0, 0, 1)), m09hash(i + vec3(1, 0, 1)), f.x), mix(m09hash(i + vec3(0, 1, 1)), m09hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }`;
    const fragCut = `
      float m09n = 0.65 * m09noise(vM09P * ${fx(sk.scale)}) + 0.35 * m09noise(vM09P * ${fx(sk.scale * 3.1)} + 7.3);
      float m09h = vM09P.y / ${fx(topH)} + (m09n - 0.5) * ${fx(2 * sk.noise)};
      float m09front = mix(${fx(1 + sk.noise + sk.band + 0.02)}, ${fx(-sk.noise - sk.band - 0.05)}, vM09Sp);
      if (vM09Sp > 0.0 && m09h > m09front) discard;
      float m09e = vM09Sp > 0.0 ? 1.0 - smoothstep(0.0, ${fx(sk.band)}, m09front - m09h) : 0.0;`;
    const patchVert = (sh, isClump) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>${head(isClump)}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${vert(isClump)}${isClump ? '\nvM09R = aM09Leaf.w;' : ''}`);
    };
    const patchFrag = (sh, depth) => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>${fragHead}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${fragCut}`);
      if (!depth) {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor(THREE, sk.edge)}, m09e);`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += ${glslColor(THREE, sk.edge)} * ${fx(sk.glow)} * m09e;`);
      }
    };
    const barkM = barkMaterial(THREE, TC, 'fresh');
    barkM.onBeforeCompile = (sh) => { patchVert(sh, false); patchFrag(sh, false); };
    barkM.customProgramCacheKey = () => 'm09-summer-bark';
    const leafM = new THREE.MeshStandardMaterial({
      name: 'm09_summer_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
    });
    leafM.onBeforeCompile = (sh) => {
      patchClumpNormal(sh);
      patchVert(sh, true);
      patchFrag(sh, false);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uM09Brown;\nvarying float vM09R;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float m09b = clamp(uM09Brown * 1.4 - vM09R * 0.4, 0.0, 1.0);                       // 잎마다 조금씩 다르게
          float m09l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) / ${fx(refLum)};
          vec3 m09t = mix(${glslColor(THREE, TC.leaf.dry)}, ${glslColor(THREE, TT.brown)}, smoothstep(0.35, 1.0, m09b)) * m09l;
          diffuseColor.rgb = mix(diffuseColor.rgb, m09t, smoothstep(0.0, 0.45, m09b));`);
    };
    leafM.customProgramCacheKey = () => 'm09-summer-clump';
    const depthMat = (isClump) => {
      const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      m.onBeforeCompile = (sh) => { patchVert(sh, isClump); patchFrag(sh, true); };
      m.customProgramCacheKey = () => `m09-summer-depth-${isClump ? 'clump' : 'bark'}`;
      return m;
    };
    const extra = [];
    const meshes = [[barkGeo, barkM, 'm09_summer_trees', false], [leafGeo, leafM, 'm09_summer_clumps', true]].map(([g, m, name, isClump]) => {
      const im = new THREE.InstancedMesh(g, m, mats.length);
      im.name = name;
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;          // 셰이더가 잎을 흩음 — 경계 구가 틀림 (밭 하나라 그냥 그림)
      im.raycast = () => {};
      im.customDepthMaterial = depthMat(isClump);
      extra.push(im.customDepthMaterial);
      const c = new THREE.Color();
      mats.forEach((mm, i) => {
        im.setMatrixAt(i, mm);
        im.setColorAt(i, c.setScalar(1 + (r() - 0.5) * 2 * TT.jitter));
      });
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
      return im;
    });
    return {
      meshes, extra, dust,
      /** 단계 셋 (각 0..1): 갈색 → 떨어짐 → 부서짐 (배치 12: 가라앉음 대신) */
      set(brown, fall, sink) {
        U.uM09Brown.value = brown; U.uM09Fall.value = fall; U.uM09Sink.value = sink;
        const on = sink < 1;
        meshes.forEach((m) => { m.visible = on; });
      },
    };
  }

  // ---------- 배치 12 (사용자 2026-12-12 피드백): 부서지는 경계에서 먼지가 피어올라 바람에 날려감 ----------
  //   점 = 가지 마디(시작·가운데·끝) + 떨어진 잎 뭉치 자리 (템플릿 좌표, 높이 순 정렬). 매 프레임 그루마다 경계 높이 ± window 안 점에서
  //   rate × 배율² 알을 냄 → 인스턴스 행렬로 월드. CPU 고리 버퍼 (max알), 위치·투명도·크기만 올림. 셰이더 경계와 같은 식 (잡음 제외)
  function buildDust(D, segs, items, mats, lagA, topH, sk, LF) {
    const sp = [];
    for (const sg of segs) {
      for (const k of [0, 0.5, 1]) sp.push([sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k, sg.a[2] + (sg.b[2] - sg.a[2]) * k]);
    }
    for (const it of items) sp.push([it.pos[0] * (1 + LF.spread), LF.ground, it.pos[2] * (1 + LF.spread)]);
    sp.sort((a, b) => a[1] - b[1]);
    const sh = Float32Array.from(sp, (p) => p[1] / topH);           // 높이 비율 (정렬됨)
    const lower = (h) => { let lo = 0, hi = sh.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sh[m] < h) lo = m + 1; else hi = m; } return lo; };
    const sc = mats.map((m) => m.getMaxScaleOnAxis());
    const s0 = Math.min(...sc);
    const rateOf = sc.map((v) => D.rate * Math.min(D.rateMax, (v / s0) ** 2));
    const acc = new Float32Array(mats.length);
    const N = D.max, r = mulberry32(D.seed);
    const pos = new Float32Array(N * 3), aA = new Float32Array(N), aS = new Float32Array(N);
    const vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N).fill(0), size = new Float32Array(N);
    let next = 0, alive = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aA', new THREE.BufferAttribute(aA, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1).setUsage(THREE.DynamicDrawUsage));
    const DU = { uScale: { value: 1 }, uFogCol: { value: new THREE.Color() }, uFogNear: { value: 10 }, uFogFar: { value: 100 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: DU,
      vertexShader: /* glsl */`
        attribute float aA; attribute float aS;
        uniform float uScale, uFogNear, uFogFar;
        varying float vA; varying float vFog;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float depth = -mv.z;
          vA = aA;
          vFog = smoothstep(uFogNear, uFogFar, depth);
          gl_PointSize = aA > 0.003 ? min(aS * uScale / max(depth, 0.3), 96.0) : 0.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uFogCol;
        varying float vA; varying float vFog;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = 1.0 - smoothstep(0.3, 1.0, d);
          gl_FragColor = vec4(mix(${glslColor(THREE, D.color)} * ${fx(D.light)}, uFogCol, vFog * ${fx(D.fogK)}), a * vA * ${fx(D.opacity)});
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.name = 'm09_summer_dust';
    points.frustumCulled = false;
    points.raycast = () => {};
    points.renderOrder = 2;
    points.visible = false;
    const W = [Math.cos(FL.windAngle), Math.sin(FL.windAngle)];
    const v = new THREE.Vector3();
    let clock = 0, spawned = 0;
    const hiF = 1 + sk.noise + sk.band + 0.02, loF = -sk.noise - sk.band - 0.05;
    function emit(i, p) {
      const j = next; next = (next + 1) % N;
      v.set(p[0], p[1], p[2]).applyMatrix4(mats[i]);
      pos[j * 3] = v.x + (r() - 0.5) * 0.3 * sc[i]; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z + (r() - 0.5) * 0.3 * sc[i];
      const a = r() * Math.PI * 2, h = D.spread * r();
      vel[j * 3] = Math.cos(a) * h; vel[j * 3 + 1] = D.up[0] + (D.up[1] - D.up[0]) * r(); vel[j * 3 + 2] = Math.sin(a) * h;
      age[j] = 0; life[j] = D.life[0] + (D.life[1] - D.life[0]) * r();
      size[j] = D.size[0] + (D.size[1] - D.size[0]) * r();
      spawned++;
    }
    return {
      points,
      get spawned() { return spawned; },
      get alive() { return alive; },
      /** sink = 부서짐 유니폼 (0..1) · scale = 화면 픽셀 배율 · fog = 장면 안개 */
      update(dt, sink, scale, fog) {
        clock += dt;
        const was = alive;
        let made = false;
        if (sink > 0 && sink < 1) {
          for (let i = 0; i < mats.length; i++) {
            const q = Math.min(1, Math.max(0, (sink - lagA[i]) / sk.span));
            if (q <= 0 || q >= 1) continue;
            const pr = q * q * (3 - 2 * q);
            const f = hiF + (loF - hiF) * pr;
            const a = lower(f - D.window), b = lower(f + D.window);
            if (b <= a) { acc[i] = 0; continue; }
            acc[i] += rateOf[i] * dt;
            while (acc[i] >= 1) { acc[i] -= 1; emit(i, sp[a + Math.floor(r() * (b - a))]); made = true; }
          }
        }
        if (!was && !made) return;                       // 먼지 없음 → 비용 0
        alive = 0;
        for (let j = 0; j < N; j++) {
          if (life[j] <= 0) { aA[j] = 0; continue; }
          age[j] += dt;
          const k = age[j] / life[j];
          if (k >= 1) { life[j] = 0; aA[j] = 0; continue; }
          alive++;
          const o = j * 3, ph = clock * 1.3 + j * 0.37;
          // 바람 쪽으로 점점 실림 (windMax까지) + 흔들림 + 감속 (솟음은 천천히 줄어듦)
          const along = vel[o] * W[0] + vel[o + 2] * W[1];
          const push = along < D.windMax ? D.wind : 0;
          vel[o] += (W[0] * push + Math.sin(ph + pos[o + 2] * 0.4) * D.turb) * dt;
          vel[o + 2] += (W[1] * push + Math.cos(ph * 1.1 + pos[o] * 0.4) * D.turb) * dt;
          vel[o + 1] += Math.sin(ph * 0.7) * D.turb * 0.4 * dt;
          const dg = Math.exp(-D.drag * dt);
          vel[o + 1] *= dg;
          pos[o] += vel[o] * dt; pos[o + 1] += vel[o + 1] * dt; pos[o + 2] += vel[o + 2] * dt;
          aA[j] = Math.min(1, age[j] / 0.25) * (1 - k) ** 1.5;
          aS[j] = size[j] * (1 + (D.grow - 1) * k);
        }
        points.visible = alive > 0;
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aA.needsUpdate = true;
        geo.attributes.aS.needsUpdate = true;
        DU.uScale.value = scale;
        if (fog) { DU.uFogCol.value.copy(fog.color); DU.uFogNear.value = fog.near; DU.uFogFar.value = fog.far; }
      },
    };
  }


  // ---------- 균열 머리 먼지 + 짧은 빛 (배치 7 b1 — 클릭마다, Points 1개) ----------
  const burst = crackBurst(THREE, S.burst);
  scene.add(burst.points);
  // ---------- 배치 8: 균열이 갈라지는 동안 흙 튐 (머리에서 clods.every s마다 한 줌, 균열 양옆으로) ----------
  const CL = S.clods;
  const clods = soilSpray(THREE, CL, 'm09_clods');
  scene.add(clods.points);
  const clodP = new THREE.Vector3(), clodQ = new THREE.Vector3(), clodDir = new THREE.Vector3();
  let clodT = 0;
  const headP = new THREE.Vector3(), dbs = new THREE.Vector2();
  let clock = 0, followSlot = -1;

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

  // ---------- 착지 변화 (k 0 = 6월 끝 → 1 = 이 달 — 피드백 3라운드: 단계로 하나씩). 땅색·하늘·안개색은 공용 intro가, 나머지는 여기서 ----------
  //   잎이 갈색 + 둘레 풀·먼 나무 황금 → 잎이 떨어짐 → 나무가 가라앉음 → 지평선이 멀어짐(안개 거리 여름 아지랑이 → 9월) → 새싹 → 바람결 → 첫 균열
  const flowOpacity = flow.lines.material.opacity;
  const fog1 = { near: scene.fog.near, far: scene.fog.far };
  let crumbleV = 0;                // 배치 12: 나무 부서짐 진행 (먼지가 같은 값으로 경계를 따라감)
  function applyIntro(k) {
    fromU.value = 1 - sub01(k, IN.ring);
    crumbleV = sub01(k, IN.crumble);
    summer.set(sub01(k, IN.brown), sub01(k, IN.fall), crumbleV);
    const fg = smooth01(sub01(k, IN.horizon)), f0 = IN.fogFrom;
    scene.fog.near = fog1.near * (f0 + (1 - f0) * fg);
    scene.fog.far = fog1.far * (f0 + (1 - f0) * fg);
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
    followSlot = burst.fire(headAt(openU.value, headP), clock);   // 지금 균열 머리에서 먼지 · 빛은 번지는 머리를 따라감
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
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { clicks, lv }; },
    camera: {
      pose: { position: [...S.camera.position], target: [...S.camera.target] },
      orbit: { ...S.camera.orbit },
    },
    intro,
    onEnter() { intro.start(); },
    update(dt, t) {
      const end = ctx.perf.time('m09');
      flow.time.value = t;
      clock += dt;
      ctx.renderer.getDrawingBufferSize(dbs);
      const pxScale = dbs.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
      burst.update(clock, pxScale, scene.fog);
      clods.update(clock, pxScale, scene.fog);
      windT.value = t;
      if (!introShown) {
        intro.update(dt);
        applyIntro(intro.k);
        introShown = intro.done;
      }
      summer.dust.update(dt, crumbleV, pxScale, scene.fog);   // 배치 12: 먼지는 변화가 끝난 뒤에도 다 날려갈 때까지
      if (lv < clicks) {
        lv = Math.min(clicks, lv + dt / DR.stepDur);
        const i = Math.floor(lv), k = (i + smooth01(lv - i)) / DR.levels;   // 단계마다 천천히 출발해 천천히 멈춤
        dryU.value = k;
        openU.value = openAt(k);
        if (followSlot >= 0) burst.follow(followSlot, headAt(openU.value, headP));
        clodT -= dt;                                     // 흙 튐: 갈라지는 머리에서 균열 양옆으로 (방향 = 머리 바로 뒤 → 머리)
        if (clodT <= 0) {
          clodT = CL.every;
          headAt(openU.value, clodP);
          headAt(openU.value - 0.4, clodQ);
          clodDir.subVectors(clodP, clodQ).setY(0);
          if (clodDir.lengthSq() > 1e-6) clods.fire(clodP, clock, clodDir.normalize());
        }
        if (!stamped && lv >= DR.levels) {                // 마지막 단계가 다 번진 순간
          stamped = true;
          ctx.ui.setHint(`땅이 다 말랐습니다. (${DR.levels} / ${DR.levels})`);
          // 도장 = 'yof:stamp' → 공용 stampBeat(createPost). 이미 도장 있는 재방문이면 이벤트가 안 나가니 장면 보상만 직접
          if (alive && !ctx.ui.stamp()) st.post?.beat();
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
      if (!intro.done) {                     // 착지 변화 중 클릭 = 남은 변화 빨리 감기 (skip, 배치 10 — 메마름 단계로 세지 않음)
        if (ev.type === 'down') intro.skip();
        down = null;
        return;
      }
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
      sproutExtra.forEach((m) => m.dispose());
      halo.texture.dispose();                     // 땅 셰이더 유니폼 텍스처 (재질 uniforms 밖 — 추적기가 못 봄)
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
