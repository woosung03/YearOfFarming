// 6월 열의 — 폭발 성장하는 나무 (배치 6 wt-a). SoT = design-works/m06.md §C안 무대 · §배치 6 구현
// 한여름 땡볕 큰 둔덕 밭(6월 땅 — 작물 줄) 가운데 5월보다 자란 같은 나무(1학기 한 그루 골격의 나이 4.0, ≈11 m, 싱싱한 잎 뭉치).
// 주인공 = 폭발 성장하는 나무, 알고리즘 = Space Colonization(#13) 하나:
//   하늘에 떠 있는 빛 점 1000개 = 유인점 = 해야 할 일(커밋). 각 유인점은 가장 가까운 가지 마디를 끌고(influence 안),
//   끌린 마디는 끄는 유인점들의 평균 방향으로 한 마디(step) 뻗음. 닿은(kill 거리) 유인점은 사라짐 = 커밋 하나.
//   굵기 = 파이프 모델(골격 + 새 가지 한 그래프 — 가지가 늘수록 줄기도 굵어짐).
// 인터랙션: 나무(또는 빛 점 덩어리)를 누르고 있는 동안 = 성장(초당 세대). 열이 차면(heatTime s) 짧은 밤(1.5시간 = nightDur s) → 새벽에 다시.
//   안내 "커밋 n / 1000", ≈970에서 도장. 나무가 보이는 위쪽을 채우면 카메라가 물러남(ctx.view).
// 효과(알고리즘으로 세지 않음): 새 가지 끝 불티, 밤에 잎 처짐·빛 점 밝아짐, 열기 → 하늘 하얗게.
// 착지 (피드백 2라운드, 사용자 2026-12-10 ★): 5월 끝 모습(덩굴 감긴 마른 나무 · 누런 잎 · 갈라진 땅)에서 시작 → onEnter 뒤 intro.dur 초에
//   6월 모습 → 그다음 지금 인터랙션 그대로. 변화 중 누르기 = 남은 변화 빨리 감기(skip — 배치 10)만 (성장으로 세지 않음).
//   (피드백 3라운드 ★ "열의 = 메마름을 털어내고 터져 나오는 기운 — 가장 빠르고 힘찬 변화") 단계: 덩굴이 마르고 끝부터 흘러내려 땅에 쌓였다
//   가라앉음 → 마른 뭉치가 잎으로 터져 흩날리고 같은 가지 끝에 초록 뭉치가 돋음 → 나무 폭발 성장(불티) → 초록이 나무에서 바깥으로 물결처럼
//   번짐(땅색·균열 닫힘·작물·둘레 풀) → 빛 점(커밋)이 수관에서 솟아 제자리로.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m06.js (ctx.config.stages[6]) · 나무 골격 = stages[4].oneTree
import { buildStage, skyColors, createLights, offFlag } from './_stage.js';
import {
  barkMaterial, createBranches, treeSkeleton, treeAt, tipSpots, leafClumpGeometry, clumpMaterial,
  fieldSpots, fieldMatrices, mergeBranches, mergeClumps, fieldGrowUniforms, fieldGrowMaterial, fieldGrowDepth,
  vineGeometry, vineMaterial, segParam, fieldTintOrder,
} from './_tree.js';
import { ramp, tuftIntro, landCracks, envIntro, landWave } from './_intro1.js';
import { mulberry32 } from '../src/algo/noise.js';
import { heatPass } from './m05.js';                     // (배치 8) 열 패스 공용 (5월 아지랑이와 같은 셰이더 — 6월은 화면 가장자리)

export const month = 6;

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

// ---------- (배치 8) tri 줄이기 — _tree.js는 얼어 있어 무대 쪽에서 ----------
// 잎 뭉치 geometry(잎 한 장 = 정점 8개 · 삼각형 8개, _tree.js LEAF_UV 순서: 0 밑 · 1·2 왼 · 3 끝 · 4·5 오른 · 6·7 가운데 맥)를
// 삼각형 4개로 다시 묶음 (가운데 맥 0 → 3 접힘은 남김 · 감김 방향 그대로). stride = 잎 몇 장마다 하나 (그림자 대역용)
const LEAF_LOD = [0, 2, 1, 0, 3, 2, 0, 4, 5, 0, 5, 3];
function leafLodIndex(THREE, geo, stride = 1) {
  const nLeaf = geo.attributes.position.count / 8;
  if (!Number.isInteger(nLeaf)) return null;              // 잎 정점 수가 바뀌었으면 손대지 않음
  const idx = new Uint32Array(Math.ceil(nLeaf / stride) * LEAF_LOD.length);
  let k = 0;
  for (let j = 0; j < nLeaf; j += stride) for (const v of LEAF_LOD) idx[k++] = j * 8 + v;
  return new THREE.BufferAttribute(idx.subarray(0, k), 1);
}
/** 그림자만 드리우는 대역 (층 1 — 장면 카메라는 층 0만 그림 · 그림자 빛 카메라에 층 1을 켬). 원본과 인스턴스 행렬·색을 같이 씀 */
function shadowProxy(THREE, src, geo, depthMat) {
  const im = new THREE.InstancedMesh(geo, src.material, src.count);
  im.instanceMatrix = src.instanceMatrix;
  if (src.instanceColor) im.instanceColor = src.instanceColor;
  im.name = `${src.name}_shadow`;
  im.layers.set(1);
  im.castShadow = true;
  im.receiveShadow = false;
  im.frustumCulled = false;
  im.raycast = () => {};
  if (depthMat) im.customDepthMaterial = depthMat;
  return im;
}

/** 배치 12: 위 뚜껑만 있는 원통 (반지름 1, 높이 0 → 1) — 열린 원통 끝의 빈 테두리가 가는 자식 옆으로 보이던 것을 덮음.
 *  아래 끝은 부모 안에 묻히므로 안 막음 (삼각형 radial개만 더) */
function cappedCylinder(THREE, radial) {
  const g = new THREE.CylinderGeometry(1, 1, 1, radial, 1, false);
  const bottom = g.groups[2];                               // 몸통 · 위 뚜껑 · 아래 뚜껑 순서
  if (bottom) g.setIndex(Array.from(g.index.array.subarray(0, bottom.start)));
  g.clearGroups();
  g.translate(0, 0.5, 0);
  return g;
}

// 밭 작은 나무 자람 셰이더 = _tree.js fieldGrow* (피드백 1라운드 6월 것을 피드백 2라운드에 4·5·6월 공용으로 옮김)

/** 유인점 = 빛 점 (일반 섞기 — 하얀 한낮 하늘에서도 금빛 원으로 보임, 밤엔 밝기 > 1 → 빛 번짐) */
function attractorPoints(THREE, n, A) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), alive = new Float32Array(n), seed = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aAlive', new THREE.BufferAttribute(alive, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uColor: { value: new THREE.Color(A.color) }, uK: { value: A.day }, uSize: { value: A.size }, uScale: { value: 600 },
    uTime: { value: 0 }, uTw: { value: A.twinkle },
    // (피드백 3라운드) 착지 변화 끝에 수관 가운데 uFrom에서 솟아 제자리로 (점마다 aSeed × uFlyStag 늦게 · 빠르게 나가 천천히 멈춤). 1 = 제자리
    uFly: { value: 1 }, uFlyStag: { value: 0.6 }, uFrom: { value: new THREE.Vector3() },
  };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    name: 'm06_attractors', uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aAlive, aSeed; uniform float uSize, uScale, uTime, uTw, uFly, uFlyStag; uniform vec3 uFrom; varying float vA, vTw;
      void main() {
        float p = clamp((uFly - aSeed * uFlyStag) / (1.0 - uFlyStag), 0.0, 1.0), e = 1.0 - (1.0 - p) * (1.0 - p) * (1.0 - p);
        vA = p > 0.0 ? aAlive : 0.0;
        vTw = 1.0 - uTw + uTw * (0.5 + 0.5 * sin(uTime * (1.3 + aSeed) + aSeed * 40.0));
        vec4 mv = modelViewMatrix * vec4(mix(uFrom, position, e), 1.0);
        gl_PointSize = vA > 0.01 ? max(2.0, uSize * uScale / -mv.z) * (0.35 + 0.65 * e) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uK; varying float vA, vTw;
      void main() {
        if (vA <= 0.01) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = 1.0 - smoothstep(0.25, 0.55, d);
        float halo = 1.0 - smoothstep(0.3, 1.0, d);
        float a = vA * max(core, halo * 0.35);
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor * uK * vTw * mix(0.8, 1.25, core), a);
        #include <colorspace_fragment>
      }`,
  }));
  pts.name = 'm06_attractors';
  pts.frustumCulled = false;
  pts.raycast = () => {};
  return { pts, pos, alive, seed, uniforms, geo };
}

/** 배치 12: 불티 점 (공용 _fx.js createGlowPoints를 대신 — 부드러운 둥근 빛 · 화면 크기 비례 · 작으면 굳은 점 대신 흐리게).
 *  alpha = 칸마다 0..1 (무대가 나타남·사라짐을 칠함 — 0 = 안 그림). 덧셈 섞기 */
function sparkPoints(THREE, cap, SP) {
  const pos = new Float32Array(cap * 3), alpha = new Float32Array(cap);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const uniforms = {
    uAlpha: { value: SP.opacity }, uSize: { value: SP.size }, uScale: { value: 600 }, uMinPx: { value: SP.minPx },
    uColor: { value: new THREE.Color(SP.color) },
  };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    name: 'm06_sparks', uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aAlpha; uniform float uSize, uScale, uMinPx; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float px = uSize * uScale / max(-mv.z, 0.01) * (0.6 + 0.4 * aAlpha);   // 사라질 때 조금 작아짐
        float k = clamp(px / uMinPx, 0.0, 1.0);
        vA = aAlpha * k * k;                                // uMinPx보다 작으면 그 크기로 그리되 흐리게 (빛 양 비례)
        gl_PointSize = vA > 0.003 ? max(px, uMinPx) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; uniform vec3 uColor; varying float vA;
      void main() {
        if (vA <= 0.003) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d2 = dot(c, c) * 4.0;                         // 0 가운데 → 1 가장자리
        if (d2 >= 1.0) discard;
        float a = (exp(-d2 * 3.5) - 0.0302) / 0.9698;       // 가우스 — 가장자리에서 0으로 (테두리 없음)
        gl_FragColor = vec4(uColor, uAlpha * vA * a);
      }`,
  }));
  points.frustumCulled = false;
  points.raycast = () => {};
  return {
    points, pos, alpha, uniforms,
    commit() {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    },
  };
}

