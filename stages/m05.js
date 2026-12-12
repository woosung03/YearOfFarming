// 5월 인내의 시간 — 나무를 감는 덩굴 (배치 6 wt-a). SoT = design-works/m05.md §C안 무대 · §배치 6 구현
// 갈라진 가뭄 땅(5월 땅 — 균열 셰이더) 가운데 4월보다 자란 같은 나무(1학기 한 그루 골격의 나이 3.4, ≈9 m, 누런 잎 뭉치 성김).
// 주인공 = 나무를 감는 굵은 덩굴(튜브), 알고리즘 = Differential Growth(#12) 하나:
//   덩굴 = 점이 이어진 곡선. 땅 위에서 이웃 점은 당기고(스프링·정렬), 가까운 남의 점은 밀어내고(반발, 공간 해시),
//   길어진 마디·생장점 가까운 마디에 점이 끼어들어(차등 성장) 구불구불 자람. 밭 둘레에서 나무 쪽으로 기어 와
//   줄기에 닿으면 줄기 → 큰 가지를 따라 나선으로 감아 오름(감긴 부분은 굳음). 가뭄 균열 = 땅 셰이더(정지, 알고리즘 아님).
// 인터랙션: 좌클릭 = 붉은 꽃이 핀 덩굴(급한 일)만 끊김(잘린 쪽이 시들어 사라짐), 다른 덩굴은 흔들리기만 → 계속 감아 오름.
//   급한 덩굴 5줄기 끊으면 도장. 손글씨: "…급한 일들만 우선 처리하고 넘기는 기억"
//   (배치 12, 사용자 2026-12-12 피드백) 도장 2초 뒤 주인공에서 바깥으로 물결: 밭 작은 나무(감긴 덩굴째)가 차례로 1.3배 커진 뒤 잎 뭉치가 바람에 날아감.
// 착지 (피드백 2라운드, 사용자 2026-12-10 ★): 4월 끝 모습(기운 어린 나무들 · 덩굴 없음 · 묵은 밭 색)에서 시작 → onEnter 뒤 intro.dur 초에
//   5월 모습 → 그다음 지금 인터랙션 그대로. 변화 중 클릭 = 남은 변화 빨리 감기(skip — 배치 10)만 (끊기로 세지 않음).
//   (피드백 3라운드 ★ "인내의 시간 = 느리고 끈질기게 감아 오르는 시간") 단계: 나무가 4월 → 5월로 자람 → 가뭄(균열이 벌어지고 땅·하늘 호박색) →
//   덩굴이 땅을 짧게 기어 와 밑동에서부터 나무를 따라 천천히, 멈칫멈칫 감아 오름 → 붉은 꽃이 하나씩 핌. 땅 위 마른 잎 뭉치 없음.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m05.js (ctx.config.stages[5]) · 나무 골격 = stages[4].oneTree
import { buildStage, offFlag } from './_stage.js';
import {
  barkMaterial, leafMaterial, createBranches, roundCapGeometry, roundCapMaterial, treeSkeleton, treeAt, tipSpots, leafClumpGeometry, clumpMaterial,
  fieldSpots, fieldMatrices, mergeClumps, buildPath, pathPoint, vineGeometry, vineMaterial,
  fieldGrowBranches, fieldGrowUniforms, fieldGrowMaterial, fieldGrowDepth, clumpTrackChain, segParam, fieldLag,
} from './_tree.js';
import { ramp, tuftIntro, landCracks, envIntro } from './_intro1.js';
import { mulberry32, createNoise } from '../src/algo/noise.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const month = 5;

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) ** 3;
const ease = (k) => k * k * (3 - 2 * k);