/** (피드백 3라운드) 떨어지는 마른 잎 — 마른 뭉치가 터질 때 흩어져 팔랑이며 내려앉고, 잠깐 누웠다 땅에 가라앉음 (사라지지 않고 묻힘).
 *  인스턴스 잎 한 장 = 가운데 맥으로 접힌 마름모. P = intro.fall 수치. spawn은 착지 변화 중에만, step은 다 묻힐 때까지 (변화가 끝난 뒤에도) */
function leafFall(THREE, scene, land, cap, P) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, -0.5, 0.42, 0.12, -0.05, 0, 0, 0.5,
    0, 0, -0.5, 0, 0, 0.5, -0.42, 0.12, -0.05,
  ], 3));
  g.computeVertexNormals();
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ name: 'm06_fall_leaf', roughness: 0.85, side: THREE.DoubleSide }), Math.max(1, cap));
  im.name = 'm06_intro_fall_leaves';
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  im.raycast = () => {};
  im.visible = false;
  im.receiveShadow = true;
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _qf = new THREE.Quaternion();
  const _a = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < cap; i++) { im.setMatrixAt(i, zero); im.setColorAt(i, _c.setRGB(1, 1, 1)); }
  scene.add(im);
  const X = new Float32Array(cap * 3), V = new Float32Array(cap * 3), AX = new Float32Array(cap * 3), Q = new Float32Array(cap * 4);
  const gy = new Float32Array(cap), ang = new Float32Array(cap), spin = new Float32Array(cap), ph = new Float32Array(cap);
  const sz = new Float32Array(cap), T = new Float32Array(cap), yaw = new Float32Array(cap), st = new Uint8Array(cap), fine = new Uint8Array(cap);
  let head = 0, live = 0;
  return {
    mesh: im,
    /** (x, y, z) 둘레 반지름 rad 안에서 잎 하나 — 몸통 축에서 바깥으로 튐 */
    spawn(x, y, z, rad, col, R) {
      if (!cap) return;
      const i = head; head = (head + 1) % cap;
      const a = R() * Math.PI * 2, u = R() * 2 - 1, rr = rad * Math.cbrt(R());
      const ox = Math.cos(a) * Math.sqrt(1 - u * u) * rr, oy = u * rr, oz = Math.sin(a) * Math.sqrt(1 - u * u) * rr;
      X[i * 3] = x + ox; X[i * 3 + 1] = y + oy; X[i * 3 + 2] = z + oz;
      const hx = X[i * 3], hz = X[i * 3 + 2], hl = Math.hypot(hx, hz) || 1, sp = P.speed[0] + R() * (P.speed[1] - P.speed[0]);
      const b = R() * Math.PI * 2;                         // 바깥 방향 + 아무 쪽으로 조금
      V[i * 3] = (hx / hl * 0.7 + Math.cos(b) * 0.5) * sp;
      V[i * 3 + 1] = P.up[0] + R() * (P.up[1] - P.up[0]);
      V[i * 3 + 2] = (hz / hl * 0.7 + Math.sin(b) * 0.5) * sp;
      _a.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().toArray(AX, i * 3);
      ang[i] = R() * Math.PI * 2;
      spin[i] = (P.spin[0] + R() * (P.spin[1] - P.spin[0])) * (R() < 0.5 ? -1 : 1);
      ph[i] = R() * Math.PI * 2;
      sz[i] = P.size[0] + R() * (P.size[1] - P.size[0]);
      yaw[i] = R() * Math.PI * 2;
      gy[i] = land.heightAt(x, z);
      fine[i] = 0; T[i] = 0;
      if (!st[i]) live++;
      st[i] = 1;
      im.setColorAt(i, col);
      im.instanceColor.needsUpdate = true;
      im.visible = true;
    },
    step(dt) {
      if (!live) return;
      for (let i = 0; i < cap; i++) {
        const s = st[i];
        if (!s) continue;
        T[i] += dt;
        let y = X[i * 3 + 1];
        if (s === 1) {                                     // 팔랑이며 떨어짐: 끌림이 있는 중력 (끝 빠르기 g / drag) + 옆 흔들림 + 돎
          V[i * 3] -= P.drag * V[i * 3] * dt;
          V[i * 3 + 1] += (-P.g - P.drag * V[i * 3 + 1]) * dt;
          V[i * 3 + 2] -= P.drag * V[i * 3 + 2] * dt;
          const w = T[i] * P.flutterW + ph[i];
          X[i * 3] += (V[i * 3] + Math.cos(w) * P.flutter) * dt;
          y += V[i * 3 + 1] * dt;
          X[i * 3 + 2] += (V[i * 3 + 2] + Math.sin(w * 1.3) * P.flutter) * dt;
          if (!fine[i] && y < gy[i] + 1.2) { fine[i] = 1; gy[i] = land.heightAt(X[i * 3], X[i * 3 + 2]); }
          ang[i] += spin[i] * dt;
          _q.setFromAxisAngle(_a.fromArray(AX, i * 3), ang[i]).toArray(Q, i * 4);
          if (y <= gy[i] + 0.01) { y = gy[i] + 0.01; st[i] = 2; T[i] = 0; }
        } else if (s === 2) {                              // 누움: 납작하게 돌아눕고 잠깐 머묾
          _q.fromArray(Q, i * 4).slerp(_qf.setFromAxisAngle(_y, yaw[i]), 1 - Math.exp(-10 * dt)).toArray(Q, i * 4);
          if (T[i] >= P.hold) st[i] = 3;
        } else {                                           // 땅에 묻힘
          y -= P.sink * dt;
          if (y < gy[i] - 0.06) { st[i] = 0; live--; im.setMatrixAt(i, zero); continue; }
        }
        X[i * 3 + 1] = y;
        im.setMatrixAt(i, _m.compose(_p.fromArray(X, i * 3), _q.fromArray(Q, i * 4), _s.setScalar(sz[i])));
      }
      im.instanceMatrix.needsUpdate = true;
      if (!live) im.visible = false;
    },
    clear() {
      for (let i = 0; i < cap; i++) if (st[i]) { st[i] = 0; im.setMatrixAt(i, zero); }
      live = 0;
      im.instanceMatrix.needsUpdate = true;
      im.visible = false;
    },
  };
}

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const JT = S.joint ?? { ext: 0.5, cap: false };
  const OT = ctx.config.stages[4].oneTree;
  const TC = ctx.config.tree;
  const TR = S.tree, PP = S.pipe, CL = S.clumps, SC = S.sc, A = S.attractors, NT = S.night, R = S.retreat, SP = S.sparks, IN = S.intro;
  const PREV = ctx.config.stages[5];                 // 앞 달(5월) 끝 모습 — 나무·잎·덩굴 (피드백 2라운드)
  const rand = mulberry32(606);
  const rnd = (a, b) => a + rand() * (b - a);
  const C = S.camera;

  // (피드백 3라운드) 먼 나무 수관도 5월 → 6월 (공용 opt-in, 섞는 시점은 envIntro로 '초록 번짐' 단계).
  // 배치 7 a4: 빛도 5월 → 6월 (lights: true — 4·5월과 같게). intro가 착지 때 빛을 5월 값으로 칠해 두므로 한낮 세기(day)는 dry로 6월 값을 계산해 읽음
  const st = buildStage(ctx, { land: { clear: [{ x: 0, z: 0, r: S.clear.r }] }, light: S.light, intro: { dur: IN.dur, crowns: true, lights: true } });
  // (배치 8) 블룸 문턱: 6월 지평선은 한낮에도 밝기 0.89라 열기 흰빛(+0.03)만으로 공용 문턱 0.9를 넘어 하늘·안개 전체가 번져 흰 막이 됐다
  //   (PC ab 비교 2026-12-12) → 6월만 문턱을 흰색(1.0) 위로. 덧셈으로 겹치는 빛 점·불티는 여전히 번짐
  if (st.post && S.bloomThreshold != null) st.post.bloom.threshold = S.bloomThreshold;
  const { scene, land, lights } = st;
  const LOD = offFlag('lod') ? { twig: { on: false }, clumpShadow: { on: false } } : S.lod;   // 진단 ?off=lod = 배치 7 나무
  scene.traverse((o) => { if (o.isLight && o.castShadow) o.shadow.camera.layers.enable(1); });   // (배치 8) 그림자 대역 층
  const dome = scene.getObjectByName('stage_sky');
  const DU = dome.material.uniforms;
  // 한낮 하늘 = 이 달 하늘색 (피드백 2라운드: 착지 때 돔은 공용 intro가 5월 색으로 칠해 둠 → 돔에서 읽지 않고 같은 식으로 계산)
  const dayC = skyColors(ctx);
  const dayL = createLights(ctx, scene, { radius: land.fieldR, ground: land.state.grass, ...S.light, dry: true });   // 6월 빛 값만 (scene에 안 넣음)
  const day = {
    top: dayC.top, mid: dayC.mid, hor: dayC.horizon, below: dayC.horizon.clone(),
    fog: dayC.horizon.clone(), key: dayL.key.intensity, hemi: dayL.hemi.intensity, rim: dayL.rim.intensity,
    keyCol: dayL.key.color.clone(),
  };
  for (const l of [dayL.hemi, dayL.key, dayL.rim]) l.dispose?.();
  const rocks = scene.getObjectByName('stage_mood_rocks');   // 먼 떠 있는 바위 (빛 안 받는 재질) — 밤엔 하늘색 쪽으로 어둡게
  const rockDay = rocks ? rocks.material.color.clone() : null;
  const white = new THREE.Color(S.heatSky.color);
  const nTop = new THREE.Color(NT.top), nMid = new THREE.Color(NT.mid), nHor = new THREE.Color(NT.hor);
  const dTop = new THREE.Color(NT.dawnTop), dMid = new THREE.Color(NT.dawnMid), dHor = new THREE.Color(NT.dawnHor);

  // ---------- 나무 그래프 (골격 + 새 가지): 마디 i = 점 하나 + 부모 쪽 가지 하나 ----------
  const baseY = land.heightAt(0, 0) - TR.sink;
  const skel = treeSkeleton(OT);
  const segs = treeAt(skel, { ...OT, age: TR.age, scale: TR.scale, lean: TR.lean, leanAz: TR.leanAz });
  for (const s of segs) { s.a[1] += baseY; s.b[1] += baseY; }
  const MAXN = SC.maxNodes + segs.length + 1;
  const px = new Float32Array(MAXN), py = new Float32Array(MAXN), pz = new Float32Array(MAXN);
  const parent = new Int32Array(MAXN), kids = new Uint16Array(MAXN), tips = new Float32Array(MAXN), rad = new Float32Array(MAXN);
  const born = new Float32Array(MAXN), canGrow = new Uint8Array(MAXN), trunk = new Uint8Array(MAXN);
  const ax = new Float32Array(MAXN), ay = new Float32Array(MAXN), az = new Float32Array(MAXN), cnt = new Uint16Array(MAXN);
  let n = 0;
  function addNode(x, y, z, p, grow, isTrunk, b) {
    px[n] = x; py[n] = y; pz[n] = z; parent[n] = p; kids[n] = 0; born[n] = b; canGrow[n] = grow; trunk[n] = isTrunk;
    if (p >= 0) kids[p]++;
    return n++;
  }
  addNode(segs[0].a[0], segs[0].a[1], segs[0].a[2], -1, 0, 1, -1);
  const segNode = new Map();
  for (const s of segs) {
    const sp = skel.segs[s.i].parent;
    const p = sp >= 0 && segNode.has(sp) ? segNode.get(sp) : 0;
    segNode.set(s.i, addNode(s.b[0], s.b[1], s.b[2], p, s.depth >= TR.growDepth ? 1 : 0, s.depth === 0 ? 1 : 0, -1));
  }
  const nBase = n;
  const flareH = PP.flareH * TR.scale;
  function pipe() {
    tips.fill(0, 0, n);
    for (let i = n - 1; i >= 0; i--) {
      if (kids[i] === 0) tips[i] = 1;
      if (parent[i] >= 0) tips[parent[i]] += tips[i];
    }
    for (let i = 0; i < n; i++) {
      let r = Math.min(PP.maxR, PP.tipR * tips[i] ** (1 / PP.exp));
      if (trunk[i]) {
        const h = (parent[i] >= 0 ? py[parent[i]] : py[i]) - baseY;
        r *= 1 + PP.flare * Math.max(0, 1 - h / flareH) ** 2;
      }
      rad[i] = r * TR.scale;
    }
  }
  pipe();
  // 배치 10 (사용자 2026-12-12 "한번에 바꾸지 말고 서서히"): 가지가 늘어 굵기(rad)가 커질 때 보이는 굵기(radShow)가 PP.follow /s로 따라감
  const radShow = Float32Array.from(rad);
  function stepRad(dt) {
    const k = 1 - Math.exp(-PP.follow * dt);
    let moving = false;
    for (let i = 0; i < n; i++) {
      const d = rad[i] - radShow[i];
      if (Math.abs(d) > 1e-4) { radShow[i] += d * k; moving = true; } else radShow[i] = rad[i];
    }
    return moving;
  }

  // ---------- 유인점 (= 커밋 1000) ----------
  const NA = SC.lobes.reduce((k, l) => k + l.n, 0);
  const atx = new Float32Array(NA), aty = new Float32Array(NA), atz = new Float32Array(NA);
  const aAlive = new Uint8Array(NA).fill(1), aNear = new Int32Array(NA).fill(-1), aD = new Float32Array(NA).fill(Infinity);
  {
    // 배치 12: 처음 나무 마디에서 SC.clear 안 · 수관 밑(SC.minY) 아래는 안 놓음 (시작하자마자 닿거나 밑동 쪽으로 끌지 않게)
    const clear2 = (SC.clear ?? 0) ** 2, minY = baseY + (SC.minY ?? -Infinity);
    const nearBase = (x, y, z) => {
      for (let i = 0; i < nBase; i++) if ((x - px[i]) ** 2 + (y - py[i]) ** 2 + (z - pz[i]) ** 2 < clear2) return true;
      return false;
    };
    // 단위 구 안 점은 전처럼 rand로 (처음 나무 잎 뭉치 등 뒤의 rand 순서 그대로) · 걸러진 점만 따로 시드로 다시 고름
    const ar = mulberry32(6066), arnd = () => ar() * 2 - 1;
    const inBall = (R) => { for (;;) { const x = R(), y = R(), z = R(); if (x * x + y * y + z * z <= 1) return [x, y, z]; } };
    let k = 0;
    for (const L of SC.lobes) {
      for (let j = 0; j < L.n; j++) {
        let [x, y, z] = inBall(() => rnd(-1, 1));
        let X, Y, Z;
        for (let tries = 0; ; tries++) {
          X = L.c[0] + x * L.r[0]; Y = baseY + L.c[1] + y * L.r[1]; Z = L.c[2] + z * L.r[2];
          if (tries >= 50 || (Y >= minY && !nearBase(X, Y, Z))) break;   // (못 찾으면 그냥 놓음 — 커밋 수 1000 그대로)
          [x, y, z] = inBall(arnd);
        }
        atx[k] = X; aty[k] = Y; atz[k] = Z;
        k++;
      }
    }
  }
  let commits = 0, aDirty = true;
  const kill2 = SC.kill * SC.kill;
  let infl = SC.influence;
  function relink(from) {
    for (let a = 0; a < NA; a++) {
      if (!aAlive[a]) continue;
      let best = aD[a], bi = aNear[a];
      const x = atx[a], y = aty[a], z = atz[a];
      for (let i = from; i < n; i++) {
        if (!canGrow[i]) continue;
        const d2 = (x - px[i]) ** 2 + (y - py[i]) ** 2 + (z - pz[i]) ** 2;
        if (d2 < best) { best = d2; bi = i; }
      }
      aD[a] = best; aNear[a] = bi;
      if (best < kill2) { aAlive[a] = 0; commits++; aDirty = true; }
    }
  }
  relink(0);

  let clock = 0, growFrom = n, done = false, stalled = 0;
  const newNodes = [];
  /** 한 세대: 끌린 마디마다 평균 방향으로 새 마디. 아무 마디도 안 나면 끄는 거리를 늘림 (먼 유인점까지) */
  function iterate() {
    ax.fill(0, 0, n); ay.fill(0, 0, n); az.fill(0, 0, n); cnt.fill(0, 0, n);
    const inf2 = infl * infl;
    for (let a = 0; a < NA; a++) {
      if (!aAlive[a] || aNear[a] < 0 || aD[a] > inf2) continue;
      const i = aNear[a], l = Math.sqrt(aD[a]) || 1;
      ax[i] += (atx[a] - px[i]) / l; ay[i] += (aty[a] - py[i]) / l; az[i] += (atz[a] - pz[i]) / l; cnt[i]++;
    }
    const from = n;
    newNodes.length = 0;
    for (let i = 0; i < from && n < MAXN; i++) {
      if (!cnt[i]) continue;
      const j = SC.jitter * cnt[i];
      let dx = ax[i] + rnd(-1, 1) * j, dy = ay[i] + rnd(-1, 1) * j, dz = az[i] + rnd(-1, 1) * j;
      const l = Math.hypot(dx, dy, dz);
      if (l < 1e-4) continue;
      dx *= SC.step / l; dy *= SC.step / l; dz *= SC.step / l;
      newNodes.push(addNode(px[i] + dx, py[i] + dy, pz[i] + dz, i, 1, 0, clock));
    }
    if (n === from) {
      stalled++;
      infl = Math.min(SC.influenceMax, infl * SC.stuckGrow);
      if (infl >= SC.influenceMax && stalled > 8) done = true;
      return false;
    }
    stalled = 0;
    growFrom = Math.min(growFrom, from);
    relink(from);
    pipe();
    for (let i = from; i < n; i++) radShow[i] = rad[i];   // 새 마디 = 처음 굵기 그대로 (자람 f가 키움)
    if (commits >= NA || n >= MAXN) done = true;
    return true;
  }

  // ---------- 가지 ----------
  const barkMat = barkMaterial(THREE, TC, TR.bark);
  const branchGeo = (radial) => (JT.cap ? { geometry: cappedCylinder(THREE, radial) } : { radial, open: true });   // 배치 12 뚜껑
  const branches = createBranches(THREE, TC, { capacity: MAXN, material: barkMat, ...branchGeo(6) });
  branches.mesh.name = 'm06_tree';
  branches.mesh.frustumCulled = false;
  branches.mesh.raycast = () => {};
  scene.add(branches.mesh);
  // (배치 8) 잔가지 LOD: 새 가지 중 반지름 < LOD.twig.r = 둘레 LOD.twig.radial · 그림자 없음 (두 번째 InstancedMesh). 칸 번호는 drawBranches(0)에서 다시 매김
  const twigs = LOD.twig.on ? createBranches(THREE, TC, { capacity: MAXN, material: barkMat, ...branchGeo(LOD.twig.radial) }) : null;
  if (twigs) {
    twigs.mesh.name = 'm06_tree_twigs';
    twigs.mesh.frustumCulled = false;
    twigs.mesh.raycast = () => {};
    twigs.mesh.castShadow = LOD.twig.shadow;
    scene.add(twigs.mesh);
  }
  const slot = new Int32Array(MAXN);                        // ≥ 0 = 굵은 가지 칸 · < 0 = 잔가지 칸 (−1 − k)
  let nThick = 0, nTwig = 0;
  function assignSlots() {
    nThick = 0; nTwig = 0;
    for (let i = 0; i < n; i++) slot[i] = twigs && i >= nBase && radShow[i] < LOD.twig.r ? -1 - nTwig++ : nThick++;
  }
  const seg = { a: [0, 0, 0], b: [0, 0, 0], r: 0 };
  const grownK = (i) => (born[i] < 0 ? 1 : clamp01((clock - born[i]) * SC.rate));
  const putSeg = (i) => (slot[i] >= 0 ? branches.writeAt(slot[i], seg) : twigs.writeAt(-1 - slot[i], seg));
  function writeBranch(i) {
    const p = parent[i];
    if (p < 0) { seg.a[0] = px[i]; seg.a[1] = py[i]; seg.a[2] = pz[i]; seg.b[0] = px[i]; seg.b[1] = py[i] + 1e-4; seg.b[2] = pz[i]; seg.r = 0; putSeg(i); return; }
    const f = grownK(i);
    seg.a[0] = px[p]; seg.a[1] = py[p]; seg.a[2] = pz[p];
    // 끝을 반지름 JT.ext배 늘려 꺾인 곳 틈을 덮음
    let dx = px[i] - px[p], dy = py[i] - py[p], dz = pz[i] - pz[p];
    const L = Math.hypot(dx, dy, dz) || 1;
    const ext = (L * f + rad[i] * JT.ext * f) / L;
    seg.b[0] = px[p] + dx * ext; seg.b[1] = py[p] + dy * ext; seg.b[2] = pz[p] + dz * ext;
    seg.r = radShow[i] * (f < 1 ? 0.4 + 0.6 * f : 1);
    putSeg(i);
  }
  function drawBranches(from) {
    if (from === 0) assignSlots();
    for (let i = from; i < n; i++) writeBranch(i);
    branches.commit(nThick);
    twigs?.commit(nTwig);
  }

  // ---------- 잎 뭉치: 처음 나무(고정) + 새 가지 끝 (배치 12: 진짜 끝 마디 + 그 뒤 CL.tip.back마디 — 가지 줄에 꿰인 구슬 없앰) ----------
  const clumpGeo = leafClumpGeometry(THREE, { leaves: CL.leaves, cols: 4, rows: 2, fold: CL.fold, seed: 63 });
  const baseSpots = tipSpots(segs, { rand, minDepth: 1, along: CL.base.along });
  const NBC = baseSpots.length;
  const clumps = new THREE.InstancedMesh(clumpGeo, clumpMaterial(THREE, TC), NBC + CL.sc.max);
  clumps.name = 'm06_clumps';
  clumps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  clumps.frustumCulled = false;
  clumps.castShadow = true;
  clumps.receiveShadow = true;
  clumps.raycast = () => {};
  scene.add(clumps);
  // (배치 8) 주인공 뭉치 그림자 = 잎 stride장마다 하나 · 4 tri (64 → 16 tri)
  let clumpShadow = null;
  if (LOD.clumpShadow.on) {
    const sg = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(clumpGeo.attributes)) sg.setAttribute(k, a);
    const li = leafLodIndex(THREE, clumpGeo, LOD.clumpShadow.stride);
    if (li) {
      sg.setIndex(li);
      clumpShadow = shadowProxy(THREE, clumps, sg, null);
      clumps.castShadow = false;
      scene.add(clumpShadow);
    }
  }
  const fresh = new THREE.Color(TC.leaf.fresh), dry = new THREE.Color(TC.leaf.dry);
  const _col = new THREE.Color();
  // 뭉치마다 고정 무작위 (자리·회전·크기·색): 처음 나무 = 자리 표, 새 가지 = 마디 번호 해시
  const bc = baseSpots.map((sp) => {
    const sz = rnd(CL.base.size[0], CL.base.size[1]);
    return {
      x: sp.pos[0] + sp.dir[0] * sz * 0.3, y: sp.pos[1] + sp.dir[1] * sz * 0.3, z: sp.pos[2] + sp.dir[2] * sz * 0.3,
      ry: rand() * 6.283, rx: rnd(-0.4, 0.4), sz, t: rnd(CL.tint[0], CL.tint[1]), j: rand() - 0.5,
    };
  });
  const hash = (i, k) => { const h = mulberry32(i * 7919 + k * 104729 + 17); return h(); };
  const clumpNodes = [];
  let clumpGrowFrom = 0, droop = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function writeClump(k, x, y, z, ry, rx, sz) {
    const d = droop;
    _p.set(x, y - d * CL.droop.y * sz, z);
    _e.set(rx + d * 0.5, ry, 0);
    _s.set(sz, sz * 0.8 * (1 - CL.droop.squash * d), sz);
    clumps.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e), _s));
  }
  // 배치 10: 뭉치는 목록에 들어오면 CL.sc.fadeIn s 동안 커지고, 빠지면(가지가 갈라져 끝 수가 늘면) 바로 안 사라지고 fadeOut s 동안 작아짐
  const clumpVis = new Float32Array(MAXN), leaving = [];
  const colorClump = (k, i) => {
    _col.copy(fresh).lerp(dry, (CL.tint[0] + hash(i, 3) * (CL.tint[1] - CL.tint[0])) * 2).offsetHSL(0, 0, (hash(i, 4) - 0.5) * TC.leaf.jitter);
    clumps.setColorAt(NBC + k, _col);
  };
  function colorLeaving() {
    leaving.forEach((i, j) => colorClump(clumpNodes.length + j, i));
    if (clumps.instanceColor) clumps.instanceColor.needsUpdate = true;
  }
  const clumpMark = new Uint8Array(MAXN);
  function rebuildClumpList() {
    const was = clumpNodes.slice();
    clumpNodes.length = 0;
    clumpMark.fill(0, 0, n);
    for (let i = nBase; i < n; i++) {
      if (kids[i]) continue;
      clumpMark[i] = 1;                                      // 가지 끝
      for (let j = parent[i], b = 0; b < CL.tip.back && j >= nBase && kids[j] === 1; j = parent[j], b++) clumpMark[j] = 1;   // 갈라지지 않은 마지막 마디들
    }
    for (let i = nBase; i < n && clumpNodes.length < CL.sc.max; i++) if (clumpMark[i]) clumpNodes.push(i);   // 번호 순 (clumpGrowFrom)
    clumpGrowFrom = clumpNodes.findIndex((i) => i >= growFrom);
    if (clumpGrowFrom < 0) clumpGrowFrom = clumpNodes.length;
    const now = new Set(clumpNodes);
    for (let j = leaving.length - 1; j >= 0; j--) if (now.has(leaving[j])) leaving.splice(j, 1);
    for (const i of was) if (!now.has(i) && clumpVis[i] > 0 && NBC + clumpNodes.length + leaving.length < clumps.instanceMatrix.count) leaving.push(i);
    clumpNodes.forEach((i, k) => colorClump(k, i));
    colorLeaving();
  }
  function stepClumpVis(dt) {
    let moving = false;
    for (const i of clumpNodes) if (clumpVis[i] < 1) { clumpVis[i] = Math.min(1, clumpVis[i] + dt / CL.sc.fadeIn); moving = true; }
    if (!leaving.length) return moving;
    let gone = false;
    for (let j = leaving.length - 1; j >= 0; j--) {
      const i = leaving[j];
      clumpVis[i] = Math.max(0, clumpVis[i] - dt / CL.sc.fadeOut);
      if (clumpVis[i] <= 0) { leaving.splice(j, 1); gone = true; }
    }
    if (gone) colorLeaving();
    return true;
  }
  function drawClumps(fromK) {
    if (fromK === 0) bc.forEach((c, k) => writeClump(k, c.x, c.y, c.z, c.ry, c.rx, c.sz));
    const put = (k, i) => {
      const f = grownK(i), v = clumpVis[i], ev = v * v * (3 - 2 * v);
      const sz = lerp(CL.sc.size[0], CL.sc.size[1], hash(i, 1)) * (0.2 + 0.8 * f) * Math.max(ev, 1e-3);
      const p = parent[i];
      // 배치 12: 가지 방향 바깥으로 CL.tip.out × 크기 · 위로 up × 크기 · 옆으로 조금 (가지 줄 한가운데에 꿰이지 않게)
      const dx = px[i] - px[p], dy = py[i] - py[p], dz = pz[i] - pz[p], dl = Math.hypot(dx, dy, dz) || 1;
      const o = CL.tip.out * sz / dl, j = 0.3 * sz;
      writeClump(NBC + k,
        lerp(px[p], px[i], f) + dx * o + (hash(i, 6) - 0.5) * j,
        lerp(py[p], py[i], f) + dy * o + CL.tip.up * sz,
        lerp(pz[p], pz[i], f) + dz * o + (hash(i, 7) - 0.5) * j,
        hash(i, 2) * 6.283, (hash(i, 5) - 0.5) * 0.8, sz);
    };
    for (let k = fromK; k < clumpNodes.length; k++) put(k, clumpNodes[k]);
    leaving.forEach((i, j) => put(clumpNodes.length + j, i));
    clumps.count = NBC + clumpNodes.length + leaving.length;
    clumps.instanceMatrix.needsUpdate = true;
  }
  bc.forEach((c, k) => clumps.setColorAt(k, _col.copy(fresh).lerp(dry, c.t * 2).offsetHSL(0, 0, c.j * TC.leaf.jitter)));
  rebuildClumpList();

  // ---------- 밭 작은 나무 (피드백 1라운드) — 커밋 진행에 따라 주인공과 함께 자람 ----------
  const FT = offFlag('lod') ? { ...S.fieldTrees, radialDepth: null, leafLod: false, shadow: { on: false } } : S.fieldTrees;
  // (피드백 2라운드) 5월 끝 잎 색 (누런 잎) — 주인공·밭 잎이 이 색에서 한여름 색으로
  const dead = new THREE.Color(TC.leaf.dead);
  const fromLeaf = IN.leaves.from <= 0.5 ? fresh.clone().lerp(dry, IN.leaves.from * 2) : dry.clone().lerp(dead, (IN.leaves.from - 0.5) * 2);
  const FU = fieldGrowUniforms(THREE, { age0: FT.age[0], age1: FT.age[1], scale0: 1, scale1: FT.grow, tint: fromLeaf });
  const fieldExtra = [];                                    // 그림자 깊이 재질 (장면 추적기가 못 봄 → dispose에서)
  let fieldGrow = 0;
  let fBarkMat = null, fVineMeshes = [];
  // 5월 끝 덩굴 대역 (주인공·밭 같이) — (피드백 3라운드) 다 드러난 채 마르고 → 끝부터 흘러내려 땅에 쌓이고 → 가라앉음
  const vineMat = vineMaterial(THREE, { key: 'm06_intro', dead: PREV.vine.dead });
  vineMat.userData.U.uVineK.value = 1;
  vineMat.userData.U.uVineSpread.value = IN.vines.spread;
  const fCrowns = [];                                       // (피드백 3라운드) 밭 그루마다 수관 가운데(월드) · 반지름 · 잎 색 바꿈 차례 — 마른 잎이 터지는 자리
  {
    const FC = FT.clumps;
    const frand = mulberry32(FT.seed);                      // 주인공 rand 순서를 바꾸지 않게 따로
    const fSpots = fieldSpots(land, {
      count: FT.count, seed: FT.seed, rMin: FT.rMin, rMax: FT.rMax, minDist: FT.minDist, maskMin: FT.maskMin,
      view: { ...FT.view, from: [C.position[0], C.position[2]], to: [C.target[0], C.target[2]] },
    });
    if (fSpots.length) {
      const NF = fSpots.length;
      const fMats = fieldMatrices(THREE, fSpots, { scale: FT.scale, tilt: FT.tilt, sink: FT.sink, seed: FT.seed + 1 });
      const tOpt = { ...OT, scale: 1, lean: FT.lean, leanAz: 0 };
      const fsegs = treeAt(skel, { ...tOpt, age: FT.age[1] });
      const r0 = new Map(treeAt(skel, { ...tOpt, age: FT.age[0] }).map((sg) => [sg.i, sg.r]));
      const rr = (r) => Math.max(FT.minR, r);
      const barkGeo = mergeBranches(THREE, fsegs, {
        radial: (sg) => (FT.radialDepth ? FT.radialDepth[Math.min(sg.depth, FT.radialDepth.length - 1)] : (sg.depth >= 3 ? FT.twigRadial : FT.radial)),   // (배치 8) 깊이마다
        minR: FT.minR, extend: FT.extend,
        grow: (sg) => [skel.segs[sg.i].born, skel.segs[sg.i].dur, Math.min(1, rr(r0.get(sg.i) ?? 0) / rr(sg.r))],
      });
      // (배치 8) 그림자 대역 가지: 깊이 FT.shadow.barkDepth까지 · 둘레 FT.shadow.radial (가는 가지 그림자는 잎 그림자에 묻힘)
      const barkShGeo = FT.shadow.on ? mergeBranches(THREE, fsegs.filter((sg) => sg.depth <= FT.shadow.barkDepth), {
        radial: FT.shadow.radial, minR: FT.minR, extend: FT.extend,
        grow: (sg) => [skel.segs[sg.i].born, skel.segs[sg.i].dur, Math.min(1, rr(r0.get(sg.i) ?? 0) / rr(sg.r))],
      }) : null;
      // 잎 뭉치: 처음부터 = 깊이 2 가지 끝 + 깊이 2 마디 일부 (고정) · 자람 = 깊이 3 가지마다 끝을 따라 (마디 사슬 3개)
      const isLast = (sg) => !fsegs.some((o) => o.depth === sg.depth && skel.segs[o.i].parent === sg.i);
      const bySkel = new Map(fsegs.map((sg) => [sg.i, sg]));
      const items = [];
      let lumSum = 0;
      const tint = () => {                                  // 주인공 뭉치와 같은 한여름 색
        const c = new THREE.Color().copy(fresh).lerp(dry, lerp(CL.tint[0], CL.tint[1], frand()) * 2);
        lumSum += c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
        return c;
      };
      const clumpItem = (sg, track) => {
        const sz = lerp(FC.size[0], FC.size[1], frand());
        const d = [sg.b[0] - sg.a[0], sg.b[1] - sg.a[1] + 0.6, sg.b[2] - sg.a[2]];
        const dl = Math.hypot(d[0], d[1], d[2]) || 1;
        const off = [d[0] / dl * sz * 0.3, d[1] / dl * sz * 0.3, d[2] / dl * sz * 0.3];
        const at = (q) => [q[0] + off[0], q[1] + off[1], q[2] + off[2]];
        const k = track ? 1 : 0.4 + frand() * 0.5;
        const pos = at([sg.a[0] + (sg.b[0] - sg.a[0]) * k, sg.a[1] + (sg.b[1] - sg.a[1]) * k, sg.a[2] + (sg.b[2] - sg.a[2]) * k]);
        items.push({
          pos, size: sz,
          rot: [(frand() - 0.5) * 0.8, frand() * Math.PI * 2, 0],
          scale: [sz, sz * 0.8, sz],
          color: tint(),
          track: track ? { pts: track.map(at), born: skel.segs[track.first].born, dur: track.dur } : null,
        });
      };
      for (const sg of fsegs) {
        if (sg.depth === 2 && isLast(sg)) clumpItem(sg, null);
        else if (sg.depth === 2 && frand() < FC.along) clumpItem(sg, null);
        else if (sg.depth === 3 && isLast(sg)) {
          const chain = [];
          for (let i = sg.i; i >= 0 && skel.segs[i].depth === 3; i = skel.segs[i].parent) chain.unshift(bySkel.get(i));
          const pts = [chain[0].a, ...chain.map((c) => c.b)];
          while (pts.length < 4) pts.unshift(pts[0]);
          const tr = pts.slice(-4);
          tr.first = chain[0].i;
          tr.dur = chain.reduce((k, c) => k + skel.segs[c.i].dur, 0);
          clumpItem(sg, tr);
        }
      }
      const fClumpGeo = leafClumpGeometry(THREE, { leaves: FC.leaves, cols: 4, rows: 2, fold: CL.fold, seed: 63 });
      const leafGeo = mergeClumps(THREE, fClumpGeo, items);
      fClumpGeo.dispose();
      // (배치 8) 잎 한 장 8 → 4 tri · 그림자 대역 = 잎 stride장마다 하나 (같은 정점 · 다른 index)
      let leafShGeo = null;
      if (FT.leafLod) { const li = leafLodIndex(THREE, leafGeo); if (li) leafGeo.setIndex(li); }
      if (FT.shadow.on) {
        leafShGeo = new THREE.BufferGeometry();
        for (const [k, a] of Object.entries(leafGeo.attributes)) leafShGeo.setAttribute(k, a);
        const li = leafLodIndex(THREE, leafGeo, FT.shadow.leafStride);
        if (li) leafShGeo.setIndex(li); else leafShGeo = null;
      }
      FU.uFTintLum.value = (lumSum / Math.max(1, items.length)) * IN.leaves.ao;
      FU.uFTintSpread.value = IN.leaves.fieldSpread;        // (피드백 3라운드) 그루마다 차례로 초록
      const lagA = new Float32Array(NF);
      {
        const r = mulberry32(FT.seed + 3);
        for (let i = 0; i < NF; i++) lagA[i] = FT.lag[0] + r() * (FT.lag[1] - FT.lag[0]);
      }
      {
        const cT = new THREE.Vector3(), _v = new THREE.Vector3();
        for (const it of items) cT.x += it.pos[0] / items.length, cT.y += it.pos[1] / items.length, cT.z += it.pos[2] / items.length;
        let cR = 0;
        for (const it of items) cR += _v.fromArray(it.pos).distanceTo(cT) / items.length;
        fMats.forEach((mm, i) => fCrowns.push({
          c: cT.clone().applyMatrix4(mm), r: cR * _v.setFromMatrixScale(mm).x, o: fieldTintOrder(lagA[i]),
        }));
      }
      const lag = () => new THREE.InstancedBufferAttribute(lagA.slice(), 1);
      barkGeo.setAttribute('aLag', lag());
      leafGeo.setAttribute('aLag', lag());
      barkShGeo?.setAttribute('aLag', lag());
      leafShGeo?.setAttribute('aLag', leafGeo.getAttribute('aLag'));
      const barkM = fieldGrowMaterial(barkMaterial(THREE, TC, 'fresh'), FU, 'bark', 'm06_field');
      fBarkMat = barkM;
      const leafM = fieldGrowMaterial(new THREE.MeshStandardMaterial({
        name: 'm06_field_clump', color: '#FFFFFF', vertexColors: true, roughness: TC.leaf.roughness, side: THREE.DoubleSide,
      }), FU, 'clump', 'm06_field');
      // (피드백 2라운드) 5월 끝 밭 덩굴 대역: 처음 나무(나이 age[0]) 모양에 5월 밭 덩굴과 같은 식으로 감김 — 변화 앞쪽에 끝부터 걷힘
      {
        const FV5 = PREV.fieldTrees.vines;
        const segs0 = treeAt(skel, { ...tOpt, age: FT.age[0] });
        const meanS = (FT.scale[0] + FT.scale[1]) / 2;
        const gy = FT.sink / meanS + FV5.radius * 0.75;
        for (let k = 0; k < FV5.variants; k++) {
          const nk = Math.ceil((NF - k) / FV5.variants);
          if (nk <= 0) continue;
          const vg = vineGeometry(THREE, segs0, skel, FV5, PREV.vine, TC, gy, mulberry32(FT.seed + 10 + k), { lag: IN.vines.lag });
          const la = new Float32Array(nk);
          for (let j = 0; j < nk; j++) la[j] = lagA[j * FV5.variants + k];
          vg.setAttribute('aLag', new THREE.InstancedBufferAttribute(la, 1));
          const im = new THREE.InstancedMesh(vg, vineMat, nk);
          im.name = `m06_intro_field_vines_${k}`;
          for (let j = 0; j < nk; j++) im.setMatrixAt(j, fMats[j * FV5.variants + k]);
          im.receiveShadow = true;
          im.raycast = () => {};
          im.computeBoundingSphere();
          fVineMeshes.push(im);
          scene.add(im);
        }
      }
      const fBark = new THREE.InstancedMesh(barkGeo, barkM, NF);
      const fLeaf = new THREE.InstancedMesh(leafGeo, leafM, NF);
      const col = new THREE.Color();
      fMats.forEach((mm, i) => {
        fBark.setMatrixAt(i, mm);
        fLeaf.setMatrixAt(i, mm);
        fBark.setColorAt(i, col.setScalar(1 + (frand() - 0.5) * 2 * FT.barkJitter));
        fLeaf.setColorAt(i, col.setScalar(1).offsetHSL((frand() - 0.5) * 0.02, 0, (frand() - 0.5) * 2 * FT.leafJitter));
      });
      for (const [im, name, kind] of [[fBark, 'm06_field_trees', 'bark'], [fLeaf, 'm06_field_clumps', 'clump']]) {
        im.name = name;
        im.castShadow = true;
        im.receiveShadow = true;
        im.frustumCulled = false;            // 셰이더가 키우므로 경계 구가 틀림 — 밭 하나라 그냥 그림
        im.raycast = () => {};
        im.customDepthMaterial = fieldGrowDepth(THREE, FU, kind, 'm06_field');
        fieldExtra.push(im.customDepthMaterial);
        im.instanceMatrix.needsUpdate = true;
        im.instanceColor.needsUpdate = true;
        scene.add(im);
        const shGeo = kind === 'bark' ? barkShGeo : leafShGeo;   // (배치 8) 그림자는 대역이 (같은 깊이 재질)
        if (shGeo) {
          im.castShadow = false;
          scene.add(shadowProxy(THREE, im, shGeo, im.customDepthMaterial));
        }
      }
    }
  }

  // ---------- 빛 점 · 불티 ----------
  const AP = attractorPoints(THREE, NA, A);
  AP.uniforms.uScale.value = ctx.renderer.getSize(new THREE.Vector2()).y / (2 * Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2)));
  for (let a = 0; a < NA; a++) { AP.pos[a * 3] = atx[a]; AP.pos[a * 3 + 1] = aty[a]; AP.pos[a * 3 + 2] = atz[a]; AP.seed[a] = rand(); }
  AP.geo.attributes.position.needsUpdate = true;
  AP.geo.attributes.aSeed.needsUpdate = true;
  scene.add(AP.pts);
  // 배치 10: 가지가 닿은 빛 점은 바로 꺼지지 않고 A.fadeOut s 동안 흐려짐 (커밋 수는 그대로 바로 셈)
  let apFading = false;
  function writeAttractors(dt = Infinity) {
    apFading = false;
    for (let a = 0; a < NA; a++) {
      const v = aAlive[a], cur = AP.alive[a];
      if (cur <= v) AP.alive[a] = v;
      else { AP.alive[a] = Math.max(v, cur - dt / A.fadeOut); if (AP.alive[a] > v) apFading = true; }
    }
    AP.geo.attributes.aAlive.needsUpdate = true;
    aDirty = false;
  }
  // 배치 12 (사용자 2026-12-12 "마우스 클릭 시 나오는 파티클의 모습이 이상함"): 공용 createGlowPoints 대신 무대 안 방출기 (sparkPoints) —
  //   빈 칸에만 놓음(가득 차면 건너뜀 — 살아 있는 불티를 덮어써 튀지 않게) · 나타남·사라짐 둘 다 서서히 · 크기 = 해상도 비례(resize) ·
  //   새 가지는 돋는 동안 보이는 끝에서 (다 자란 자리에서 미리 나오지 않게). 무작위는 따로 시드 (성장 모양이 불티에 따라 바뀌지 않게)
  const sparks = sparkPoints(THREE, SP.count, SP);
  sparks.points.name = 'm06_sparks';
  sparks.uniforms.uScale.value = AP.uniforms.uScale.value;
  scene.add(sparks.points);
  const spRand = mulberry32(6088);
  const spV = new Float32Array(SP.count * 3), spLife = new Float32Array(SP.count), spLife0 = new Float32Array(SP.count);
  const spFree = Array.from({ length: SP.count }, (_, k) => SP.count - 1 - k);   // 빈 칸 쌓음
  let sparksLive = 0;
  /** 불티 하나 (R = 무작위 — 착지 변화는 irand) · 빈 칸 없으면 건너뜀 */
  function emitSparkAt(x, y, z, R = spRand) {
    if (!spFree.length) return;
    const k = spFree.pop();
    sparks.pos[k * 3] = x; sparks.pos[k * 3 + 1] = y; sparks.pos[k * 3 + 2] = z;
    const a = R() * 6.283, u = -0.2 + R() * 1.2;
    const s = SP.speed * (0.4 + R() * 0.6);
    spV[k * 3] = Math.cos(a) * Math.sqrt(1 - u * u) * s; spV[k * 3 + 1] = u * s; spV[k * 3 + 2] = Math.sin(a) * Math.sqrt(1 - u * u) * s;
    spLife[k] = spLife0[k] = SP.life * (0.6 + R() * 0.4);
    sparks.alpha[k] = 0;
    sparksLive++;
  }
  // 새 마디 불티 = 돋는 동안(1 / SC.rate s) 아무 때나 그때 보이는 가지 끝에서 (clock 기준 — 놓은 뒤에도 마저 돋는 동안 나옴)
  const spPend = [];                                          // [마디, 나올 clock] …
  const queueSpark = (i) => spPend.push(i, born[i] + (0.1 + spRand() * 0.8) / SC.rate);
  function flushSparks() {
    let w = 0;
    for (let r = 0; r < spPend.length; r += 2) {
      const i = spPend[r], at = spPend[r + 1];
      if (clock >= at || i >= n) {
        if (i < n) {
          const p = parent[i], f = grownK(i);
          emitSparkAt(lerp(px[p], px[i], f), lerp(py[p], py[i], f), lerp(pz[p], pz[i], f));
        }
      } else { spPend[w++] = i; spPend[w++] = at; }
    }
    spPend.length = w;
  }
  function stepSparks(dt) {
    if (!sparksLive) return;
    const dk = Math.exp(-SP.drag * dt);
    for (let k = 0; k < SP.count; k++) {
      if (spLife[k] <= 0) continue;
      spLife[k] -= dt;
      if (spLife[k] <= 0) { sparks.alpha[k] = 0; spFree.push(k); sparksLive--; continue; }
      spV[k * 3] *= dk; spV[k * 3 + 1] = spV[k * 3 + 1] * dk + SP.lift * dt; spV[k * 3 + 2] *= dk;
      sparks.pos[k * 3] += spV[k * 3] * dt; sparks.pos[k * 3 + 1] += spV[k * 3 + 1] * dt; sparks.pos[k * 3 + 2] += spV[k * 3 + 2] * dt;
      const L0 = spLife0[k];
      sparks.alpha[k] = ease(clamp01((L0 - spLife[k]) / SP.fadeIn)) * ease(clamp01(spLife[k] / (SP.fadeOut * L0)));
    }
    sparks.commit();
  }

  // ---------- 하늘: 열기(하얗게) · 짧은 밤 ----------
  // (배치 8) 열 단계가 읽히게: 하늘·안개·해 빛이 하얗게(heatSky.weight) + 따뜻한 색 쪽으로(warm*) · 화면 가장자리 열 아지랑이·따뜻한 가장자리.
  //   HS.stepped = 열기를 단계(steps 문턱)로 끊어 단계마다 stepDur s에 차오름 (★ — 끄면 열기 그대로 매끈하게)
  const HS = offFlag('warm') || offFlag('stepped')
    ? { ...S.heatSky, ...(offFlag('warm') ? { warm: 0, warmKeyK: 0 } : {}), ...(offFlag('stepped') ? { stepped: false } : {}) }
    : S.heatSky;                                            // 진단 ?off=warm·stepped
  const NE = NT.enter;
  const warmTop = new THREE.Color(HS.warmTop), warmHor = new THREE.Color(HS.warmHor), warmKey = new THREE.Color(HS.warmKey);
  const heatFx = heatPass(THREE, st, { band: [2, HS.edge.band[0], HS.edge.band[1]], wave: HS.edge.wave, tint: HS.edge.tint });
  let heatVis = 0, nightT = -1;
  /** 열기 0..1 → 보이는 단계 목표 (stepped: 넘은 문턱 수 / 문턱 수) */
  const heatGoal = (h) => (HS.stepped ? HS.steps.filter((x) => h >= x).length / HS.steps.length : h);
  /** 배치 12: 단계 하나 안에서 천천히 들어가 천천히 멈춤 (단계 경계에서 이어짐) */
  const heatShow = (v) => {
    if (!HS.stepped) return v;
    const u = v * HS.steps.length, f = Math.floor(u);
    return (f + ease(u - f)) / HS.steps.length;
  };
  /** 짧은 밤 들어갈 때 암전 (NE.in s에 dip까지 → hold → NE.out s에 풀림 — 하늘은 그 아래에서 NE.fall s에 밤으로) */
  function nightDip(t) {
    if (t < 0) return 0;
    if (t < NE.in) return NE.dip * ease(t / NE.in);
    if (t < NE.in + NE.hold) return NE.dip;
    return NE.dip * (1 - ease(clamp01((t - NE.in - NE.hold) / NE.out)));
  }
  function applySky(heatK, nightK) {
    let w = 0, dawn = 0;
    if (nightK >= 0) {
      // (배치 8) 초 단위 (암전 아래에서) · 배치 12: 밤 시작부터 잰 시간으로 (전엔 암전이 끝나면 다른 식으로 바뀌어 하늘이 한 번 낮 쪽으로 튀었음)
      const fall = ease(clamp01((nightK * S.nightDur) / NE.fall));
      dawn = ease(ramp(nightK, NT.dawn));
      const back = ease(ramp(nightK, NT.back));
      w = fall * (1 - back);
    }
    const hw = S.heatSky.weight * heatK, hc = HS.warm * heatK;
    const set = (u, dc, nc, dwc, wc) => { u.value.copy(dc).lerp(white, hw).lerp(wc, hc).lerp(_col.copy(nc).lerp(dwc, dawn), w); };
    set(DU.uTop, day.top, nTop, dTop, warmTop);
    set(DU.uMid, day.mid, nMid, dMid, _wm.copy(warmTop).lerp(warmHor, 0.5));
    set(DU.uHor, day.hor, nHor, dHor, warmHor);
    lights.key.color.copy(day.keyCol).lerp(warmKey, HS.warmKeyK * heatK);
    DU.uBelow.value.copy(DU.uHor.value);
    scene.fog.color.copy(DU.uHor.value);
    scene.background.copy(DU.uHor.value);
    const nk = (v) => lerp(1, v, w * (1 - dawn * 0.5));
    lights.key.intensity = day.key * (1 + S.heatSky.key * heatK) * nk(NT.key);
    lights.hemi.intensity = day.hemi * nk(NT.hemi);
    lights.rim.intensity = day.rim * nk(NT.rim);
    if (rocks) rocks.material.color.copy(rockDay).lerp(_col.copy(DU.uHor.value).multiplyScalar(0.8), w);
    AP.uniforms.uK.value = lerp(A.day, A.day * A.nightK, w);
    AP.uniforms.uColor.value.set(A.color).lerp(_col.set(A.night), w);
  }

  const _wm = new THREE.Color();

  // ---------- 물러나는 카메라 ----------
  const tanH = Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
  let viewTop = C.target[1] + Math.hypot(C.position[1] - C.target[1], C.position[2] - C.target[2]) * tanH;
  let viewing = false, viewTok = 0, alive = true, holding = false;
  let topY = 0;
  for (let i = 0; i < n; i++) topY = Math.max(topY, py[i]);
  function retreat(H, dur, ahead = R.ahead) {
    const Ht = H * ahead;
    const vis = Ht / R.fill;
    const d = vis / (2 * tanH);
    const ty = baseY + Ht * R.look;
    viewTop = ty + vis / 2;
    const tok = ++viewTok;
    viewing = true;
    ctx.view({ target: [d * R.sideK, ty, 0], distance: d, height: d * R.height, dur }).then(() => {
      if (!alive || tok !== viewTok) return;
      viewing = false;
      ctx.orbit(!holding);            // 이동 끝: 누르는 중이면 궤도 끔 유지
    });
  }

  // ---------- 상태·안내 ----------
  let heat = 0, night = 0, itAcc = 0, hintT = 0, stamped = false, started = false;
  const hintN = () => `커밋 ${commits} / ${NA}`;
  function hint() {
    if (!started) return;
    if (stamped) ctx.ui.setHint(`나무가 하늘까지 자랐습니다. (${hintN()})`);
    else if (night > 0) ctx.ui.setHint(`1.5시간 자고 일어나는 중… (${hintN()})`);
    else ctx.ui.setHint(`${holding ? '자라는 중' : '나무를 누르고 있어 보세요'} · 열기 ${Math.round(heat * 100)}% (${hintN()})`);
  }
  function release() {
    if (!holding) return;
    holding = false;
    if (!viewing) ctx.orbit(true);
    hint();
  }
  function startNight() {
    release();
    night = S.nightDur;
    nightT = 0;                                             // (배치 8) 암전 리듬 시계
    hint();
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function hitsTree(ray) {
    const H = topY - baseY;
    if (ray.distanceSqToSegment(_a.set(0, baseY, 0), _b.set(0, baseY + H * 0.45, 0)) < S.pick.trunk ** 2) return true;
    if (ray.distanceSqToPoint(_a.set(0, baseY + H * 0.62, 0)) < (H * S.pick.crownK) ** 2) return true;
    return SC.lobes.some((L) => ray.distanceSqToPoint(_a.set(L.c[0], baseY + L.c[1], L.c[2])) < (Math.max(...L.r) * 0.9) ** 2);
  }

  // ---------- 이전 달 → 이 달 (피드백 2라운드 착지 · 3라운드 단계, 사용자 2026-12-10 ★): 5월 끝 → 6월 ----------
  // 착지 = 5월 끝 모습: 같은 나무의 5월 나이·배율·기울기·굵기(stages[5].tree · 4월 oneTree 파이프) · 마른 껍질 · 누런 잎 ·
  //   덩굴 대역(주인공 + 밭 그루마다, 꽃 없음 — 5월에 급한 덩굴을 끊어 낸 뒤) · 5월 균열 · 작물 없음 · 5월 땅색(공용 intro) · 빛 점 없음.
  // 단계 (intro.raw = 시간 비례, IN.dur 초 — 한 번에 하나씩, 3라운드 "메마름을 털어내고 터져 나오는 기운 — 가장 빠르고 힘찬 변화"):
  //   ① 덩굴 IN.vines: 마름 → 끝부터 흘러내려 땅에 쌓임(중력) → 가라앉음 (셰이더 uniform만)
  //   ② 잎 바꿈 IN.leaves.swap: 뭉치마다 차례로 마른 뭉치가 잎으로 터져 흩날리고(leafFall) 같은 가지 끝에 초록 뭉치가 돋음 — 빈 가지 없음 ·
  //      밭 나무는 그루마다 차례로 초록 + 그 수관에서 마른 잎이 터짐
  //   ③ 폭발 성장 IN.tree: 5월 → 6월 나이·배율·굵기 (빠르게 나가 천천히 멈춤) · 껍질 싱싱 · 자라는 가지 끝 불티
  //   ④ 초록 번짐 IN.env: 땅색·하늘·안개·먼 나무 5월 → 6월을 나무에서 바깥으로 물결(landWave) · 균열이 같은 물결로 닫힘 · 작물이 돋음 · 둘레 풀
  //   ⑤ 빛 점 IN.attractors: 커밋 빛 점이 수관에서 솟아 제자리로
  //   끝(raw 1) = 6월 그래프로 그린 정지 모습 그대로 (대역 숨김). 떨어지던 잎은 끝난 뒤에도 마저 묻힘 (건너뛰기면 바로 치움)
  const intro = st.intro;
  const env = envIntro(intro);
  const h0 = land.heightAt(0, 0);
  landWave(THREE, land, IN.wave);
  const cracks = landCracks(THREE, land, ctx.config.land.months[5].cracks, { amount: 1, open: true, wave: IN.wave });
  const tuftCrops = tuftIntro(THREE, scene, 0, { grow: true, wave: IN.wave });
  const tuftRing = tuftIntro(THREE, scene, 1, { from: IN.ring.from, wave: IN.wave });
  const P5 = PREV.tree, V5 = PREV.vine;
  const mainVines = (() => {
    const segs5 = treeAt(skel, { ...OT, age: P5.age, scale: P5.scale, lean: P5.lean, leanAz: P5.leanAz });
    const base5 = h0 - P5.sink;
    for (const sg of segs5) { sg.a[1] += base5; sg.b[1] += base5; }
    const lift = V5.radius * V5.lift;
    const g = vineGeometry(THREE, segs5, skel, { ...IN.vines.main, radius: V5.radius }, V5, TC, h0 + lift, mulberry32(6066), {
      s0: P5.sink + lift, heightAt: (x, z) => land.heightAt(x, z) + lift, lag: IN.vines.lag,
    });
    g.setAttribute('aLag', new THREE.InstancedBufferAttribute(new Float32Array([0]), 1));
    const im = new THREE.InstancedMesh(g, vineMat, 1);
    im.name = 'm06_intro_vines';
    im.setMatrixAt(0, new THREE.Matrix4());
    im.receiveShadow = true;                             // 그림자는 안 드리움 (깊이 재질은 떨어짐을 모름)
    im.raycast = () => {};
    im.computeBoundingSphere();
    scene.add(im);
    return im;
  })();
  const visAt = (i, age) => clamp01((age - skel.segs[i].born) / skel.segs[i].dur);
  const cAnchor = baseSpots.map((sp, k) => {
    const t = segParam(sp.seg, sp.pos), i = sp.seg.i, c = bc[k];
    const P = [0, 1, 2].map((j) => sp.seg.a[j] + (sp.seg.b[j] - sp.seg.a[j]) * t);
    return { i, u: t * visAt(i, TR.age), off: [c.x - P[0], c.y - P[1], c.z - P[2]] };
  });
  const cur = [], byI = new Int32Array(skel.segs.length);
  const barkDry = new THREE.Color(TC.bark.dry), barkFresh = new THREE.Color(TC.bark.fresh);
  const LS = IN.leaves, FA = IN.fall;
  // 마른 뭉치 = 같은 자리 다른 칸 [NBC, 2·NBC) (새 가지 뭉치 칸 — 변화 중엔 비어 있음, 성장이 다시 칠함)
  const irand = mulberry32(6077);                      // 차례·잎·불티 (성장 rand 순서를 바꾸지 않게 따로)
  const cSw = Float32Array.from({ length: NBC }, () => irand());
  for (let c = 0; c < NBC; c++) clumps.setColorAt(NBC + c, _col.copy(fromLeaf).offsetHSL(0, 0, bc[c].j * TC.leaf.jitter));
  const cBurst = new Uint8Array(NBC), fBurst = new Uint8Array(fCrowns.length);
  const cPos = new Float32Array(NBC * 3);
  let cRs = 0;
  const leaves = leafFall(THREE, scene, land, NBC * FA.per + fCrowns.length * FA.perField, FA);
  const _lc = new THREE.Color();
  const leafCol = () => _lc.copy(fromLeaf).offsetHSL((irand() - 0.5) * 0.03, 0, (irand() - 0.5) * 0.12);
  // 밭 그루 o의 잎 바꿈이 시작하는 진행 (fieldGrow 셰이더 tk = K(1+S) − oS 의 CPU 거울, K = 1 − 진행)
  const fStart = (o) => (LS.fieldSpread * (1 - o)) / (1 + LS.fieldSpread);
  const crown = bc.reduce((v, c) => v.set(v.x + c.x / NBC, v.y + c.y / NBC, v.z + c.z / NBC), new THREE.Vector3());
  AP.uniforms.uFrom.value.copy(crown);
  AP.uniforms.uFlyStag.value = IN.attractors.stagger;
  const span = (w) => w[1] - w[0];
  const staggered = (r, w, lag, stag) => ramp(r, [w[0] + lag * stag * span(w), w[0] + (lag * stag + 1 - stag) * span(w)]);
  let introApplied = -1, lastE = -1, spAcc = 0;
  const finalColors = clumps.instanceColor.array.slice(0, NBC * 3);
  function applyIntro(r, dtR = 0) {
    if (r >= 1) {
      drawBranches(0);
      drawClumps(0);
      clumps.instanceColor.array.set(finalColors);
      clumps.instanceColor.needsUpdate = true;
      barkMat.color.copy(barkFresh);
      fBarkMat?.color.copy(barkFresh);
      FU.uFTintK.value = 0;
      mainVines.visible = false;
      fVineMeshes.forEach((m) => { m.visible = false; });
      cracks.set(0);
      tuftCrops?.set(1);
      tuftRing?.set(1);
      AP.uniforms.uFly.value = 1;
      return;
    }
    // ③ 폭발 성장: 5월 나이·배율·기울기·굵기(4월 oneTree 파이프) → 6월 (굵기 식 = 6월 pipe, 끝 = 6월 그래프 그리기와 같게) — 빠르게 나가 천천히 멈춤
    const xb = ramp(r, IN.tree.k), e = 1 - (1 - xb) ** IN.tree.burst;
    const age = lerp(P5.age, TR.age, e), sc = lerp(P5.scale, TR.scale, e), rs = sc / TR.scale;
    if (e !== lastE) {
      lastE = e;
      treeAt(skel, {
        age, scale: sc, lean: lerp(P5.lean, TR.lean, e), leanAz: lerp(P5.leanAz, TR.leanAz, e),
        tipR: lerp(OT.tipR, PP.tipR, e), exp: lerp(OT.exp, PP.exp, e), maxR: lerp(OT.maxR, PP.maxR, e),
        flare: lerp(OT.flare, PP.flare, e), flareH: lerp(OT.flareH, PP.flareH, e), out: cur,
      });
      const baseNow = h0 - lerp(P5.sink, TR.sink, e);
      byI.fill(-1);
      cur.forEach((sg, j) => {
        sg.a[1] += baseNow; sg.b[1] += baseNow; byI[sg.i] = j;
        const f = visAt(sg.i, age);
        if (f < 1) sg.r /= lerp(1, 0.4 + 0.6 * f, e);        // 나이 4.0에서 걸친 마디: 그래프처럼 끝까지 굵게
        const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], dz = sg.b[2] - sg.a[2], L = Math.hypot(dx, dy, dz) || 1;
        const ext = sg.r * JT.ext * e / L;                    // 그래프처럼 끝을 반지름 JT.ext배 늘림 (꺾인 곳 틈)
        sg.b[0] += dx * ext; sg.b[1] += dy * ext; sg.b[2] += dz * ext;
        branches.writeAt(j, sg);
      });
      branches.commit(cur.length);
      for (let c = 0; c < NBC; c++) {                         // 잎 뭉치 자리: 드러난 가장 깊은 조상 마디의 끝을 따라
        const A = cAnchor[c];
        let i = A.i;
        while (i >= 0 && byI[i] < 0) i = skel.segs[i].parent;
        if (i < 0) { cPos[c * 3 + 1] = -1e4; continue; }
        const sg = cur[byI[i]];
        let f = 1;
        if (i === A.i) { const vn = visAt(i, age); f = Math.min(A.u, vn) / Math.max(vn, 1e-6); }
        cPos[c * 3] = sg.a[0] + (sg.b[0] - sg.a[0]) * f + A.off[0] * rs;
        cPos[c * 3 + 1] = sg.a[1] + (sg.b[1] - sg.a[1]) * f + A.off[1] * rs;
        cPos[c * 3 + 2] = sg.a[2] + (sg.b[2] - sg.a[2]) * f + A.off[2] * rs;
        // 배치 12: 다 자라 갈 때 끝 그리기(bc 자리)로 미리 옮겨 둠 — 변화가 끝나 그래프로 바꿔 그릴 때 뭉치가 몇 cm 튀지 않게
        const wB = e ** 4;
        cPos[c * 3] = lerp(cPos[c * 3], bc[c].x, wB); cPos[c * 3 + 1] = lerp(cPos[c * 3 + 1], bc[c].y, wB); cPos[c * 3 + 2] = lerp(cPos[c * 3 + 2], bc[c].z, wB);
      }
      cRs = rs;
    }
    // 불티: 자라는 동안 가지 끝에서 (줄어드는 빠르기)
    if (xb > 0 && xb < 1 && cur.length) {
      spAcc += IN.sparks * (1 - xb) * dtR;
      for (; spAcc >= 1; spAcc--) {
        const sg = cur[Math.floor(irand() * cur.length)];
        if (sg.depth >= 2) emitSparkAt(sg.b[0], sg.b[1], sg.b[2], irand);
      }
    }
    // ② 잎 바꿈: 마른 뭉치는 터지며 빠르게 줄고, 같은 자리 초록 뭉치가 green0에서 돋아 자람
    for (let c = 0; c < NBC; c++) {
      const b = bc[c], u = staggered(r, LS.swap, cSw[c], LS.stagger), x = cPos[c * 3], y = cPos[c * 3 + 1], z = cPos[c * 3 + 2];
      const gk = u <= 0 ? 0 : lerp(LS.green0, 1, ease(u)), dk = 1 - ease(clamp01(u / LS.dryOut));
      if (u > 0 && !cBurst[c]) {
        cBurst[c] = 1;
        for (let k = 0; k < FA.per; k++) leaves.spawn(x, y, z, b.sz * cRs * 0.5, leafCol(), irand);
      }
      writeClump(c, x, y, z, b.ry, b.rx, b.sz * cRs * gk);
      writeClump(NBC + c, x, y, z, b.ry, b.rx, b.sz * cRs * dk);
    }
    clumps.count = 2 * NBC;
    clumps.instanceMatrix.needsUpdate = true;
    clumps.instanceColor.needsUpdate = true;
    const ps = ramp(r, LS.swap);
    FU.uFTintK.value = 1 - ps;
    fCrowns.forEach((F, i) => {
      if (fBurst[i] || ps <= fStart(F.o) + 0.02) return;
      fBurst[i] = 1;
      for (let k = 0; k < FA.perField; k++) leaves.spawn(F.c.x, F.c.y, F.c.z, F.r, leafCol(), irand);
    });
    const kb = ease(ramp(r, IN.bark));
    barkMat.color.copy(barkDry).lerp(barkFresh, kb);
    fBarkMat?.color.copy(barkDry).lerp(barkFresh, kb);
    // ① 덩굴: 마름 → 끝부터 흘러내려 쌓임 → 가라앉음 (다 묻히면 숨김)
    const VU = vineMat.userData.U, VI = IN.vines;
    VU.uVineWither.value = ease(ramp(r, VI.wither)) * VI.witherMax;
    VU.uVineFall.value = ramp(r, VI.fall);
    VU.uVineSink.value = ease(ramp(r, VI.sink));
    const vis = r < VI.sink[1];
    mainVines.visible = vis;
    fVineMeshes.forEach((m) => { m.visible = vis; });
    // ④ 초록 번짐 (물결 — 앞머리 반지름 = wave.R1 × k / (1 − k))
    const ke = ramp(r, IN.env);                             // 시간 비례 (앞머리가 밭을 지나는 데 시간을 — 물결이 보이게)
    env.set(ke);
    cracks.set(1 - ke);
    tuftCrops?.set(ramp(r, IN.crops));
    tuftRing?.set(ke);
    // ⑤ 빛 점
    AP.uniforms.uFly.value = ramp(r, IN.attractors.k);
  }

  writeAttractors();
  applyIntro(0);

  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { commits, goal: S.goal, heat, night, holding, stamped }; },
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    intro,
    update(dt, t) {
      const end = ctx.perf.time('m06');
      intro.update(dt);
      if (intro.raw !== introApplied) {
        if (intro.raw >= 1 && intro.raw - introApplied > 0.05) leaves.clear();   // 건너뛰기(raw가 한 번에 끝으로) → 떨어지던 잎도 바로 치움
        applyIntro(intro.raw, Math.max(0, intro.raw - introApplied) * IN.dur);
        introApplied = intro.raw;
      }
      leaves.step(dt);                                      // 떨어지던 잎은 변화가 끝난 뒤에도 마저 내려앉아 묻힘
      let rate = 0, nightK = -1, skyDirty = false;
      if (night > 0) {
        night -= dt;
        nightK = clamp01(1 - night / S.nightDur);
        droop = Math.sin(Math.PI * Math.min(1, nightK * 1.15));
        heat = Math.max(0, heat - dt / (S.nightDur * 0.5));
        skyDirty = true;
        if (night <= 0) { night = 0; droop = 0; nightK = -1; hint(); }
      } else if (holding && !done) {
        rate = SC.rate;
        heat = Math.min(1, heat + dt / S.heatTime);
        skyDirty = true;
        if (heat >= 1) startNight();
      } else if (heat > 0) {
        heat = Math.max(0, heat - dt / S.coolTime);
        skyDirty = true;
      }
      // (배치 8) 보이는 열 단계: 목표 쪽으로 stepDur s에 차오름 (내려갈 땐 coolTime 따라 천천히)
      const hg = heatGoal(heat);
      const hv0 = heatVis;
      // 배치 12: 단계 하나(1 / 문턱 수)가 stepDur s에 (전엔 0..1 전체가 stepDur s → 단계 하나 ≈ 0.12 s에 뒤집혔음)
      const stepSpan = HS.stepped ? 1 / HS.steps.length : 1;
      heatVis = hg > heatVis ? Math.min(hg, heatVis + dt * stepSpan / HS.stepDur) : Math.max(hg, heatVis - dt * stepSpan / Math.max(0.3, HS.stepDur * 2));
      if (heatVis !== hv0) skyDirty = true;
      if (nightT >= 0) { nightT += dt; if (nightT > NE.in + NE.hold + NE.out) nightT = -1; }
      const hs = heatShow(heatVis);
      if (skyDirty) applySky(hs, nightK);
      heatFx.update(t, ctx.renderer);
      heatFx.set({ edge: HS.edge.amp * hs, tintK: HS.edge.tintK * hs, dip: nightDip(nightT) });

      let grew = false;
      if (rate > 0) {
        clock += dt;
        itAcc += rate * dt;
        while (itAcc >= 1 && !done) {
          itAcc -= 1;
          if (iterate()) {
            grew = true;
            for (const i of newNodes) if (spRand() < SP.perNode) queueSpark(i);
          }
        }
      } else if (growFrom < n && grownK(n - 1) < 1) clock += dt;     // 놓은 뒤에도 막 돋던 마디는 끝까지
      if (grew) rebuildClumpList();
      const radMoving = stepRad(dt), clumpMoving = stepClumpVis(dt);
      if (grew) {
        for (let i = growFrom; i < n; i++) topY = Math.max(topY, py[i]);
        drawBranches(0);
        drawClumps(0);
      } else if (growFrom < n) {
        drawBranches(radMoving ? 0 : growFrom);
        drawClumps(droop > 0 || clumpMoving ? 0 : clumpGrowFrom);
        if (grownK(n - 1) >= 1) { growFrom = n; clumpGrowFrom = clumpNodes.length; }
      } else {
        if (radMoving) drawBranches(0);
        if (night > 0 || clumpMoving) drawClumps(0);
      }
      if (aDirty || apFading) writeAttractors(dt);
      AP.uniforms.uTime.value = t;
      if (spPend.length) flushSparks();
      stepSparks(dt);

      // 커밋 ≈ goal → 도장 + 마지막 넓은 구도 / 나무가 보이는 위쪽을 채우면 물러남
      if (!stamped && commits >= S.goal && alive) {
        stamped = true;
        hint();
        ctx.ui.stamp();
        retreat(topY - baseY, R.finalDur, R.finalAhead);     // 마지막: 다 자란 나무 전체 (밭을 넘어 하늘로)
      } else if (!viewing && topY > viewTop - (viewTop - baseY) * (1 - R.fill)) {
        retreat(topY - baseY, R.dur);
      }
      hintT += dt;
      if (hintT >= S.hintEvery && (holding || heat > 0) && night <= 0) { hintT = 0; hint(); }
      // 밭 작은 나무: 커밋 진행을 부드럽게 따라 자람 + 밤 처짐 (uniform만)
      fieldGrow += (clamp01(commits / S.goal) - fieldGrow) * (1 - Math.exp(-FT.follow * dt));
      FU.uFGrow.value = fieldGrow;
      FU.uFDroop.value = droop;
      if (clumpShadow) clumpShadow.count = clumps.count;    // (배치 8) 그림자 대역 = 같은 수
      end();
    },
    warm: (r) => heatFx.warm(r),                            // (배치 8) 열 패스 재질 예열 (장면 밖)
    onEnter() { intro.start(); },
    onExit() {
      alive = false;            // 이탈: 도장·시점 약속 무시 (궤도·시점은 main이 되돌림)
      ++viewTok;
      holding = false;
    },
    onPointer(ev) {
      if (!alive) return;
      if (!intro.done) {        // 변화 중 누르기 (★): 남은 변화를 빨리 감기만 (배치 10) — 성장으로 세지 않음
        if (ev.type === 'down' && ev.button === 0) intro.skip();
        return;
      }
      if (ev.type === 'down' && ev.button === 0 && night <= 0 && hitsTree(ev.ray)) {
        holding = true;
        started = true;
        ctx.orbit(false);         // 누르는 동안 드래그가 카메라를 돌리지 않게
        hint();
      } else if (ev.type === 'up' || (ev.type === 'move' && holding && ev.native && ev.native.buttons === 0)) {
        release();
      }
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => {
      st.post.resize(w, h);
      AP.uniforms.uScale.value = h / (2 * tanH);
      sparks.uniforms.uScale.value = h / (2 * tanH);      // 배치 12: 불티 크기도 해상도 따라
    },
    dispose() {
      alive = false;
      fieldExtra.forEach((m) => m.dispose());
      st.dispose();
    },
  };
}