// ---------- (배치 8) 열 아지랑이 패스 — 5월 가뭄 땅(화면 아래 1/3) · 6월 화면 가장자리 열기 공용 ----------
// _stage.js createPost는 얼어 있어서 무대 쪽에서 st.post.composer에 끼움 (블룸 바로 앞 = 장면 HDR 위에서 굴절 → 블룸·비네트·색보정은 그 뒤).
// 장면 안 물체로는 화면 굴절이 안 됨(장면 복사 텍스처 필요) → 패스 하나. composer.dispose가 패스까지 정리 (st.post.dispose).
// 세기 0이면 pass.enabled = false (그리기 0). 예열 = 무대 warm(renderer)에서 패스 재질을 HalfFloat 타깃에 compileAsync (m12 warmPasses와 같은 식)
const HeatShader = {
  name: 'YofHeat',
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: null },
    uAmp: { value: null },        // x = 아래 띠 세기 (px, 화면 높이 1080 기준) · y = 가장자리 세기 (px)
    uBand: { value: null },       // x = 아래 띠 높이 (화면 비율) · y = 가장자리 시작 · z = 가장자리 다 참 (가운데에서 거리, 0..1.41)
    uWave: { value: null },       // x = 노이즈 촘촘함 (화면 높이당) · y = 오르는 빠르기 · z = 시간 배
    uTint: { value: null }, uTintK: { value: 0 }, uDip: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uTintK, uDip; uniform vec2 uRes, uAmp; uniform vec3 uBand, uWave, uTint;
    varying vec2 vUv;
    float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      float asp = uRes.x / max(uRes.y, 1.0);
      float bottom = 1.0 - smoothstep(0.0, uBand.x, vUv.y);
      bottom *= bottom;
      float edge = smoothstep(uBand.y, uBand.z, length((vUv - 0.5) * vec2(2.0, 2.0)));
      float px = (uAmp.x * bottom + uAmp.y * edge) * uRes.y / 1080.0;
      vec2 uv = vUv;
      if (px > 0.01) {
        float t = uTime * uWave.z;
        vec2 p = vec2(vUv.x * asp, vUv.y) * uWave.x + vec2(0.0, -t * uWave.y);
        float n1 = vn(p) - 0.5, n2 = vn(p * 1.9 + vec2(17.3, -t * uWave.y * 0.7)) - 0.5;
        vec2 off = vec2(n1 + 0.5 * n2, 0.35 * (n2 - 0.5 * n1)) * 2.0;     // 옆으로 일렁임이 크고 위아래는 조금
        uv += off * px / uRes;
      }
      vec4 c = texture2D(tDiffuse, uv);
      c.rgb = mix(c.rgb, c.rgb * uTint, uTintK * edge);
      c.rgb *= 1.0 - uDip;
      gl_FragColor = c;
    }`,
};

/**
 * 열 패스를 st.post.composer의 블룸 앞에 끼움. returns { pass, set(o), update(time, renderer), warm(renderer) }.
 * set({ bottom, edge (px), band: [아래 높이, 가장자리 시작, 끝], wave: [촘촘, 오름, 시간 배], tint: [r,g,b], tintK, dip })
 */
export function heatPass(THREE, st, o = {}) {
  if (offFlag('heatpass')) return { pass: null, set() {}, update() {}, warm() { return null; } };   // 진단: 패스 안 끼움
  const pass = new ShaderPass(HeatShader);
  const U = pass.uniforms;
  U.uRes.value = new THREE.Vector2(1, 1);
  U.uAmp.value = new THREE.Vector2(0, 0);
  U.uBand.value = new THREE.Vector3(...(o.band ?? [0.34, 0.55, 1.2]));
  U.uWave.value = new THREE.Vector3(...(o.wave ?? [7, 0.5, 1]));
  U.uTint.value = new THREE.Vector3(...(o.tint ?? [1, 1, 1]));
  const comp = st.post.composer;
  const at = comp.passes.indexOf(st.post.bloom);
  comp.insertPass(pass, at < 0 ? comp.passes.length - 1 : at);
  pass.enabled = false;
  const dbs = new THREE.Vector2();
  return {
    pass,
    set({ bottom = U.uAmp.value.x, edge = U.uAmp.value.y, tintK = U.uTintK.value, dip = U.uDip.value } = {}) {
      U.uAmp.value.set(bottom, edge);
      U.uTintK.value = tintK;
      U.uDip.value = dip;
      pass.enabled = bottom > 1e-3 || edge > 1e-3 || tintK > 1e-3 || dip > 1e-3;
    },
    update(time, renderer) {
      U.uTime.value = time;
      renderer.getDrawingBufferSize(dbs);
      U.uRes.value.copy(dbs);
    },
    warm(r) {
      if (!r.compileAsync) return null;
      const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass.material);
      quad.frustumCulled = false;
      sc.add(quad);
      const prev = r.getRenderTarget();
      r.setRenderTarget(comp.renderTarget2);
      const job = r.compileAsync(sc, cam);
      r.setRenderTarget(prev);
      return Promise.resolve(job).finally(() => quad.geometry.dispose());
    },
  };
}

// ---------- (배치 8) 덩굴 끊김 섬유질 — GPU 탄도 (풀 하나, 착지 때 장면에 붙임 · 늘 보임 — 죽은 조각은 크기 0) ----------
const FIBER_VERT = /* glsl */`
  attribute vec3 aStart, aVel, aAxis; attribute vec4 aLife;  // aLife: 태어난 시각 · 수명 · 길이 · 폭
  attribute vec3 aColor; attribute vec2 aSpin;              // aSpin: 돎 빠르기 · 땅 높이
  uniform float uT, uG;
  varying vec3 vCol; varying float vA;
  #include <common>
  #include <fog_pars_vertex>
  vec3 rot(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
  void main() {
    float age = uT - aLife.x;
    float alive = step(0.0, age) * step(age, aLife.y);
    // 땅에 닿는 시각 (y0 + vy t − g t²/2 = 땅) 뒤로는 멈춤
    float dy = aStart.y - aSpin.y;
    float tl = (aVel.y + sqrt(max(aVel.y * aVel.y + 2.0 * uG * max(dy, 0.0), 0.0))) / uG;
    float ta = min(max(age, 0.0), tl);
    vec3 p0 = aStart + aVel * ta - vec3(0.0, 0.5 * uG * ta * ta, 0.0);
    vec3 dir = normalize(rot(normalize(aVel + vec3(1e-4)), normalize(aAxis), aSpin.x * ta));
    float fade = 1.0 - smoothstep(0.65, 1.0, age / aLife.y);
    vec3 wp = p0 + dir * (position.y * aLife.z);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    vec3 vd = (viewMatrix * vec4(dir, 0.0)).xyz;
    vec2 side = normalize(vec2(-vd.y, vd.x) + vec2(1e-5, 0.0));
    mv.xy += side * position.x * aLife.w * fade * alive;
    gl_Position = projectionMatrix * mv;
    vCol = aColor; vA = fade;
    vec4 mvPosition = mv;
    #include <fog_vertex>
    if (alive < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // 죽은 조각 = 화면 밖 (잘림)
  }`;
const FIBER_FRAG = /* glsl */`
  varying vec3 vCol; varying float vA;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    gl_FragColor = vec4(vCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** 붉은 꽃: 컵 모양 꽃잎 5장(안쪽 짙게 → 끝 밝게) + 노란 가운데. 지름 ≈ 1.04 (scale = 지름 / 1.04), 위 = +Y */
function flowerGeometry(THREE, F) {
  const pos = [], col = [];
  const red = new THREE.Color(F.color), inner = new THREE.Color(F.inner), core = new THREE.Color(F.core);
  const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); };
  const at = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const mid = inner.clone().lerp(red, 0.6);
  for (let j = 0; j < 5; j++) {
    const a = j * Math.PI * 2 / 5;
    const base = at(0.04, a, 0.02);
    const l1 = at(0.24, a - 0.42, 0.08), r1 = at(0.24, a + 0.42, 0.08);
    const l2 = at(0.44, a - 0.3, 0.22), r2 = at(0.44, a + 0.3, 0.22);
    const tip = at(0.52, a, 0.33);
    tri(base, r1, l1, inner, mid, mid);
    tri(l1, r1, r2, mid, mid, red);
    tri(l1, r2, l2, mid, red, red);
    tri(l2, r2, tip, red, red, red);
  }
  for (let j = 0; j < 6; j++) {
    const a = j * Math.PI / 3, b = (j + 1) * Math.PI / 3;
    tri([0, 0.12, 0], at(0.11, b, 0.07), at(0.11, a, 0.07), core, core, core);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ---------- (배치 12, 사용자 2026-12-12 피드백) 도장 뒤 밭 나무 물결 — 다 커진 그루의 잎 뭉치가 바람에 날아감 ----------
//   밭 잎 뭉치 템플릿(mergeClumps)의 정점마다 aT3 = 그 뭉치 끝 자리(가운데) → 뭉치마다 해시로 늦음·돎·방향을 다르게.
//   aFly = 그루가 날리기 시작하는 시각 (물결 시계 uFlyT 기준, 인스턴스) · 변위는 월드(uFlyDir 바람 · 위 · uFlySide 소용돌이) → 인스턴스 회전·배율을
//   되돌려 로컬로 (windVert와 같은 식). 뭉치는 제 가운데 둘레로 돌며 작아짐 + 색 단계에서 흩어지듯 디더 discard (불투명 그대로)
//   project_vertex 바로 앞 = 자람(_tree.js patchFieldGrow) · 바람 패치 뒤. fieldG()·uFScale0/1 = patchFieldGrow 것을 씀
const FLY_PARS = /* glsl */`
  uniform float uFlyBase, uFlySpeed;   // (배치 13) aFly 속성 대신 계산 — 속성이 16칸을 넘으면 잎 재질이 안 그려짐 (4월 밭 잎이 안 보이던 원인)
  uniform float uFlyT, uFlyDur, uFlyStag;
  uniform vec3 uFlyDir, uFlySide; uniform vec4 uFlyMove;`;
const flyVert = (vary) => /* glsl */`
  ${vary ? 'vFlyA = 1.0;' : ''}
  #ifdef USE_INSTANCING
  { float aFly = uFlyBase + length(instanceMatrix[3].xz) / uFlySpeed;   // 그루 날림 시작 = 늦음 + 주인공(원점)에서 거리 / 속도 + 자람 (CPU fWaveT0 + FF.grow와 같은 식)
    float fh = fract(sin(dot(aT3, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float fh2 = fract(fh * 7.13 + 0.37);
    float fk = clamp((uFlyT - aFly - fh * uFlyStag) / uFlyDur, 0.0, 1.0);
    ${vary ? 'vFlyA = 1.0 - smoothstep(0.45, 1.0, fk);' : ''}
    if (fk > 0.0) {
      vec3 fc = aT3 * mix(uFScale0, uFScale1, fieldG());
      vec3 fax = normalize(vec3(fh - 0.5, 0.7, fh2 - 0.5));
      float fan = uFlyMove.w * fk * (0.6 + 0.8 * fh) * (fh2 < 0.5 ? -1.0 : 1.0);
      vec3 fd = transformed - fc;
      fd = fd * cos(fan) + cross(fax, fd) * sin(fan) + fax * dot(fax, fd) * (1.0 - cos(fan));
      fd *= 1.0 - smoothstep(0.25, 1.0, fk);
      float fsw = sin(fk * 8.0 + fh * 6.2832) * sin(fk * 3.1416) * uFlyMove.z;
      vec3 fW = uFlyDir * (uFlyMove.x * fk * fk * (0.7 + 0.6 * fh2)) + vec3(0.0, uFlyMove.y * fk * (0.6 + 0.8 * fh), 0.0) + uFlySide * fsw;
      mat3 fim = mat3(instanceMatrix);
      transformed = fc + fd + (transpose(fim) * fW) / vec3(dot(fim[0], fim[0]), dot(fim[1], fim[1]), dot(fim[2], fim[2]));
    }
  }
  #endif`;
const FLY_FRAG = /* glsl */`
  if (vFlyA < 0.999) {
    float fz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (fz >= vFlyA) discard;
  }`;
/** 밭 잎 뭉치 재질(또는 깊이 재질)의 onBeforeCompile 뒤에 날림을 이어 붙임 (이미 있던 패치 먼저) · 캐시 키 = 원래 + '_fly' */
function chainFly(mat, FLY, depth) {
  const ob = mat.onBeforeCompile, ok = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    ob(sh, r);
    Object.assign(sh.uniforms, FLY);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${FLY_PARS}${depth ? '' : '\nvarying float vFlyA;'}`)
      .replace('#include <project_vertex>', `${flyVert(!depth)}\n#include <project_vertex>`);
    if (!depth) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFlyA;')
        .replace('#include <color_fragment>', `#include <color_fragment>\n${FLY_FRAG}`);
    }
  };
  mat.customProgramCacheKey = () => `${ok()}_fly`;
  return mat;
}
/** 날림 uniform (가지·잎·그림자가 같이 씀) — FF = config fieldFly */
function flyUniforms(THREE, FF) {
  const dir = new THREE.Vector3(FF.dir[0], 0, FF.dir[2]).normalize();
  return {
    uFlyT: { value: -1 }, uFlyDur: { value: FF.fly }, uFlyStag: { value: FF.stagger }, uFlyBase: { value: FF.delay + FF.grow }, uFlySpeed: { value: FF.speed },
    uFlyDir: { value: dir }, uFlySide: { value: new THREE.Vector3(-dir.z, 0, dir.x) },
    uFlyMove: { value: new THREE.Vector4(FF.dist, FF.rise, FF.swirl, FF.spin) },
  };
}

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const OT = ctx.config.stages[4].oneTree;           // 1학기 한 그루 = 4월 골격 그대로 (같은 시드)
  const TC = ctx.config.tree;
  const TR = S.tree, CL = S.clumps, V = S.vine, F = S.flower, CUT = S.cut, IN = S.intro, FF = S.fieldFly;
  const PREV = ctx.config.stages[4];                 // 앞 달(4월) 끝 모습 — 나무 나이·배율·기울기·밭 나무 (피드백 2라운드)
  const rand = mulberry32(505);
  const noise = createNoise(55);
  const rnd = (a, b) => a + rand() * (b - a);

  const C = S.camera;
  // (피드백 3라운드) 먼 나무 수관·빛도 4월 → 5월 (공용 opt-in) — 섞는 시점은 무대가 envIntro로 '가뭄' 단계에 맞춤
  const st = buildStage(ctx, { intro: { dur: IN.dur, crowns: true, lights: true } });
  const { scene, land } = st;

  // ---------- 땅 높이 격자 (덩굴 점 = 격자 쌍선형) ----------
  const HG = S.heightGrid;
  const hn = Math.round(2 * HG.half / HG.step) + 1;
  const hgrid = new Float32Array(hn * hn);
  for (let j = 0; j < hn; j++) for (let i = 0; i < hn; i++) hgrid[j * hn + i] = land.heightAt(-HG.half + i * HG.step, -HG.half + j * HG.step);
  function groundY(x, z) {
    const fx = Math.min(hn - 1.001, Math.max(0, (x + HG.half) / HG.step)), fz = Math.min(hn - 1.001, Math.max(0, (z + HG.half) / HG.step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const k = j * hn + i;
    return lerp(lerp(hgrid[k], hgrid[k + 1], u), lerp(hgrid[k + hn], hgrid[k + hn + 1], u), v);
  }

  // ---------- 나무 (한 그루 골격의 나이 3.4) ----------
  const baseY = land.heightAt(0, 0) - TR.sink;
  const skel = treeSkeleton(OT);
  const segs = treeAt(skel, { ...OT, age: TR.age, scale: TR.scale, lean: TR.lean, leanAz: TR.leanAz });
  for (const s of segs) { s.a[1] += baseY; s.b[1] += baseY; }
  const bark = createBranches(THREE, TC, { capacity: segs.length, material: barkMaterial(THREE, TC, TR.bark) });
  bark.set(segs);
  bark.mesh.name = 'm05_tree';
  bark.mesh.raycast = () => {};
  scene.add(bark.mesh);

  // 누런 잎 뭉치 (가뭄 — 성김) + 바닥에 떨어진 뭉치
  const spots = tipSpots(segs, { rand, minDepth: 1, along: CL.along });
  const NH = spots.length, NC = NH + CL.fallen;
  const clumpPQS = [];                                 // (피드백 2라운드) 뭉치마다 끝 자리·회전·크기 — 자라는 가지에 붙여 옮김
  let clumps;
  {
    const geo = leafClumpGeometry(THREE, { leaves: CL.leaves, cols: 4, rows: 3, fold: CL.fold, seed: 52 });
    clumps = new THREE.InstancedMesh(geo, clumpMaterial(THREE, TC), NC);
    clumps.name = 'm05_clumps';
    clumps.castShadow = true;
    clumps.receiveShadow = true;
    clumps.raycast = () => {};
    const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry), dead = new THREE.Color(TC.leaf.dead);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    for (let c = 0; c < NC; c++) {
      const sz = rnd(CL.size[0], CL.size[1]);
      let t;
      if (c < NH) {
        const sp = spots[c];
        p.set(sp.pos[0] + sp.dir[0] * sz * 0.35, sp.pos[1] + sp.dir[1] * sz * 0.35, sp.pos[2] + sp.dir[2] * sz * 0.35);
        e.set(rnd(-0.4, 0.4), rand() * Math.PI * 2, rnd(-0.4, 0.4));
        s.set(sz * rnd(0.85, 1.2), sz * rnd(0.65, 0.9), sz * rnd(0.85, 1.2));
        t = rand() < CL.green ? rnd(0.1, 0.3) : rnd(CL.tint[0], CL.tint[1]);
      } else {
        const a = rand() * Math.PI * 2, r = lerp(CL.fallenR[0], CL.fallenR[1], Math.sqrt(rand()));
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        p.set(x, land.heightAt(x, z) + sz * CL.fallenFlat * 0.45, z);
        e.set(rnd(-0.15, 0.15), rand() * Math.PI * 2, rnd(-0.15, 0.15));
        s.set(sz * 1.1, sz * CL.fallenFlat, sz * 1.1);
        t = rnd(0.55, 0.85);
      }
      m.compose(p, q.setFromEuler(e), s);
      clumps.setMatrixAt(c, m);
      clumpPQS.push({ p: p.clone(), q: q.clone(), s: s.clone() });
      col.copy(t <= 0.5 ? fresh : dry).lerp(t <= 0.5 ? dry : dead, t <= 0.5 ? t * 2 : (t - 0.5) * 2).offsetHSL(0, 0, (rand() - 0.5) * TC.leaf.jitter);
      clumps.setColorAt(c, col);
    }
    clumps.instanceMatrix.needsUpdate = true;
    clumps.instanceColor.needsUpdate = true;
    clumps.computeBoundingSphere();
    scene.add(clumps);
  }

  // ---------- 밭 작은 나무 + 감긴 덩굴 (피드백 1라운드 — 나무 한 그루 = 로직 하나, 덩굴 = 버그·트러블) ----------
  //   (피드백 2라운드) 셰이더가 4월 나이·배율 → 5월로 키우고(그루마다 늦게), 덩굴은 그다음 뿌리부터 드러나 감겨 오름 (vineMaterial)
  const FT = S.fieldTrees, FC = FT.clumps, FV = FT.vines;
  const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry), dead = new THREE.Color(TC.leaf.dead);
  const tintColor = (t, out) => out.copy(t <= 0.5 ? fresh : dry).lerp(t <= 0.5 ? dry : dead, t <= 0.5 ? t * 2 : (t - 0.5) * 2);
  const fromLeaf = tintColor(IN.leaves.from, new THREE.Color());       // 4월 끝 잎 색 (마름)
  const FU = fieldGrowUniforms(THREE, { age0: PREV.fieldTrees.age, age1: FT.age, scale0: IN.field.scale0, scale1: 1, tint: fromLeaf });
  const fieldExtra = [];                                    // 그림자 깊이 재질 (장면 추적기가 못 봄 → dispose에서)
  let fVineMat = null;
  // (배치 12) 도장 뒤 물결용 — 블록 밖으로: 그루마다 끝 자리·회전·배율 (fieldMatrices 결과 분해) · 가지·잎·덩굴 InstancedMesh
  let fBark = null, fLeaf = null, fVines = [], fPQS = [], fWaveT0 = new Float32Array(0), waveEnd = 0;
  const FLY = flyUniforms(THREE, FF);
  {
    const frand = mulberry32(FT.seed);                      // 주인공 rand 순서를 바꾸지 않게 따로
    const fSpots = fieldSpots(land, {
      count: FT.count, seed: FT.seed, rMin: FT.rMin, rMax: FT.rMax, minDist: FT.minDist, maskMin: FT.maskMin,
      view: { ...FT.view, from: [C.position[0], C.position[2]], to: [C.target[0], C.target[2]] },
    });
    if (fSpots.length) {
      const NF = fSpots.length;
      const fMats = fieldMatrices(THREE, fSpots, { scale: FT.scale, tilt: FT.tilt, sink: FT.sink, seed: FT.seed + 1 });
      const { geo: fBarkGeo, segs: fsegs } = fieldGrowBranches(THREE, skel, { ...OT, scale: 1, lean: FT.lean, leanAz: 0 }, {
        age0: PREV.fieldTrees.age, age1: FT.age, radial: FT.radial, minR: FT.minR, extend: FT.extend,
      });
      fBark = new THREE.InstancedMesh(fBarkGeo, fieldGrowMaterial(barkMaterial(THREE, TC, TR.bark), FU, 'bark', 'm05_field'), NF);
      const fsp = tipSpots(fsegs, { rand: frand, minDepth: 1, along: FC.along });
      const fClumpGeo = leafClumpGeometry(THREE, { leaves: FC.leaves, cols: 4, rows: 3, fold: CL.fold, seed: 53 });
      const bySkelF = new Map(fsegs.map((sg) => [sg.i, sg]));
      let lumSum = 0;
      const fLeafGeo = mergeClumps(THREE, fClumpGeo, fsp.map((sp) => {
        const sz = lerp(FC.size[0], FC.size[1], frand());
        const t = frand() < CL.green ? 0.1 + frand() * 0.2 : lerp(CL.tint[0], CL.tint[1], frand());
        const pos = [sp.pos[0] + sp.dir[0] * sz * 0.35, sp.pos[1] + sp.dir[1] * sz * 0.35, sp.pos[2] + sp.dir[2] * sz * 0.35];
        const color = tintColor(t, new THREE.Color());
        lumSum += color.r * 0.299 + color.g * 0.587 + color.b * 0.114;
        // 4월 끝(나이 age0) 무렵 가지 끝에 있다가 자라는 가지 끝을 따라 제 자리로 (_tree.js clumpTrackChain)
        const tq = segParam(sp.seg, sp.pos), P = [0, 1, 2].map((j) => sp.seg.a[j] + (sp.seg.b[j] - sp.seg.a[j]) * tq);
        return {
          pos,
          rot: [(frand() - 0.5) * 0.8, frand() * Math.PI * 2, (frand() - 0.5) * 0.8],
          scale: [sz * (0.85 + frand() * 0.35), sz * (0.65 + frand() * 0.25), sz * (0.85 + frand() * 0.35)],
          color, size: sz,
          track: clumpTrackChain(skel, bySkelF, sp.seg, tq, [pos[0] - P[0], pos[1] - P[1], pos[2] - P[2]], FT.age, IN.field.leafT0),
        };
      }));
      FU.uFTintLum.value = (lumSum / Math.max(1, fsp.length)) * IN.leaves.ao;
      fClumpGeo.dispose();
      fLeaf = new THREE.InstancedMesh(fLeafGeo, chainFly(fieldGrowMaterial(new THREE.MeshStandardMaterial({
        name: 'm05_field_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
      }), FU, 'clump', 'm05_field'), FLY, false), NF);
      // (배치 12) 도장 뒤 물결: 그루마다 커지기 시작하는 시각 (도장 뒤 s) = delay + 주인공(원점)에서 거리 / speed · 잎 날림 = 그 뒤 grow초
      fWaveT0 = Float32Array.from(fSpots, (sp) => FF.delay + Math.hypot(sp.x, sp.z) / FF.speed);
      const fFlyAt = Float32Array.from(fWaveT0, (t0) => t0 + FF.grow);
      waveEnd = Math.max(0, ...fFlyAt) + FF.stagger + FF.fly + 0.5;
      fPQS = fMats.map((mm) => { const o = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }; mm.decompose(o.p, o.q, o.s); return o; });
      const lagV = fieldLag(THREE, NF, IN.field.lag, FT.seed + 7);
      fBarkGeo.setAttribute('aLag', lagV.attr());
      fLeafGeo.setAttribute('aLag', lagV.attr());
      // 덩굴: 모양 variants 가지 (그루 i → i % variants), 땅 높이 = 밑동 묻힘 위로 튜브 반지름 0.75배
      const meanS = (FT.scale[0] + FT.scale[1]) / 2;
      const gy = FT.sink / meanS + FV.radius * 0.75;
      fVineMat = vineMaterial(THREE, { grow: FU, key: 'm05_field', dead: V.dead });
      const vineMeshes = [];
      for (let k = 0; k < FV.variants; k++) {
        const nk = Math.ceil((NF - k) / FV.variants);
        if (nk <= 0) continue;
        const vg = vineGeometry(THREE, fsegs, skel, FV, V, TC, gy, mulberry32(FT.seed + 10 + k), { lag: IN.fieldVines.lag, groundShare: IN.fieldVines.ground, bury: V.bury });
        const la = new Float32Array(nk);
        for (let j = 0; j < nk; j++) la[j] = lagV.arr[j * FV.variants + k];
        vg.setAttribute('aLag', new THREE.InstancedBufferAttribute(la, 1));
        const im = new THREE.InstancedMesh(vg, fVineMat, nk);
        im.name = `m05_field_vines_${k}`;
        vineMeshes.push(im);
      }
      const col = new THREE.Color();
      fMats.forEach((mm, i) => {
        fBark.setMatrixAt(i, mm);
        fLeaf.setMatrixAt(i, mm);
        fBark.setColorAt(i, col.setScalar(1 + (frand() - 0.5) * 2 * FT.barkJitter));
        fLeaf.setColorAt(i, col.setScalar(1).offsetHSL((frand() - 0.5) * 0.02, 0, (frand() - 0.5) * 2 * FT.leafJitter));
        vineMeshes[i % FV.variants]?.setMatrixAt(Math.floor(i / FV.variants), mm);
      });
      fBark.name = 'm05_field_trees';
      fLeaf.name = 'm05_field_clumps';
      for (const im of [fBark, fLeaf, ...vineMeshes]) {
        const vine = vineMeshes.includes(im);
        im.castShadow = !vine;                              // 덩굴은 줄기에 붙어 그림자가 거의 겹침 — tri 예산
        im.receiveShadow = true;
        im.raycast = () => {};
        if (!vine) {
          im.customDepthMaterial = fieldGrowDepth(THREE, FU, im === fBark ? 'bark' : 'clump', 'm05_field');   // 자란 만큼만 그림자
          if (im === fLeaf) chainFly(im.customDepthMaterial, FLY, true);   // (배치 12) 그림자도 같이 날아감
          fieldExtra.push(im.customDepthMaterial);
        }
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();                         // 다 자란 모습 기준 (자라는 동안은 그 안)
        scene.add(im);
      }
      fVines = vineMeshes;
    }
  }

  // ---------- 감는 길 (줄기 → 큰 가지 / 둘째 가지 끝) ----------
  const bySkel = new Map(segs.map((s) => [s.i, s]));
  const lastOfBranch = (s) => !segs.some((o) => o.depth === s.depth && skel.segs[o.i].parent === s.i);
  const trunkTop = segs.filter((s) => s.depth === 0).pop();
  const ends1 = segs.filter((s) => s.depth === 1 && lastOfBranch(s));
  const ends2 = segs.filter((s) => s.depth === 2 && lastOfBranch(s) && s.b[1] < baseY + 8);
  function chainTo(end) {
    const chain = [];
    for (let i = end.i; i >= 0; i = skel.segs[i].parent) { const s = bySkel.get(i); if (s) chain.push(s); }
    return chain.reverse();
  }
  function choosePath() {
    const u = rand();
    const end = u < V.pathTo[0] || !ends1.length ? trunkTop
      : (u < V.pathTo[1] || !ends2.length ? ends1[Math.floor(rand() * ends1.length)] : ends2[Math.floor(rand() * ends2.length)]);
    return buildPath(chainTo(end), 0.1);
  }
  const trunkR0 = segs[0].r;

  // ---------- 그리기 준비 ----------
  const vr = V.radius;
  const segCap = (V.maxVines + 8) * (V.groundMax + 50);
  // (배치 7 a5) 마디 = 둥근 끝 원통 — 꺾인 곳·굵기 바뀌는 곳 이음매를 앞 마디의 반구가 덮음 (마디 늘리기 없음)
  const vineMat = roundCapMaterial(new THREE.MeshStandardMaterial({ name: 'm05_vine', color: '#FFFFFF', roughness: 0.78 }));
  const tubes = createBranches(THREE, { branch: { radial: 8, minR: 0.02 } }, {
    capacity: segCap, material: vineMat, geometry: roundCapGeometry(THREE, V.capRadial, V.capRings),
  });
  tubes.mesh.name = 'm05_vines';
  tubes.mesh.frustumCulled = false;
  tubes.mesh.raycast = () => {};
  tubes.mesh.setColorAt(0, new THREE.Color());
  scene.add(tubes.mesh);

  const leafGeo = new THREE.BufferGeometry();       // 덩굴 잎 = 끝이 뾰족한 하트 (+Y 방향, 바닥 = 원점)
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 0.2, 0.18, 0.02, 0.24, 0.42, 0.05, 0, 0.75, 0, -0.24, 0.42, 0.05, -0.2, 0.18, 0.02, 0, 0.36, -0.06,
  ], 3));
  leafGeo.setIndex([0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6]);
  leafGeo.computeVertexNormals();
  const leaves = new THREE.InstancedMesh(leafGeo, leafMaterial(THREE, TC, 'fresh'), V.maxLeaves);
  leaves.name = 'm05_vine_leaves';
  leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  leaves.frustumCulled = false;
  leaves.castShadow = true;
  leaves.raycast = () => {};
  leaves.count = 0;
  leaves.setColorAt(0, new THREE.Color());
  scene.add(leaves);

  const flowers = new THREE.InstancedMesh(flowerGeometry(THREE, F), new THREE.MeshStandardMaterial({
    name: 'm05_flower', vertexColors: true, roughness: 0.55, side: THREE.DoubleSide,
    emissive: new THREE.Color(F.emissive), emissiveIntensity: F.emissiveK,
  }), F.max);
  flowers.name = 'm05_flowers';
  flowers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flowers.frustumCulled = false;
  flowers.castShadow = true;
  flowers.raycast = () => {};
  flowers.count = 0;
  flowers.setColorAt(0, new THREE.Color(1, 1, 1));
  scene.add(flowers);

  // ---------- 덩굴 (Differential Growth) ----------
  const rest = V.restLen;
  const vineCol = new THREE.Color(V.color), deadCol = new THREE.Color(V.dead);
  const leafFresh = new THREE.Color(TC.leaf.fresh), leafDry = new THREE.Color(TC.leaf.dry);
  let simT = 0, nextId = 0;
  const vines = [], pieces = [];
  const newNode = (x, z) => ({
    x, y: 0, z, c: false, leaf: rand() < V.leafChance ? (rand() < 0.5 ? -1 : 1) : 0, h: rand() - 0.5, fl: 0, fT: 0,
    wx: 0, wy: 0, wz: 0, dx: 0, dy: 1, dz: 0,
  });
  function spawnVine(ang) {
    const r = rnd(V.ringR[0], V.ringR[1]);
    const x0 = Math.cos(ang) * r, z0 = Math.sin(ang) * r;
    const heading = Math.atan2(-x0, -z0) + rnd(-0.6, 0.6);
    const v = {
      id: nextId++, nodes: [], g: 0, state: 'grow', heading, urgent: false, shakeT: -1, tint: rnd(-V.tint, V.tint),
      budget: 0, growAcc: 0, path: null, s: 0, th: 0, top: rnd(V.climbTop[0], V.climbTop[1]),
    };
    const n = Math.max(3, Math.round(V.startLen / rest));
    for (let k = 0; k < n; k++) v.nodes.push(newNode(x0 + Math.sin(heading) * rest * k, z0 + Math.cos(heading) * rest * k));
    vines.push(v);
    return v;
  }
  function bloom(v) {
    v.urgent = true;
    const n = v.nodes.length;
    const g = v.state === 'grow' ? n : v.g;             // 땅 점 [0, g) · 감긴 점 [g, n)
    const nc = n - g >= 6 ? Math.round(F.per * F.climbShare) : 0;
    for (let k = 0; k < F.per; k++) {
      const onClimb = k < nc;
      const lo = onClimb ? g + 2 : Math.max(2, Math.floor(g * 0.35)), hi = onClimb ? n - 3 : g - 3;
      const m = onClimb ? nc : F.per - nc, kk = onClimb ? k : k - nc;
      const i = Math.min(n - 3, Math.max(2, Math.floor(lo + (hi - lo) * (kk + 0.2 + rand() * 0.6) / m)));
      v.nodes[i].fl = 1; v.nodes[i].fT = 0;
    }
  }

  // 공간 해시 (땅 점만 — 반발 이웃)
  const HC = V.repelR, HX0 = -HG.half, HW = Math.ceil(2 * HG.half / HC) + 1;
  const head = new Int32Array(HW * HW);
  const hcap = (V.maxVines + 8) * (V.groundMax + 10);
  const nextH = new Int32Array(hcap), slot = new Array(hcap);
  function rebuildHash() {
    head.fill(-1);
    let k = 0;
    for (const v of vines) {
      const gN = v.state === 'grow' ? v.nodes.length : v.g;
      for (let i = 0; i < gN && k < hcap; i++) {
        const nd = v.nodes[i];
        nd.v = v; nd.i = i;
        const c = Math.min(HW - 1, Math.max(0, Math.floor((nd.z - HX0) / HC))) * HW + Math.min(HW - 1, Math.max(0, Math.floor((nd.x - HX0) / HC)));
        slot[k] = nd; nextH[k] = head[c]; head[c] = k; k++;
      }
    }
  }
  const R2 = V.repelR * V.repelR;
  const fx = new Float32Array(V.groundMax + 8), fz = new Float32Array(V.groundMax + 8);
  function insertAt(v, i) {
    const a = v.nodes[i - 1], b = v.nodes[i];
    v.nodes.splice(i, 0, newNode((a.x + b.x) / 2, (a.z + b.z) / 2));
  }
  function keepGround(nd) {
    const lim = HG.half - 0.6;
    nd.x = Math.min(lim, Math.max(-lim, nd.x)); nd.z = Math.min(lim, Math.max(-lim, nd.z));
    const r = Math.hypot(nd.x, nd.z), rc = trunkR0 + vr;
    if (r < rc) { const k = rc / Math.max(r, 1e-4); nd.x *= k; nd.z *= k; }
  }
  const _pp = [0, 0, 0];
  /** 고정 간격 한 걸음 */
  function simulate(dt) {
    simT += dt;
    rebuildHash();
    for (const v of vines) {
      const ns = v.nodes;
      const growing = v.state === 'grow';
      const gN = growing ? ns.length : v.g;
      const last = gN - 1;                               // 생장점(자라는 중) / 감기 시작점은 힘 대신 조향·고정
      const lo = Math.max(1, gN - V.active);
      for (let i = lo; i < last; i++) {
        const nd = ns[i], pr = ns[i - 1], nx = ns[i + 1];
        let ax = V.align * ((pr.x + nx.x) / 2 - nd.x), az = V.align * ((pr.z + nx.z) / 2 - nd.z);
        for (let sgn = 0; sgn < 2; sgn++) {
          const nb = sgn ? nx : pr;
          const dx = nb.x - nd.x, dz = nb.z - nd.z, d = Math.hypot(dx, dz);
          if (d > rest) { const k = V.attract * (d - rest) / d; ax += dx * k; az += dz * k; }
        }
        const cx = Math.floor((nd.x - HX0) / HC), cz = Math.floor((nd.z - HX0) / HC);
        for (let b = cz - 1; b <= cz + 1; b++) {
          if (b < 0 || b >= HW) continue;
          for (let a = cx - 1; a <= cx + 1; a++) {
            if (a < 0 || a >= HW) continue;
            for (let k = head[b * HW + a]; k >= 0; k = nextH[k]) {
              const q = slot[k];
              if (q === nd || (q.v === v && Math.abs(q.i - i) <= 1)) continue;
              const dx = nd.x - q.x, dz = nd.z - q.z, d2 = dx * dx + dz * dz;
              if (d2 >= R2 || d2 < 1e-8) continue;
              const d = Math.sqrt(d2), kk = V.repel * (V.repelR - d) / (V.repelR * d);
              ax += dx * kk; az += dz * kk;
            }
          }
        }
        const fl = Math.hypot(ax, az), sc = fl > V.maxStep ? V.maxStep / fl : 1;
        fx[i] = ax * sc; fz[i] = az * sc;
      }
      for (let i = lo; i < last; i++) { ns[i].x += fx[i] * V.relax; ns[i].z += fz[i] * V.relax; keepGround(ns[i]); }   // 배치 11: 덜 옮김 = 두 모양 사이 왕복(부들거림) 없음

      if (growing) {
        // 생장점: 나무 쪽으로 + 노이즈 헤맴 → 줄기에 닿으면 감기 시작
        const tip = ns[gN - 1];
        const want = Math.atan2(-tip.x, -tip.z);
        let dh = want - v.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        v.heading += (dh * V.steer + noise.noise2(v.id * 17.3, simT * V.wanderFreq) * V.wander) * dt;
        tip.x += Math.sin(v.heading) * V.tipSpeed * dt;
        tip.z += Math.cos(v.heading) * V.tipSpeed * dt;
        keepGround(tip);
        if (Math.hypot(tip.x, tip.z) < trunkR0 + vr + V.reach) {
          v.state = 'climb';
          v.g = ns.length;
          v.path = choosePath();
          const P = v.path;
          const dx = tip.x - P.P[0], dz = tip.z - P.P[2];
          v.th = Math.atan2(dx * P.B[0] + dz * P.B[2], dx * P.N[0] + dz * P.N[2]);
          v.s = 0.15;
          const c = newNode(0, 0); c.c = true;
          pathPoint(P, v.s, v.th, vr * 0.95, _pp);
          c.x = _pp[0]; c.y = _pp[1]; c.z = _pp[2];
          ns.push(c);
        }
        // 차등 성장: 길어진 마디 쪼개기 + 생장점 가까이·무작위 마디에 점 끼우기 (점 예산으로 묶음) — 땅을 기는 동안만
        v.budget = Math.min(V.nodeRate, v.budget + V.nodeRate * dt);
        for (let i = ns.length - 1; v.state === 'grow' && i >= lo && ns.length < V.groundMax && v.budget >= 1; i--) {
          const a = ns[i - 1], b = ns[i];
          if (Math.hypot(b.x - a.x, b.z - a.z) > V.maxEdge) { insertAt(v, i); v.budget -= 1; }
        }
        v.growAcc = Math.min(2, v.growAcc + V.growRate * dt);
        while (v.state === 'grow' && v.growAcc >= 1 && v.budget >= 1 && ns.length < V.groundMax) {
          v.growAcc -= 1; v.budget -= 1;
          const m = ns.length, lo2 = Math.max(1, m - V.active);
          let i;
          if (rand() < V.tipShare) i = m - 1 - Math.floor(-Math.log(1 - rand()) * V.growZone);
          else {
            for (let tries = 0; tries < 6; tries++) {
              i = lo2 + Math.floor(rand() * (m - lo2));
              const a = ns[i - 1], b = ns[i];
              if (rand() * V.maxEdge < Math.hypot(b.x - a.x, b.z - a.z)) break;
            }
          }
          insertAt(v, Math.max(lo2, Math.min(m - 1, i)));
        }
      } else if (v.state === 'climb') {
        // 감아 오름: 생장점이 나선을 따라 움직이고, 앞 점에서 rest만큼 멀어지면 그 자리에 점을 남김 (굳음)
        const step = V.climbSpeed * dt;
        const P = v.path;
        v.s += step * Math.sin(V.helix);
        const k = Math.min(P.n - 1, Math.floor(v.s / P.step));
        v.th += step * Math.cos(V.helix) / (P.R[k] + vr);
        const tip = ns[ns.length - 1];
        pathPoint(P, v.s, v.th, vr * 0.95, _pp);
        tip.x = _pp[0]; tip.y = _pp[1]; tip.z = _pp[2];
        const pr = ns[ns.length - 2];
        const prY = pr.c ? pr.y : groundY(pr.x, pr.z) + vr * V.lift;
        if (Math.hypot(tip.x - pr.x, tip.y - prY, tip.z - pr.z) > rest) {
          const c = newNode(tip.x, tip.z); c.c = true; c.y = tip.y;
          ns.push(c);
        }
        if (v.s >= P.len * v.top) v.state = 'done';
      }
    }
  }

  // ---------- 그리기 ----------
  const seg = { a: [0, 0, 0], b: [0, 0, 0], r: 0 };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _c = new THREE.Color();
  let nSeg = 0, nLeaf = 0, nFlower = 0;
  function emit(ns, { wither = 0, shake = 0, tint = 0, sink = 0, upTo = Infinity, bury = false, fade = 1 }, t) {   // fade = 굵기·잎·꽃 배율 (배치 10: 사라질 때 서서히)
    const n = Math.min(ns.length, Math.ceil(upTo));      // (피드백 2라운드) 변화 중엔 뿌리부터 upTo 점까지만 (끝이 가늘게)
    const end = Math.min(ns.length, upTo);                // (피드백 3라운드) 소수 = 마지막 마디를 그만큼만 → 끝이 매끈하게 자라남
    const fr = upTo < ns.length ? upTo - Math.floor(upTo) : 0;
    _c.copy(vineCol).offsetHSL(0, 0, tint).lerp(deadCol, wither);
    const col = _c.clone();
    let px = 0, py = 0, pz = 0;
    for (let i = 0; i < n; i++) {
      const nd = ns[i];
      let x = nd.x, y, z = nd.z;
      if (!nd.c) {
        if (shake > 0) {
          const pr = ns[Math.max(0, i - 1)], nx = ns[Math.min(n - 1, i + 1)];
          const dx = nx.x - pr.x, dz = nx.z - pr.z, dl = Math.hypot(dx, dz) || 1;
          const w = Math.sin(t * V.shake.hz * 6.283 + i * 0.45) * V.shake.amp * shake * Math.min(1, i / 10);
          x += -dz / dl * w; z += dx / dl * w;
        }
        y = groundY(x, z) + vr * V.lift;
        if (bury && i < V.bury[0]) y -= vr * V.bury[1] * (1 - i / V.bury[0]);   // (3라운드) 뿌리 끝은 흙 속에서 나옴
      } else y = nd.y;
      y -= sink;
      if (fr > 0 && i === n - 1 && i > 0) { x = px + (x - px) * fr; y = py + (y - py) * fr; z = pz + (z - pz) * fr; }
      nd.wx = x; nd.wy = y; nd.wz = z;
      if (i > 0 && nSeg < segCap) {
        const taper = upTo < ns.length ? Math.min(1, V.growTip[0] + (end - 1 - i) / V.growTip[1])   // (3라운드) 자라는 끝: 더 뾰족하게
          : Math.min(1, 0.4 + (end - 1 - i) / V.taper);
        const r = vr * taper * (1 - wither * 0.6) * fade;
        // (배치 7 a5) 마디 = 점 → 점 그대로. 이음매는 앞 마디 끝 반구가 덮음 (예전: 양 끝을 반지름 0.55배 늘려 덮음 → 꺾인 곳 납작 뚜껑이 보였음)
        let dx = x - px, dz = z - pz;
        const dl = Math.hypot(dx, y - py, dz) || 1; dx /= dl; dz /= dl;   // 잎 방향용 (수평 성분)
        seg.a[0] = px; seg.a[1] = py; seg.a[2] = pz;
        seg.b[0] = x; seg.b[1] = y; seg.b[2] = z;
        seg.r = r;
        tubes.writeAt(nSeg, seg);
        tubes.mesh.setColorAt(nSeg, col);
        nSeg++;
        // 잎: 마디 옆으로 (땅 = 옆·위로 / 감긴 = 줄기 바깥으로)
        if (nd.leaf && i < n - 1 && nLeaf < V.maxLeaves) {
          const ls = V.leafScale * (1 + nd.h * 0.4) * (1 - wither) * fade * Math.min(1, (end - 1 - i) / 4);   // 끝 뒤에서 펼쳐짐
          if (ls > 0.02) {
            if (nd.c) _d.set(nd.dx, nd.dy, nd.dz);
            else _d.set(-dz * nd.leaf, 0.55, dx * nd.leaf);
            _d.normalize();
            _p.set(x + _d.x * r * 0.8, y + _d.y * r * 0.8, z + _d.z * r * 0.8);
            _q.setFromUnitVectors(_up, _d);
            leaves.setMatrixAt(nLeaf, _m.compose(_p, _q, _s.setScalar(ls)));
            _c.copy(leafFresh).lerp(leafDry, clamp01(V.leafTint[0] + (nd.h + 0.5) * (V.leafTint[1] - V.leafTint[0]))).lerp(deadCol, wither);
            leaves.setColorAt(nLeaf, _c);
            nLeaf++;
          }
        }
      }
      if (nd.fl && nFlower < F.max) {
        const k = easeOut(clamp01(nd.fT / F.bloomDur)) * (introR < 1 ? flowerIntro(nd) : 1);   // (3라운드) 변화 끝에 하나씩 핌
        const sc = F.size / 1.04 * k * (1 - wither * 0.85) * fade;
        if (sc > 0.01) {
          if (nd.c) _d.set(nd.dx, nd.dy * 0.5 + 0.5, nd.dz).normalize();
          else {                                          // 땅 꽃: 관람자 쪽으로 기울여 꽃 얼굴이 보이게
            const cx = C.position[0] - x, cz = C.position[2] - z, cl = Math.hypot(cx, cz) || 1;
            _d.set(cx / cl * Math.sin(F.face), Math.cos(F.face), cz / cl * Math.sin(F.face));
          }
          _q.setFromUnitVectors(_up, _d);
          _q.multiply(_q2.setFromAxisAngle(_up, nd.h * 6.28));
          _p.set(x + _d.x * vr * 0.7, y + _d.y * vr * 0.7, z + _d.z * vr * 0.7);
          flowers.setMatrixAt(nFlower, _m.compose(_p, _q, _s.setScalar(sc)));
          flowers.setColorAt(nFlower++, _c.setRGB(1, 1, 1).lerp(deadCol, wither));   // 시드는 꽃은 갈색으로
        }
      }
      px = x; py = y; pz = z;
    }
  }
  function draw(t) {
    nSeg = 0; nLeaf = 0; nFlower = 0;
    if (introR < 1) { climbMax = 0; for (const v of vines) climbMax = Math.max(climbMax, v.nodes.length - groundN(v)); }
    for (const v of vines) {
      // (배치 10) 흔들림 = 짧게 올라갔다 줄어듦 (첫 프레임 최대 X) · 새로 돋은 덩굴 = 뿌리부터 자라 나옴
      const sk = v.shakeT >= 0 ? v.shakeT / V.shake.dur : -1;
      const shake = sk < 0 ? 0 : Math.min(1, sk / V.shake.attack) * (1 - sk);
      const upTo = v.bornT !== undefined && v.bornT < V.bornDur ? 1 + (v.nodes.length - 1) * ease(v.bornT / V.bornDur) : vineShow(v);
      emit(v.nodes, { shake, tint: v.tint, upTo, bury: true }, t);
    }
    for (const pc of pieces) {
      const k = clamp01((pc.t - (pc.delay ?? 0)) / (pc.dur - (pc.delay ?? 0)));   // (배치 8) 떨어진 뒤부터 시듦
      emit(pc.nodes, { wither: k, tint: pc.tint, sink: k * k * vr * 2.5, fade: clamp01((pc.dur - pc.t) / CUT.fadeOut) }, t);   // (배치 10) 지우기 전 가늘어져 사라짐
    }
    tubes.commit(nSeg);
    if (tubes.mesh.instanceColor) tubes.mesh.instanceColor.needsUpdate = true;
    leaves.count = nLeaf;
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    flowers.count = nFlower;
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  }
  // 감긴 점의 바깥 방향 (잎·꽃 방향) — 점을 남길 때 한 번
  function fixClimbDirs() {
    for (const v of vines) {
      if (!v.path) continue;
      for (let i = v.g; i < v.nodes.length; i++) {
        const nd = v.nodes[i];
        if (nd.dirSet) continue;
        const P = v.path;
        // 길 위 가장 가까운 표본 → 바깥 방향 = 점 − 길 점
        let best = 0, bd = Infinity;
        for (let k = 0; k < P.n; k += 2) {
          const d = (P.P[k * 3] - nd.x) ** 2 + (P.P[k * 3 + 1] - nd.y) ** 2 + (P.P[k * 3 + 2] - nd.z) ** 2;
          if (d < bd) { bd = d; best = k; }
        }
        const dx = nd.x - P.P[best * 3], dy = nd.y - P.P[best * 3 + 1], dz = nd.z - P.P[best * 3 + 2];
        const l = Math.hypot(dx, dy, dz) || 1;
        nd.dx = dx / l; nd.dy = dy / l; nd.dz = dz / l;
        if (i < v.nodes.length - 1) nd.dirSet = true;
      }
    }
  }

  // ---------- 이전 달 → 이 달 (피드백 2라운드 착지 · 3라운드 단계, 사용자 2026-12-10 ★): 4월 끝 → 5월 ----------
  // 착지 = 4월 끝 모습: 같은 나무의 4월 나이·배율·기울기(stages[4].tree) · 잎 마른 색 · 밭 작은 나무 4월 크기 · 덩굴 없음 · 균열 없음 · 4월 땅색.
  // 단계 (intro.raw = 시간 비례, IN.dur 초 — 한 번에 하나씩, 3라운드 "느리고 끈질기게 감아 오르는 시간 — 빠르지 않게, 버티며 올라감"):
  //   ① 나무 IN.tree: 4월 → 5월 나이·배율·기울기 (CPU treeAt, 잎 뭉치는 자라는 가지 끝을 따라) · 밭 나무도 (셰이더)
  //   ② 가뭄 IN.env·cracks: 땅·하늘·빛·먼 나무 4월 → 5월 (envIntro) · 균열이 폭 0에서 벌어짐 · 둘레 풀이 마름
  //   ③ 덩굴 IN.vines: 미리 자란 DG 결과를 땅 부분은 짧게(crawl — 둘레에서 밑동으로 기어 옴), 감긴 부분은 밑동에서부터 천천히(climb — 모든 줄기가
  //      같은 빠르기로, 멈칫멈칫 pulse) 드러냄 · 끝은 소수 마디로 매끈하게 자라고 잎은 끝 뒤에서 펼쳐짐 (시뮬은 그동안도 돎) · 밭 덩굴도 (셰이더)
  //   ④ 꽃 IN.flowers: 붉은 꽃이 하나씩 핌. 새 급한 꽃(6 s마다)·다시 돋는 덩굴은 변화가 끝난 뒤부터
  const intro = st.intro;
  const env = envIntro(intro);
  const h0 = land.heightAt(0, 0);
  const cracks = landCracks(THREE, land, null, { amount: 0, open: true });
  const tuftRing = tuftIntro(THREE, scene, 0, { from: IN.ring.from });
  const visAt = (i, age) => clamp01((age - skel.segs[i].born) / skel.segs[i].dur);
  const cAnchor = spots.map((sp, c) => {
    const t = segParam(sp.seg, sp.pos), i = sp.seg.i;
    const P = [0, 1, 2].map((j) => sp.seg.a[j] + (sp.seg.b[j] - sp.seg.a[j]) * t);
    const fp = clumpPQS[c].p;
    return { i, u: t * visAt(i, TR.age), off: [fp.x - P[0], fp.y - P[1], fp.z - P[2]] };
  });
  const finalColors = clumps.instanceColor.array.slice();
  const cur = [], byI = new Int32Array(skel.segs.length);
  const _ip = new THREE.Vector3(), _is = new THREE.Vector3(), _im = new THREE.Matrix4();
  const irand = mulberry32(5055);                      // 덩굴마다 늦음·멈칫 위상 (주인공 rand 순서를 바꾸지 않게 따로)
  const VI = IN.vines;
  let introApplied = -1, introR = 0, lastTree = -1, climbMax = 0;
  /** 멈칫멈칫 버티며 오름: 0 → 1, 빠르기 1 ± pulse (pulses번), 위상 ph */
  const pulse = (x, ph) => x - VI.pulse * (Math.sin(2 * Math.PI * VI.pulses * x + ph) - Math.sin(ph)) / (2 * Math.PI * VI.pulses);
  const groundN = (v) => (v.state === 'grow' ? v.nodes.length : v.g);
  /** 덩굴 하나의 드러난 점 수 (소수 = 끝 마디 비율, 변화 끝 = 전부) */
  function vineShow(v) {
    if (introR >= 1) return Infinity;
    if (v.lagC === undefined) { v.lagC = irand() * VI.lag; v.lagL = irand() * VI.lag; v.ph = irand() * Math.PI * 2; }
    const gN = groundN(v);
    const kc = ramp(introR - v.lagC, VI.crawl);
    if (kc < 1) return kc <= 0 ? 0 : 1 + kc * (gN - 1);
    const cN = v.nodes.length - gN;
    if (cN <= 0) return Infinity;
    const c = pulse(ramp(introR - v.lagL, VI.climb), v.ph) * climbMax;   // 모든 줄기가 같은 빠르기 (짧은 줄기는 먼저 멈춤)
    return c >= cN ? Infinity : gN + c;
  }
  /** 꽃 하나 피는 정도 (④ — 꽃마다 늦음 = 점 흔들림 값) */
  const flowerIntro = (nd) => easeOut(ramp(introR, [IN.flowers[0] + (nd.h + 0.5) * IN.flowerStagger * (IN.flowers[1] - IN.flowers[0]),
    IN.flowers[0] + ((nd.h + 0.5) * IN.flowerStagger + 1 - IN.flowerStagger) * (IN.flowers[1] - IN.flowers[0])]));
  function applyIntro(r) {
    introR = r;
    if (r >= 1) {
      bark.set(segs);
      for (let c = 0; c < NH; c++) clumps.setMatrixAt(c, _im.compose(clumpPQS[c].p, clumpPQS[c].q, clumpPQS[c].s));
      clumps.instanceColor.array.set(finalColors);
      clumps.instanceMatrix.needsUpdate = true;
      clumps.instanceColor.needsUpdate = true;
      clumps.computeBoundingSphere();
      FU.uFGrow.value = 1; FU.uFTintK.value = 0;
      if (fVineMat) fVineMat.userData.U.uVineK.value = 1;
      cracks.set(1);
      tuftRing?.set(1);
      return;
    }
    // ① 나무: 4월 나이·배율·기울기 → 5월 (이 단계 밖에선 다시 만들지 않음)
    const e = ease(ramp(r, IN.tree.k));
    if (e !== lastTree) {
      lastTree = e;
      const P4 = PREV.tree;
      const age = lerp(P4.age, TR.age, e), sc = lerp(P4.scale, TR.scale, e), rs = sc / TR.scale;
      const baseNow = h0 - lerp(P4.sink, TR.sink, e);
      treeAt(skel, { ...OT, age, scale: sc, lean: lerp(P4.lean, TR.lean, e), leanAz: lerp(P4.leanAz, TR.leanAz, e), out: cur });
      byI.fill(-1);
      cur.forEach((sg, j) => { sg.a[1] += baseNow; sg.b[1] += baseNow; byI[sg.i] = j; });
      bark.set(cur);
      for (let c = 0; c < NH; c++) {                         // 잎 뭉치: 드러난 가장 깊은 조상 마디의 끝을 따라 (4월 가지 끝에 모여 있다 갈라짐)
        const A = cAnchor[c];
        let i = A.i;
        while (i >= 0 && byI[i] < 0) i = skel.segs[i].parent;
        if (i < 0) { clumps.setMatrixAt(c, _im.makeScale(0, 0, 0)); continue; }
        const sg = cur[byI[i]];
        let f = 1;
        if (i === A.i) { const vn = visAt(i, age); f = Math.min(A.u, vn) / Math.max(vn, 1e-6); }
        _ip.set(sg.a[0] + (sg.b[0] - sg.a[0]) * f + A.off[0] * rs, sg.a[1] + (sg.b[1] - sg.a[1]) * f + A.off[1] * rs, sg.a[2] + (sg.b[2] - sg.a[2]) * f + A.off[2] * rs);
        clumps.setMatrixAt(c, _im.compose(_ip, clumpPQS[c].q, _is.copy(clumpPQS[c].s).multiplyScalar(rs)));
      }
      clumps.instanceMatrix.needsUpdate = true;
      clumps.computeBoundingSphere();
    }
    const kl = ease(ramp(r, IN.leaves.k)), ca = clumps.instanceColor.array;
    for (let c = 0; c < NC * 3; c += 3) {
      ca[c] = lerp(fromLeaf.r, finalColors[c], kl); ca[c + 1] = lerp(fromLeaf.g, finalColors[c + 1], kl); ca[c + 2] = lerp(fromLeaf.b, finalColors[c + 2], kl);
    }
    clumps.instanceColor.needsUpdate = true;
    FU.uFGrow.value = ramp(r, IN.field.k);
    FU.uFTintK.value = 1 - kl;
    // ② 가뭄
    env.set(ease(ramp(r, IN.env)));
    cracks.set(ease(ramp(r, IN.cracks)));
    tuftRing?.set(ease(ramp(r, IN.ring.k)));
    // ③ 밭 덩굴 (주인공 덩굴은 draw의 vineShow)
    if (fVineMat) fVineMat.userData.U.uVineK.value = ramp(r, IN.fieldVines.k);
  }
  applyIntro(0);

  // ---------- (배치 8) 끊는 손맛: 섬유질 튐 + 잘린 덩굴이 처지고 떨어짐 ----------
  const FB = CUT.fibers, RP = CUT.rope;
  const fiber = (() => {
    const N = FB.pool;
    const g = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const A = {
      aStart: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3),
      aVel: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3),
      aAxis: new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3),
      aLife: new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4),
      aColor: new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3),
      aSpin: new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2),
    };
    for (let k = 0; k < N; k++) A.aLife.array[k * 4] = -1e4;           // 처음엔 다 죽음
    for (const [n, a] of Object.entries(A)) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    g.instanceCount = N;
    const U = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uG: { value: FB.g } }]);
    const mat = new THREE.ShaderMaterial({
      name: 'm05_fibers', uniforms: U, vertexShader: FIBER_VERT, fragmentShader: FIBER_FRAG, fog: true, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'm05_fibers';
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    scene.add(mesh);
    const cols = FB.colors.map((c) => new THREE.Color(c));
    const frand = mulberry32(5151);
    let head = 0, clock = 0;
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _o = new THREE.Vector3(), _v = new THREE.Vector3();
    return {
      mesh,
      /** 끊긴 자리 p, 덩굴 방향 t(정규화), 바깥 방향 o(줄기에서 바깥, 땅이면 위) */
      burst(p, t, o) {
        const gy = groundY(p.x, p.z);
        for (let k = 0; k < FB.per; k++) {
          const i = head; head = (head + 1) % N;
          // 방향 = 바깥 + 위 + 덩굴 양 끝 쪽으로 퍼짐 (잘린 두 끝에서 튐)
          _v.copy(o).multiplyScalar(0.7 + frand() * 0.6)
            .addScaledVector(t, (frand() < 0.5 ? -1 : 1) * (0.3 + frand() * 0.9))
            .add(_a.set(frand() - 0.5, frand() - 0.5, frand() - 0.5).multiplyScalar(FB.spread));
          _v.y += FB.up;
          _v.normalize().multiplyScalar(lerp(FB.speed[0], FB.speed[1], frand()));
          _b.set(frand() - 0.5, frand() - 0.5, frand() - 0.5).normalize();
          A.aStart.setXYZ(i, p.x + (frand() - 0.5) * vr * 0.6, p.y + (frand() - 0.5) * vr * 0.6, p.z + (frand() - 0.5) * vr * 0.6);
          A.aVel.setXYZ(i, _v.x, _v.y, _v.z);
          A.aAxis.setXYZ(i, _b.x, _b.y, _b.z);
          A.aLife.setXYZW(i, clock + frand() * FB.stagger, lerp(FB.life[0], FB.life[1], frand()), lerp(FB.len[0], FB.len[1], frand()), lerp(FB.wid[0], FB.wid[1], frand()));
          const c = cols[Math.floor(frand() * cols.length)];
          A.aColor.setXYZ(i, c.r, c.g, c.b);
          A.aSpin.setXY(i, lerp(FB.spin[0], FB.spin[1], frand()) * (frand() < 0.5 ? -1 : 1), gy + 0.01);
        }
        for (const a of Object.values(A)) a.needsUpdate = true;
      },
      update(dt) { clock += dt; U.uT.value = clock; },
      dispose() { base.dispose(); },
    };
  })();

  /**
   * 잘린 조각 하나를 줄 (verlet) 로: ns[0] = 잘린 끝. 감겨 있던 점은 처음엔 붙어 있다가 잘린 끝에서부터 peel점/s로 떨어짐 (free개까지).
   * 땅 점은 처음부터 자유 (땅 위에 누워 있음). 잘린 끝 몇 점에 튕김 (away = 잘린 맞은편에서 멀어지는 방향).
   */
  const ropeRand = mulberry32(5252);                  // 주인공 rand 순서를 바꾸지 않게 따로
  function ropePiece(ns, wasC, path, free, away) {
    const n = ns.length;
    const r = {
      n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), ox: new Float32Array(n), oy: new Float32Array(n), oz: new Float32Array(n),
      L: new Float32Array(n), rel: new Float32Array(n), pk: new Int32Array(n), path, nodes: ns,
    };
    let climbK = 0;
    for (let i = 0; i < n; i++) {
      const nd = ns[i];
      r.x[i] = r.ox[i] = nd.wx; r.y[i] = r.oy[i] = nd.wy; r.z[i] = r.oz[i] = nd.wz;
      if (i > 0) r.L[i] = Math.hypot(nd.wx - ns[i - 1].wx, nd.wy - ns[i - 1].wy, nd.wz - ns[i - 1].wz);
      if (wasC[i]) {                                   // 감긴 점: 잘린 끝 쪽 free개까지만 떨어짐 (나머지는 감긴 채 시듦)
        r.rel[i] = climbK < free ? climbK / RP.peel + ropeRand() * RP.peelJitter : Infinity;
        climbK++;
      } else r.rel[i] = 0;
      r.pk[i] = -1;
      if (path) {                                      // 줄기 길 위 가장 가까운 표본 (밀어내기 — 그 뒤로는 둘레만 찾음)
        let best = 0, bd = Infinity;
        for (let k = 0; k < path.n; k += 2) {
          const d = (path.P[k * 3] - nd.wx) ** 2 + (path.P[k * 3 + 1] - nd.wy) ** 2 + (path.P[k * 3 + 2] - nd.wz) ** 2;
          if (d < bd) { bd = d; best = k; }
        }
        r.pk[i] = best;
      }
    }
    // 튕김: 잘린 끝 RP.recoilN점, 멀어질수록 약하게 (위로 조금)
    for (let i = 0; i < Math.min(n, RP.recoilN); i++) {
      const w = RP.recoil * (1 - i / RP.recoilN) * RP.sub;
      r.ox[i] -= away[0] * w; r.oy[i] -= (away[1] + RP.recoilUp) * w; r.oz[i] -= away[2] * w;
    }
    return r;
  }
  function stepRope(r, t) {
    const n = r.n, h = RP.sub, gg = RP.g * h * h, P = r.path;
    for (let i = 0; i < n; i++) {
      if (t < r.rel[i]) continue;                      // 아직 붙어 있음
      const vx = (r.x[i] - r.ox[i]) * RP.damp, vy = (r.y[i] - r.oy[i]) * RP.damp, vz = (r.z[i] - r.oz[i]) * RP.damp;
      r.ox[i] = r.x[i]; r.oy[i] = r.y[i]; r.oz[i] = r.z[i];
      r.x[i] += vx; r.y[i] += vy - gg; r.z[i] += vz;
    }
    for (let it = 0; it < RP.iters; it++) {
      for (let i = 1; i < n; i++) {
        const fa = t >= r.rel[i - 1], fb = t >= r.rel[i];
        if (!fa && !fb) continue;
        const dx = r.x[i] - r.x[i - 1], dy = r.y[i] - r.y[i - 1], dz = r.z[i] - r.z[i - 1];
        const d = Math.hypot(dx, dy, dz) || 1e-6, e = (d - r.L[i]) / d;
        const wa = fa ? (fb ? 0.5 : 1) : 0, wb = fb ? (fa ? 0.5 : 1) : 0;
        r.x[i - 1] += dx * e * wa; r.y[i - 1] += dy * e * wa; r.z[i - 1] += dz * e * wa;
        r.x[i] -= dx * e * wb; r.y[i] -= dy * e * wb; r.z[i] -= dz * e * wb;
      }
      for (let i = 0; i < n; i++) {
        if (t < r.rel[i]) continue;
        // 줄기·가지에서 밀어냄 (그 조각이 감던 길의 둘레 표본만)
        if (P && r.pk[i] >= 0) {
          let k0 = r.pk[i], bd = Infinity;
          for (let k = Math.max(0, r.pk[i] - 3); k <= Math.min(P.n - 1, r.pk[i] + 3); k++) {
            const d = (P.P[k * 3] - r.x[i]) ** 2 + (P.P[k * 3 + 1] - r.y[i]) ** 2 + (P.P[k * 3 + 2] - r.z[i]) ** 2;
            if (d < bd) { bd = d; k0 = k; }
          }
          r.pk[i] = k0;
          const rr = P.R[k0] + vr * 0.9, d = Math.sqrt(bd);
          if (d < rr && d > 1e-5) {
            const k = rr / d;
            r.x[i] = P.P[k0 * 3] + (r.x[i] - P.P[k0 * 3]) * k; r.y[i] = P.P[k0 * 3 + 1] + (r.y[i] - P.P[k0 * 3 + 1]) * k; r.z[i] = P.P[k0 * 3 + 2] + (r.z[i] - P.P[k0 * 3 + 2]) * k;
          }
        }
        // 땅: 위로 밀고 옆 미끄럼을 줄임
        const gy = groundY(r.x[i], r.z[i]) + vr * V.lift;
        if (r.y[i] < gy) {
          r.y[i] = gy;
          r.ox[i] += (r.x[i] - r.ox[i]) * RP.friction; r.oz[i] += (r.z[i] - r.oz[i]) * RP.friction;
          if (r.oy[i] < gy) r.oy[i] = gy;
        }
      }
    }
  }
  /** 조각 시뮬 (고정 걸음) → 점 자리 (emit은 감긴 점처럼 nd.x·y·z를 그대로 씀) */
  let ropeAcc = 0;
  function stepPieces(dt) {
    ropeAcc = Math.min(ropeAcc + dt, RP.sub * RP.maxSub);
    while (ropeAcc >= RP.sub) {
      ropeAcc -= RP.sub;
      for (const pc of pieces) if (pc.rope && pc.t < pc.delay + 0.5) { pc.rt += RP.sub; stepRope(pc.rope, pc.rt); }
    }
    for (const pc of pieces) {
      const R = pc.rope;
      if (!R) continue;
      for (let i = 0; i < R.n; i++) { const nd = R.nodes[i]; nd.x = R.x[i]; nd.y = R.y[i]; nd.z = R.z[i]; }
    }
  }

  // ---------- 인터랙션 ----------
  let cut = 0, alive = true, stamped = false, bloomT = 0;
  const respawns = [];
  const _ray = new THREE.Ray(), _v = new THREE.Vector3();
  function pick(ray) {
    let best = null, bestI = 0, bestD = Infinity;
    for (const v of vines) {
      const ns = v.nodes;
      for (let i = 0; i < ns.length; i++) {
        const nd = ns[i];
        let d = Math.sqrt(ray.distanceSqToPoint(_v.set(nd.wx, nd.wy, nd.wz)));
        if (nd.fl) d -= F.size * 0.3;                     // 꽃 둘레도 그 덩굴로
        d *= v.urgent ? CUT.urgentBias : 1;
        if (d < bestD) { bestD = d; best = v; bestI = i; }
      }
    }
    return bestD < CUT.pickR ? { v: best, i: bestI } : null;
  }
  const _cp = new THREE.Vector3(), _ct = new THREE.Vector3(), _co = new THREE.Vector3();
  function cutVine(v, i) {
    const ns = v.nodes;
    i = Math.min(ns.length - 3, Math.max(2, i));
    vines.splice(vines.indexOf(v), 1);
    const wasC = ns.map((nd) => nd.c);
    // (배치 8) 섬유질: 잘린 점 i 자리에서 — 덩굴 방향 · 바깥(감긴 데면 줄기에서 바깥, 땅이면 위)
    const a = ns[i - 1], b = ns[i + 1], m = ns[i];
    _cp.set(m.wx, m.wy, m.wz);
    _ct.set(b.wx - a.wx, b.wy - a.wy, b.wz - a.wz).normalize();
    if (m.c) _co.set(m.dx, m.dy, m.dz); else _co.set(0, 1, 0);
    fiber.burst(_cp, _ct, _co);
    for (const nd of ns) { nd.x = nd.wx; nd.z = nd.wz; nd.y = nd.wy; nd.c = true; }   // 조각 = 지금 자리 (emit이 그대로 씀)
    // (배치 8) 줄: 잘린 쪽 = 잘린 끝부터 떨어져 늘어지고 땅에 닿음 · 뿌리 쪽 = 잘린 끝 몇 점만 처짐. 시듦은 떨어진 뒤(delay)부터
    const tip = ns.slice(i), root = ns.slice(0, i);   // (배치 10) 잘린 점 i(꽃)는 잘린 쪽에 남아 시듦 (한 번에 사라지지 않게)    // 그리기 순서는 그대로 (끝이 가늘게) · 뿌리 쪽 줄은 잘린 끝부터 거꾸로
    const awayT = [_ct.x, _ct.y, _ct.z], awayR = [-_ct.x, -_ct.y, -_ct.z];
    pieces.push({ nodes: tip, t: 0, rt: 0, delay: RP.tipDelay, dur: RP.tipDelay + CUT.tipDur, tint: v.tint,     // 잘린 쪽: 빨리 시듦
      rope: ropePiece(tip, wasC.slice(i), v.path, RP.tipFree, awayT) });
    pieces.push({ nodes: root, t: 0, rt: 0, delay: RP.rootDelay, dur: RP.rootDelay + CUT.rootDur, tint: v.tint,  // 뿌리 쪽: 천천히
      rope: ropePiece(root.slice().reverse(), wasC.slice(0, i).reverse(), v.path, RP.rootFree, awayR) });
    respawns.push(CUT.respawn);
    cut++;
    if (cut >= CUT.goal) {
      ctx.ui.setHint(`급한 덩굴 다섯 줄기를 끊어 냈습니다. (${CUT.goal} / ${CUT.goal})`);
      if (!stamped && alive) { stamped = true; patienceT = 0; ctx.ui.stamp(); startWave(); }   // + 공용 stampBeat ('yof:stamp')
    } else ctx.ui.setHint(`붉은 꽃이 핀 덩굴을 끊었습니다. (${cut} / ${CUT.goal})`);
  }

  // ---------- 시작 상태: 미리 자람 ----------
  {
    const off = rand() * Math.PI * 2;
    for (let k = 0; k < V.count; k++) spawnVine(off + (k + rnd(0.15, 0.85)) / V.count * Math.PI * 2);
    const steps = Math.round(V.preSim / V.sim.dt);
    for (let k = 0; k < steps; k++) simulate(V.sim.dt);
    // 처음 급한 덩굴: 관람자 쪽(+Z) 뿌리를 먼저
    const order = vines.slice().sort((a, b) => b.nodes[0].z - a.nodes[0].z);
    for (let k = 0; k < Math.min(F.startUrgent, order.length); k++) {
      bloom(order[k * 2 % order.length]);
    }
    for (const v of vines) for (const nd of v.nodes) if (nd.fl) nd.fT = F.bloomDur;
    fixClimbDirs();
    draw(0);
  }

  // ---------- (배치 7 a3) 도장 순간: 줄기 위에 꽃 한 송이가 피어오름 (급한 붉은 꽃과 다른 색 — 급한 일을 걷어 낸 뒤 버틴 나무에 핀 것) ----------
  const PF = S.stampFx;
  const patience = new THREE.Mesh(flowerGeometry(THREE, PF), new THREE.MeshStandardMaterial({
    name: 'm05_patience_flower', vertexColors: true, roughness: 0.5, side: THREE.DoubleSide,
    emissive: new THREE.Color(PF.emissive), emissiveIntensity: 0,
  }));
  patience.name = 'm05_patience_flower';
  patience.raycast = () => {};
  patience.visible = false;
  {
    const tp = trunkTop.b, out = trunkTop.r + PF.out;
    const cx = C.position[0] - tp[0], cz = C.position[2] - tp[2], cl = Math.hypot(cx, cz) || 1;
    patience.userData.base = new THREE.Vector3(tp[0] + cx / cl * out, tp[1] + PF.y, tp[2] + cz / cl * out);
    patience.userData.dir = new THREE.Vector3(C.position[0], C.position[1], C.position[2]).sub(patience.userData.base).normalize()
      .lerp(new THREE.Vector3(0, 1, 0), 1 - PF.face).normalize();       // 꽃 얼굴 = 관람자 쪽으로 face만큼
    patience.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), patience.userData.dir);
    patience.position.copy(patience.userData.base);
  }
  scene.add(patience);
  const patienceQ = patience.quaternion.clone();
  let patienceT = -1;
  function stepPatience(dt) {
    if (patienceT < 0) return;
    patienceT += dt;
    const k = clamp01(patienceT / PF.dur);
    const g = easeOut(k);
    patience.visible = true;
    patience.scale.setScalar(PF.size / 1.04 * Math.max(1e-3, g) * (1 + PF.pop * Math.sin(Math.PI * k)));
    patience.position.copy(patience.userData.base).addScaledVector(patience.userData.dir, -PF.rise * (1 - g));   // 줄기 쪽에서 밀고 나오며 핌
    patience.quaternion.copy(patienceQ).multiply(_q2.setFromAxisAngle(_up, PF.spin * (1 - g)));   // _q2·_up = draw()와 같은 임시 (값만 씀)
    patience.material.emissiveIntensity = PF.glow[0] + (PF.glow[1] - PF.glow[0]) * Math.sin(Math.PI * Math.min(1, patienceT / PF.glowDur));
    if (patienceT >= Math.max(PF.dur, PF.glowDur)) { patience.material.emissiveIntensity = PF.glow[0]; patienceT = -1; }
  }

  // ---------- (배치 12, 사용자 2026-12-12 피드백) 도장 뒤 밭 나무 물결 ----------
  //   FF.delay초 뒤 주인공에서 거리 차례로 그루마다 FF.grow초에 배율 × FF.scale (CPU 인스턴스 행렬 — 가지·잎·감긴 덩굴 같이, 밑동 기준)
  //   → 다 커진 그루부터 잎 뭉치가 바람에 날아감 (셰이더 uFlyT). 한 번 시작하면 이 무대 동안 그대로 (되돌리지 않음)
  let waveT = -1, waveGrown = false;
  const _wm = new THREE.Matrix4(), _ws = new THREE.Vector3();
  function startWave() {
    if (waveT >= 0 || !fLeaf) return;
    waveT = 0;
    fLeaf.frustumCulled = false;                            // 날아간 뭉치가 경계 구 밖으로 — 잘리지 않게
  }
  function stepWave(dt) {
    if (waveT < 0) return;
    waveT = Math.min(waveT + dt, waveEnd);
    FLY.uFlyT.value = waveT;
    if (waveGrown) return;
    let all = true;
    const NV = FT.vines.variants;
    fPQS.forEach((P, i) => {
      const k = ease(clamp01((waveT - fWaveT0[i]) / FF.grow));
      if (k < 1) all = false;
      _wm.compose(P.p, P.q, _ws.copy(P.s).multiplyScalar(lerp(1, FF.scale, k)));
      fBark.setMatrixAt(i, _wm);
      fLeaf.setMatrixAt(i, _wm);
      fVines[i % NV]?.setMatrixAt(Math.floor(i / NV), _wm);
    });
    for (const im of [fBark, fLeaf, ...fVines]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
    waveGrown = all;
  }

  // ---------- (배치 8) 가뭄 땅 아지랑이 (화면 아래 1/3, 아주 옅게) — ② 가뭄 단계와 함께 차오름 ----------
  const HZ = S.haze;
  const heat = heatPass(THREE, st, { band: [HZ.band, 2, 3], wave: HZ.wave });
  let clock = 0;

  let acc = 0;
  return {
    scene,
    warm: (r) => heat.warm(r),
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    intro,
    update(dt, t) {
      const end = ctx.perf.time('m05');
      intro.update(dt);
      if (intro.raw !== introApplied) { applyIntro(intro.raw); introApplied = intro.raw; }
      acc += dt;
      let sub = 0;
      while (acc >= V.sim.dt && sub < V.sim.maxSub) { simulate(V.sim.dt); acc -= V.sim.dt; sub++; }
      if (sub === V.sim.maxSub) acc = 0;
      for (const v of vines) {
        for (const nd of v.nodes) if (nd.fl && nd.fT < F.bloomDur) nd.fT += dt;
        if (v.shakeT >= 0) { v.shakeT += dt; if (v.shakeT >= V.shake.dur) v.shakeT = -1; }
        if (v.bornT !== undefined && v.bornT < V.bornDur) v.bornT += dt;
      }
      for (let k = pieces.length - 1; k >= 0; k--) { pieces[k].t += dt; if (pieces[k].t >= pieces[k].dur) pieces.splice(k, 1); }
      stepPieces(dt);                                   // (배치 8) 잘린 조각 줄 시뮬
      fiber.update(dt);
      // 급한 일이 계속 생김: 덩굴 하나에 붉은 꽃 (동시에 maxUrgent까지) — 변화가 끝난 뒤부터
      if (intro.done) bloomT += dt;
      if (bloomT >= F.every) {
        bloomT = 0;
        const urgentN = vines.filter((v) => v.urgent).length;
        const cand = vines.filter((v) => !v.urgent && v.nodes.length > F.minNodes);
        if (urgentN < F.maxUrgent && cand.length) bloom(cand[Math.floor(rand() * cand.length)]);
      }
      for (let k = respawns.length - 1; k >= 0 && intro.done; k--) {
        respawns[k] -= dt;
        if (respawns[k] <= 0) { respawns.splice(k, 1); if (vines.length < V.maxVines) spawnVine(rand() * Math.PI * 2).bornT = 0; }   // (배치 10) 자라 나옴
      }
      if (sub) fixClimbDirs();
      draw(t);
      stepPatience(dt);
      stepWave(dt);
      clock += dt;
      heat.update(clock, ctx.renderer);
      heat.set({ bottom: HZ.on ? HZ.amp * (intro.done ? 1 : ease(ramp(intro.raw, IN.env))) : 0 });
      end();
    },
    onEnter() { intro.start(); },
    onExit() { alive = false; },
    onPointer(ev) {
      if (ev.type !== 'down' || ev.button !== 0 || !alive) return;
      if (!intro.done) { intro.skip(); return; }        // 변화 중 클릭 (★): 남은 변화를 빨리 감기만 (배치 10) — 끊기로 세지 않음
      _ray.copy(ev.ray);
      const hit = pick(_ray);
      if (!hit) return;
      if (hit.v.urgent) cutVine(hit.v, hit.i);
      else {
        hit.v.shakeT = 0;          // 급하지 않은 덩굴: 흔들리기만 (계속 감아 오름)
        ctx.ui.setHint(`꽃이 없는 덩굴은 끊기지 않습니다. 붉은 꽃을 찾아 보세요. (${Math.min(cut, CUT.goal)} / ${CUT.goal})`);
      }
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() { alive = false; fieldExtra.forEach((m) => m.dispose()); fiber.dispose(); st.dispose(); },   // 열 패스 = composer가 정리
  };
}
