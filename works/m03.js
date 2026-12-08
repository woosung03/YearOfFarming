// 3월 설렘 — 파종. 설계 = .claude/skills/design-works/m03.md §배치 3 재기획 (1학기 한 그루 이야기의 첫 장)
// 심기 전: 빛나는 씨앗(공용 _tree.js loadSeed)이 마당 쪽 공중에서 맥동. 밭(안쪽 1/3)을 클릭 → 씨앗이 그 자리로 떨어져 묻힘.
// 묻히면 ctx.view로 지면 높이 단면 시점(개미집 관찰통): 위 = 지면·하늘, 아래 = 씨앗 둘레를 잘라 낸 흙 단면.
// 주 L-System(#09): 뿌리 문법 F → F[-F]F[+F][F]이 시간에 따라 자동으로 세대 진행(6 s × 4세대, 중력 쪽으로 휨),
//   마디 길이 고정 → 이전 세대 그림이 그대로 남고 새 뿌리가 자라 나옴. 굵기 = 파이프 모델(createBranches), 재질 = barkMaterial.
// 보조 Curl Noise(#07): 흙 속 물기 입자가 컬 노이즈 장을 흐르다 가까운 뿌리 끝으로 끌려가 스며듦(세대마다 많아짐).
// 지상: 세대마다 새싹이 조금씩(Shape Key) → 마지막 떡잎 둘. 4세대 = 도장. 밭 나머지 = 갓 갈아놓은 고랑(인스턴싱).
// focus = 씨앗 맥동 + 지면 아래가 희미하게 비치는 빛 줄기. idle = 정지. 심은 상태는 FIELD를 떠나도 유지.
import {
  glowSprite, glowTexture, ringTexture, groundDecal, part, materialsByName,
  disposeTree, heartbeat, easeOutCubic, easeInOut, clamp01,
} from './_lib_d.js';
import {
  loadSeed, barkMaterial, createBranches, lsystem, turtle, pipeRadii,
} from '../stages/_tree.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';

export const month = 3;
const DEG = Math.PI / 180;

/** 뿌리 세대 1..G를 미리 계산: 마지막 세대 마디 목록 + 마디마다 처음 나온 세대·세대별 굵기 */
function buildRoots(R, origin) {
  const segKey = (s) => `${s.a.map((v) => Math.round(v * 100)).join(',')}>${s.b.map((v) => Math.round(v * 100)).join(',')}`;
  const opts = {
    origin, heading: [0, -1, 0], normal: [0, 0, 1], angle: R.angle, seg: R.seg, jitter: R.jitter,
    tropism: { dir: [0, -1, 0], k: R.tropism },
  };
  const gens = [];
  for (let g = 1; g <= R.gens; g++) {
    const t = turtle(lsystem(R.axiom, R.rule, g), opts);
    pipeRadii(t.segs, { tipR: R.tipR, exp: R.exp, maxR: R.maxR });
    gens.push(t);
  }
  const final = gens[R.gens - 1].segs;
  const index = new Map(final.map((s, i) => [segKey(s), i]));
  const born = new Uint8Array(final.length).fill(R.gens);
  const radius = [];                       // radius[g][i] (g = 0..G, 0 = 없음)
  radius.push(new Float32Array(final.length));
  const minNew = [0], maxD = [0];
  for (let g = 1; g <= R.gens; g++) {
    const r = new Float32Array(final.length);
    let md = 0;
    for (const s of gens[g - 1].segs) {
      const i = index.get(segKey(s));
      if (i === undefined) continue;
      r[i] = s.r;
      if (born[i] > g) born[i] = g;
      md = Math.max(md, s.d1);
    }
    radius.push(r);
    maxD.push(md);
  }
  for (let g = 1; g <= R.gens; g++) {
    let mn = Infinity;
    final.forEach((s, i) => { if (born[i] === g) mn = Math.min(mn, s.d0); });
    minNew.push(mn === Infinity ? 0 : mn);
  }
  return { segs: final, born, radius, minNew, maxD };
}

/** 단면 흙 셰이더 (조명 없이 위가 조금 밝은 가짜 빛): 층·돌(보로노이)·습기 얼룩·바깥 어두워짐 */
function soilMaterial(THREE, S) {
  const col = (c) => new THREE.Color(c);
  return new THREE.ShaderMaterial({
    uniforms: {
      uSoil0: { value: col(S.soil[0]) }, uSoil1: { value: col(S.soil[1]) },
      uSoil2: { value: col(S.soil[2]) }, uSoil3: { value: col(S.soil[3]) },
      uStone: { value: col(S.stone) }, uWet: { value: S.wet },
      uHalf: { value: S.width / 2 }, uDepth: { value: S.depth },
    },
    vertexShader: /* glsl */`
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSoil0, uSoil1, uSoil2, uSoil3, uStone; uniform float uWet, uHalf, uDepth;
      varying vec2 vP;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 17.1)); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.15 * vnoise(p * 4.3 - 1.9); }
      void main() {
        float d = -vP.y;                                  // 깊이 (m)
        float b1 = 0.5 + 0.25 * fbm(vec2(vP.x * 0.7, 1.0));
        float b2 = 2.3 + 0.6 * fbm(vec2(vP.x * 0.3, 5.0));
        float b3 = 5.2 + 0.8 * fbm(vec2(vP.x * 0.25, 9.0));
        vec3 c = mix(uSoil0, uSoil1, smoothstep(b1 - 0.12, b1 + 0.12, d));
        c = mix(c, uSoil2, smoothstep(b2 - 0.3, b2 + 0.3, d));
        c = mix(c, uSoil3, smoothstep(b3 - 0.3, b3 + 0.3, d));
        // 흙 알갱이
        c *= 0.9 + 0.2 * vnoise(vP * 38.0) + 0.08 * (h21(floor(vP * 120.0)) - 0.5);
        // 습기 얼룩 (어둡고 살짝 푸름)
        float wet = smoothstep(0.55, 0.78, fbm(vP * vec2(0.35, 0.55) + 11.0));
        c = mix(c, c * uWet * vec3(0.92, 0.97, 1.08), wet);
        // 돌: 보로노이 칸마다 하나, 깊을수록 많음
        vec2 g = vP / 0.85; vec2 gi = floor(g), gf = fract(g);
        float best = 9.0; vec2 bestId = vec2(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 o = vec2(float(x), float(y));
          vec2 pt = o + 0.2 + 0.6 * h22(gi + o) - gf;
          float dd = dot(pt * vec2(1.0, 1.5), pt * vec2(1.0, 1.5));
          if (dd < best) { best = dd; bestId = gi + o; }
        }
        float rs = 0.05 + 0.2 * h21(bestId + 3.3);
        float keep = step(h21(bestId + 7.7), 0.12 + 0.35 * smoothstep(0.8, 6.0, d));
        float stone = keep * (1.0 - smoothstep(rs * rs * 0.7, rs * rs, best));
        vec3 sc = uStone * (0.75 + 0.35 * h21(bestId)) * (1.0 - 0.35 * smoothstep(0.0, rs * rs, best));
        c = mix(c, sc, stone);
        // 지면 선: 맨 위 몇 cm는 부슬부슬 어두운 겉흙
        c *= 1.0 - 0.45 * smoothstep(0.08, 0.0, d - 0.04 * vnoise(vec2(vP.x * 9.0, 0.0)));
        // 가짜 빛: 위가 조금 밝음 + 단면 밖(width × depth)으로 어두워짐
        c *= 0.95 + 0.3 * exp(-d * 0.35);
        float fx = smoothstep(uHalf, uHalf + 6.0, abs(vP.x)), fy = smoothstep(uDepth, uDepth + 3.0, d);
        c *= 1.0 - 0.8 * max(fx, fy);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** 지면에 눕힌 빛 리본 (경로 거리 aD로 흐르는 빛) */
function ribbonMesh(THREE, segs, ST) {
  const pos = new Float32Array(segs.length * 12), aD = new Float32Array(segs.length * 4), aU = new Float32Array(segs.length * 4);
  const idx = new Uint32Array(segs.length * 6);
  segs.forEach((s, i) => {
    const w = ST.width * 0.5 * 0.72 ** Math.max(0, s.depth - 1);
    const dx = s.b[0] - s.a[0], dz = s.b[2] - s.a[2], len = Math.hypot(dx, dz) || 1;
    const tx = dx / len, tz = dz / len, nx = -tz * w, nz = tx * w, ex = tx * w * 0.6, ez = tz * w * 0.6;
    const P = [
      [s.a[0] - ex + nx, s.a[2] - ez + nz, s.d0, -1], [s.a[0] - ex - nx, s.a[2] - ez - nz, s.d0, 1],
      [s.b[0] + ex + nx, s.b[2] + ez + nz, s.d1, -1], [s.b[0] + ex - nx, s.b[2] + ez - nz, s.d1, 1],
    ];
    P.forEach(([x, z, d, u], k) => { pos.set([x, ST.y + s.depth * 0.003, z], (i * 4 + k) * 3); aD[i * 4 + k] = d; aU[i * 4 + k] = u; });
    const b = i * 4;
    idx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(aD, 1));
  g.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const uniforms = {
    uAlpha: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(ST.color) },
    uFlowSpeed: { value: ST.flowSpeed }, uFlowAmp: { value: ST.flowAmp },
  };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aD; attribute float aU; varying float vD; varying float vU;
      void main() { vD = aD; vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha, uTime, uFlowSpeed, uFlowAmp; uniform vec3 uColor; varying float vD; varying float vU;
      void main() {
        float core = exp(-vU * vU * 4.0);
        float flow = 1.0 + uFlowAmp * sin(vD * 0.9 - uTime * uFlowSpeed);
        gl_FragColor = vec4(uColor, uAlpha * core * flow * (1.0 - 0.5 * smoothstep(2.0, 9.0, vD)));
      }`,
  }));
  mesh.raycast = () => {};
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

function pointsMaterial(THREE, { color, size, opacity }) {
  const uniforms = {
    uAlpha: { value: opacity }, uSize: { value: size }, uScale: { value: 800 },
    uColor: { value: new THREE.Color(color) }, uMap: { value: glowTexture(THREE) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aAlpha; uniform float uSize, uScale; varying float vA;
      void main() {
        vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.5, uSize * uScale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; uniform vec3 uColor; uniform sampler2D uMap; varying float vA;
      void main() { if (vA <= 0.01) discard; gl_FragColor = vec4(uColor, uAlpha * vA * texture2D(uMap, gl_PointCoord).a); }`,
  });
  return { mat, uniforms };
}

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w03;
  const S = C.section;
  const R = C.roots;
  const W = C.water;
  const group = new THREE.Group();
  group.name = 'work_m03';
  const contains = (x, z) => ctx.sector.contains(x, z);
  const MID = Math.hypot(ctx.sector.center.x, ctx.sector.center.z);   // 작품 로컬 (0,0,MID) = 마당 중심
  const rnd = mulberry32(303);
  const noise = createNoise(37);

  const [ridgeRoot, seedRoot] = await Promise.all([
    ctx.loadGLB('models/m03_ridge.glb'),
    loadSeed(ctx),
  ]);

  // ---------- 밭 전체 고랑 (인스턴싱, 반지름 방향 줄) ----------
  const F = C.furrow;
  const half = ctx.sector.span / 2 - F.margin * DEG;
  const rowPlan = [];
  for (let j = 0; j < F.rows; j++) {
    const phi = -half + (j + 0.5) * (2 * half / F.rows);
    const r0 = j % 8 === 0 ? F.startR[0] : j % 4 === 0 ? F.startR[1] : j % 2 === 0 ? F.startR[2] : F.startR[3];
    const r1 = ctx.sector.outerR - 0.6;
    const n = Math.max(1, Math.round((r1 - r0) / F.seg));
    rowPlan.push({ phi, r0: Math.max(r0, ctx.sector.innerR + 0.6), r1, n });
  }
  const ridgeCount = rowPlan.reduce((a, r) => a + r.n, 0);
  const ridgeMeshes = [];
  ridgeRoot.updateMatrixWorld(true);
  ridgeRoot.traverse((o) => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, ridgeCount);
    im.castShadow = false;
    im.receiveShadow = false;   // 160 m 밭에서 그림자 지도 해상도가 모자라 줄무늬가 생김
    im.frustumCulled = false;   // 밭 전체 — 늘 화면에 걸침
    im.raycast = () => {};
    ridgeMeshes.push(im);
    group.add(im);
  });
  const ridgeMat = [];   // 원래 행렬 (단면 시점에서 앞 쐐기만 숨겼다 되돌림)
  const ridgeXZ = new Float32Array(ridgeCount * 2);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    let k = 0;
    for (const row of rowPlan) {
      const dx = Math.sin(row.phi), dz = -Math.cos(row.phi);   // 마당 → 바깥 (작품 로컬)
      q.setFromAxisAngle(up, Math.atan2(dx, dz));
      const len = (row.r1 - row.r0) / row.n;
      const hs = 0.85 + rnd() * 0.3;                            // 줄마다 높이 (줄 안에서는 같음 → 이음매 없음)
      for (let i = 0; i < row.n; i++) {
        const r = row.r0 + (i + 0.5) * len;
        p.set(dx * r, 0, MID + dz * r);
        s.set(1, hs, len / F.seg);   // x 뒤집기 금지: InstancedMesh는 인스턴스별 음수 배율의 면 방향을 못 뒤집음
        m.compose(p, q, s);
        ridgeMat.push(m.clone());
        ridgeXZ[k * 2] = p.x; ridgeXZ[k * 2 + 1] = p.z;
        col.setScalar(1 - F.tint + rnd() * F.tint * 2);
        for (const im of ridgeMeshes) { im.setMatrixAt(k, m); im.setColorAt(k, col); }
        k++;
      }
    }
    for (const im of ridgeMeshes) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  let corridorOn = false;
  /** 단면 앞(카메라 쪽) 쐐기 안 고랑 숨기기 — 지면 높이 시점에서 눈앞을 가리지 않게 */
  function setCorridor(on) {
    if (on === corridorOn) return;
    corridorOn = on;
    const [len, w0, grow] = S.corridor;
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    for (let k = 0; k < ridgeCount; k++) {
      const dx = ridgeXZ[k * 2] - plant.x, dz = ridgeXZ[k * 2 + 1] - plant.z;
      const lz = dx * sn + dz * cs, lx = dx * cs - dz * sn;
      const inside = on && lz > -1.5 && lz < len && Math.abs(lx) < w0 + Math.max(0, lz) * grow;
      for (const im of ridgeMeshes) im.setMatrixAt(k, inside ? zeroM : ridgeMat[k]);
    }
    for (const im of ridgeMeshes) im.instanceMatrix.needsUpdate = true;
  }

  // 흙 바닥: 부채꼴 판 (월드 바닥 위 살짝)
  {
    const N = 48, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const phi = -ctx.sector.span / 2 + (i / N) * ctx.sector.span;
      for (const r of [ctx.sector.innerR, ctx.sector.outerR]) pos.push(Math.sin(phi) * r, F.bedY, MID - Math.cos(phi) * r);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const nrm = new Float32Array(pos.length);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const bed = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      color: F.bedColor, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    bed.raycast = () => {};
    group.add(bed);
  }

  // ---------- 씨앗 (공용 키트) ----------
  const hoverPos = new THREE.Vector3().fromArray(C.hoverPos);
  seedRoot.position.copy(hoverPos);
  seedRoot.scale.setScalar(C.hoverScale);
  seedRoot.traverse((o) => { o.raycast = () => {}; });
  group.add(seedRoot);
  const sprout = part(seedRoot, 'm03_sprout');
  const seedMat = materialsByName(seedRoot).m03_seed_glow;
  const sproutMat = materialsByName(sprout).m03_sprout;
  sproutMat.emissive = sproutMat.color.clone();
  sproutMat.emissiveIntensity = 0.12;
  const keys = sprout.morphTargetInfluences;   // [stage1, stage2, stage3] (절대 모양, 합 ≤ 1로 섞음)
  sprout.visible = false;                       // 심기 전엔 닫힌 눈도 숨김 (씨앗만)

  const halo = glowSprite(THREE, C.haloColor, C.haloSize, C.haloOpacity);
  halo.raycast = () => {};
  group.add(halo);
  const groundGlow = groundDecal(THREE, glowTexture(THREE), C.groundGlowColor, 0);
  group.add(groundGlow);
  const ring = groundDecal(THREE, ringTexture(THREE), C.ringColor, 0);
  ring.visible = false;
  group.add(ring);

  // ---------- 단면 (심은 자리 = 원점, +Z = 카메라 쪽 앞면) ----------
  const section = new THREE.Group();
  section.name = 'm03_section';
  section.visible = false;
  group.add(section);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(S.faceW, S.faceH), soilMaterial(THREE, S));
  face.geometry.translate(0, -S.faceH / 2, 0);
  face.raycast = () => {};
  section.add(face);

  // 뿌리 L-System (#09) — 세대 1..4 미리 계산
  const seedH = 0.416 * C.plantScale;               // m03_seed 높이 0.416 m (생성기 SEED_R·STRETCH)
  const rootOrigin = [0, C.plantY + seedH * 0.15, 0];
  const RT = buildRoots(R, rootOrigin);
  // 거의 평면: 단면 앞으로 살짝 (점마다 같은 함수 → 이음매 없음)
  const lift = (p) => { p[2] = R.zLift + R.zAmp * (0.5 + 0.5 * noise.noise3(p[0] * 0.8, p[1] * 0.8, 3.1)); };
  for (const s of RT.segs) { s.a = s.a.slice(); s.b = s.b.slice(); lift(s.a); lift(s.b); }
  const rootMat = barkMaterial(THREE, ctx.config.tree, 'fresh');
  rootMat.emissive = new THREE.Color(R.glow);
  rootMat.emissiveIntensity = R.glowIntensity;
  const roots = createBranches(THREE, ctx.config.tree, { capacity: RT.segs.length, material: rootMat });
  roots.mesh.castShadow = false;
  roots.mesh.receiveShadow = false;
  roots.mesh.frustumCulled = false;
  roots.mesh.raycast = () => {};
  section.add(roots.mesh);

  // 물기 (Curl Noise #07) — 단면 앞 평면 위 입자
  const WMAX = W.counts[W.counts.length - 1];
  const wPos = new Float32Array(WMAX * 3), wAlpha = new Float32Array(WMAX);
  const wAge = new Float32Array(WMAX), wLife = new Float32Array(WMAX);
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  waterGeo.setAttribute('aAlpha', new THREE.BufferAttribute(wAlpha, 1));
  const waterPM = pointsMaterial(THREE, W);
  const water = new THREE.Points(waterGeo, waterPM.mat);
  water.frustumCulled = false;
  water.raycast = () => {};
  water.renderOrder = 3;
  section.add(water);
  const [bx0, bx1, by0, by1] = W.box;
  function spawnWater(i, randomAge) {
    wPos[i * 3] = bx0 + rnd() * (bx1 - bx0);
    wPos[i * 3 + 1] = by0 + rnd() * (by1 - by0);
    wPos[i * 3 + 2] = R.zLift + R.zAmp + 0.04;
    wLife[i] = W.life[0] + rnd() * (W.life[1] - W.life[0]);
    wAge[i] = randomAge ? rnd() * wLife[i] : 0;
  }
  for (let i = 0; i < WMAX; i++) spawnWater(i, true);

  // 뿌리 끝 → 가까운 끝 격자 (물기 끌림). 3 Hz로 다시 계산
  const GC = 0.5, GX = Math.ceil((bx1 - bx0) / GC), GY = Math.ceil((by1 - by0) / GC);
  const nearTip = new Int32Array(GX * GY).fill(-1);
  const tipXY = new Float32Array(RT.segs.length * 2);
  let tipN = 0;

  // ---------- 지면 아래 빛 줄기 (focus·idle·FIELD 위 시점) ----------
  const ST = C.streaks;
  const streakSegs = [];
  {
    const str = lsystem('F', R.rule, ST.gens);
    for (let k = 0; k < 5; k++) {   // 다섯 갈래를 사방으로 (72°씩)
      const a = (k * 72 + 18) * DEG;
      streakSegs.push(...turtle(str, {
        heading: [Math.sin(a), 0, -Math.cos(a)], normal: [0, 1, 0], angle: R.angle, seg: ST.seg, jitter: R.jitter * 1.5,
      }).segs);
    }
  }
  const streaks = ribbonMesh(THREE, streakSegs, ST);
  group.add(streaks.mesh);

  // ---------- 지상 꽃가루 빛 몇 개 (Curl) ----------
  const PL = C.pollen;
  const pPos = new Float32Array(PL.count * 3), pAlpha = new Float32Array(PL.count);
  const pAge = new Float32Array(PL.count), pLife = new Float32Array(PL.count);
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pollenGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
  const pollenPM = pointsMaterial(THREE, PL);
  pollenPM.uniforms.uScale = waterPM.uniforms.uScale;
  const pollen = new THREE.Points(pollenGeo, pollenPM.mat);
  pollen.frustumCulled = false;
  pollen.raycast = () => {};
  pollen.renderOrder = 4;
  group.add(pollen);

  // ---------- 봄비·안개 판 (FIELD에서만) ----------
  const ambient = new THREE.Group();
  ambient.visible = false;
  group.add(ambient);
  const RN = C.rain;
  const rainPos = new Float32Array(RN.count * 6);
  for (let i = 0; i < RN.count; i++) {
    const x = RN.center[0] + (rnd() - 0.5) * RN.box[0];
    const y = RN.center[1] + (rnd() - 0.5) * RN.box[1];
    const z = RN.center[2] + (rnd() - 0.5) * RN.box[2];
    rainPos.set([x, y, z, x, y + RN.len, z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
    color: RN.color, transparent: true, opacity: RN.opacity, depthWrite: false,
  }));
  rain.raycast = () => {};
  rain.frustumCulled = false;
  ambient.add(rain);
  const FG = C.fog;
  const fogs = [];
  for (let i = 0; i < FG.count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(THREE), color: FG.color, opacity: FG.opacity, transparent: true, depthWrite: false,
    }));
    let x, z;
    do { x = (rnd() - 0.5) * 110; z = (rnd() - 0.5) * 140; } while (!contains(x, z) || z > FG.maxZ);
    s.userData.base = new THREE.Vector3(x, FG.y + rnd() * 3, z);
    s.userData.phase = rnd() * 6.283;
    s.position.copy(s.userData.base);
    s.scale.set(FG.size, FG.size * 0.4, 1);
    s.raycast = () => {};
    fogs.push(s);
    ambient.add(s);
  }

  // ---------- 상태 ----------
  let phase = 'hover';            // 'hover' → 'falling' → 'planted' (FIELD를 떠나도 유지)
  const plant = new THREE.Vector3(0, 0, hoverPos.z);   // 심은 자리 (작품 로컬 지면)
  let yaw = 0;                    // 단면 앞면이 향하는 방향 (작품 로컬 +Z 기준 회전)
  let fallT = 0;
  let ringT = -1;
  let growP = 0;                  // 뿌리 진행 0..gens (세대 = ceil)
  let shownGen = -1;              // 안내·시점을 맞춘 세대
  let stamped = false;
  let sectionView = false;        // 지금 단면 시점인가 (또는 가는 중)
  let viewToken = 0;
  let camTarget = new THREE.Vector3(0, ctx.config.camera.field.lookY, 0);   // 지금 궤도 카메라 시선 (작품 로컬)
  let lastState = 'idle';
  let rootsDirty = true;
  let tipClock = 0;
  let down = null;
  const segOut = [];
  const curl = [0, 0];

  function placeStreaks() {
    streaks.mesh.position.set(plant.x, 0, plant.z);
    groundGlow.position.set(plant.x, ST.y + 0.05, plant.z);
    ring.position.set(plant.x, ST.y + 0.08, plant.z);
  }
  placeStreaks();

  function spawnPollen(i, randomAge) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * PL.radius;
    pPos[i * 3] = plant.x + Math.cos(a) * r;
    pPos[i * 3 + 1] = 0.2 + rnd() * (randomAge ? PL.height : 0.6);
    pPos[i * 3 + 2] = plant.z + Math.sin(a) * r;
    pLife[i] = PL.life[0] + rnd() * (PL.life[1] - PL.life[0]);
    pAge[i] = randomAge ? rnd() * pLife[i] : 0;
  }
  for (let i = 0; i < PL.count; i++) spawnPollen(i, true);

  /** 심을 자리: 밭 안쪽 1/3, 옆 경계에서 plantMargin 안으로 당김 */
  function clampPlant(x, z) {
    let r = Math.hypot(x, MID - z);
    let a = Math.atan2(x, MID - z);
    r = Math.min(C.plantR[1], Math.max(C.plantR[0], r));
    const lim = ctx.sector.span / 2 - C.plantMargin / r;
    a = Math.max(-lim, Math.min(lim, a));
    return new THREE.Vector3(Math.sin(a) * r, 0, MID - Math.cos(a) * r);
  }

  /** 세대 g 시점: 단면 앞(+Z 쪽), 지면 바로 아래 높이, tilt만큼 내려다봄 */
  function sectionPose(g) {
    const d = S.dist[Math.min(g, S.dist.length - 1)];
    const lookY = S.camY - d * Math.sin(S.tilt * DEG);
    const target = new THREE.Vector3(0, lookY, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).add(plant);
    return { target, distance: d, height: S.camY - lookY };
  }

  function goSection(g, dur) {
    const token = ++viewToken;
    sectionView = true;
    setCorridor(true);
    ctx.orbit(false);
    const pose = sectionPose(g);
    camTarget = pose.target.clone();
    return ctx.view({ target: pose.target.toArray(), distance: pose.distance, height: pose.height, dur })
      .then(() => token === viewToken);
  }

  function leaveSection() {
    ++viewToken;
    sectionView = false;
    setCorridor(false);
    camTarget.set(0, ctx.config.camera.field.lookY, 0);
    ctx.view(null).then(() => { if (!sectionView) ctx.orbit(true); });
  }

  /** 카메라(작품 로컬)와 지금 시선으로 단면 방향을 정함 — ctx.view는 지금 수평 방향을 유지하므로 앞면이 카메라를 보게 */
  function aimSection(camLocal) {
    const dx = camLocal.x - camTarget.x, dz = camLocal.z - camTarget.z;
    yaw = Math.hypot(dx, dz) > 1e-3 ? Math.atan2(dx, dz) : 0;
    section.position.copy(plant);
    section.rotation.y = yaw;
  }

  function hint() {
    if (phase !== 'planted') { ctx.ui.setHint(ctx.info.hint); return; }
    const g = Math.min(R.gens, Math.max(1, Math.ceil(growP)));
    ctx.ui.setHint(growP >= R.gens ? `뿌리가 다 자랐습니다. (${R.gens} / ${R.gens})` : `뿌리가 자라는 중… (${g} / ${R.gens})`);
  }

  function startPlant(p, camLocal) {
    plant.copy(clampPlant(p.x, p.z));
    phase = 'falling';
    fallT = 0;
    aimSection(camLocal);
    placeStreaks();
    for (let i = 0; i < PL.count; i++) spawnPollen(i, true);
  }

  function landSeed() {
    phase = 'planted';
    section.add(seedRoot);
    seedRoot.position.set(0, C.plantY, 0);
    seedRoot.scale.setScalar(C.plantScale);
    seedRoot.rotation.set(0, 0, 0);
    sprout.visible = true;
    section.visible = true;
    halo.visible = false;
    ringT = 0;
    ring.visible = true;
    hint();
    goSection(0, S.viewDur);
  }

  // ---- 뿌리 표시 ----
  function writeRoots() {
    const g = Math.min(R.gens, Math.max(1, Math.ceil(growP)));
    const f = clamp01(growP - (g - 1));
    const reveal = growP <= 0 ? -1 : RT.minNew[g] + (RT.maxD[g] + 0.01 - RT.minNew[g]) * easeInOut(f);
    const rOld = RT.radius[g - 1], rNew = RT.radius[g];
    segOut.length = 0;
    tipN = 0;
    const segs = RT.segs;
    for (let i = 0; i < segs.length; i++) {
      const b = RT.born[i];
      if (b > g) continue;
      const s = segs[i];
      if (b === g && s.d0 >= reveal) continue;
      const k = b < g ? 1 : Math.min(1, (reveal - s.d0) / (s.d1 - s.d0));
      const end = k >= 1 ? s.b : [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k, s.a[2] + (s.b[2] - s.a[2]) * k];
      const r = b < g ? rOld[i] + (rNew[i] - rOld[i]) * easeInOut(f) : rNew[i] * Math.min(1, 0.35 + 0.65 * k);
      segOut.push({ a: s.a, b: end, r });
      // 끝: 이번 세대에 끝 개수 1인 마디 (자라는 끝 + 이전 끝)
      if ((s.leaves ?? 1) <= 1.01 || b === g) { tipXY[tipN * 2] = end[0]; tipXY[tipN * 2 + 1] = end[1]; tipN++; }
    }
    roots.set(segOut);
    rootsDirty = false;
  }
  // 마디의 끝 개수(지금 마지막 세대 기준) — 끝 판정용
  pipeRadii(RT.segs, { tipR: R.tipR, exp: R.exp, maxR: R.maxR });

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

  function stepWater(dt, t, n, pull) {
    const ct = t * W.curlTime;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      wAge[i] += dt;
      if (wAge[i] >= wLife[i]) spawnWater(i, false);
      let x = wPos[o], y = wPos[o + 1];
      noise.curl2(x * W.curlScale, y * W.curlScale, ct, 1e-3, curl);
      let vx = curl[0] * W.curlAmp, vy = curl[1] * W.curlAmp;
      const gx = Math.floor((x - bx0) / GC), gy = Math.floor((y - by0) / GC);
      let soak = 1;
      if (pull > 0 && gx >= 0 && gx < GX && gy >= 0 && gy < GY) {
        const ti = nearTip[gy * GX + gx];
        if (ti >= 0) {
          const dx = tipXY[ti * 2] - x, dy = tipXY[ti * 2 + 1] - y, d = Math.hypot(dx, dy) || 1;
          const k = pull * (1 - d / (W.reach * 1.4));
          vx += (dx / d) * k; vy += (dy / d) * k;
          if (d < W.absorb) { spawnWater(i, false); continue; }   // 뿌리 끝에 스며듦
          soak = Math.min(1, d / 0.6);
        }
      }
      x += vx * dt; y += vy * dt;
      if (x < bx0 || x > bx1 || y < by0 || y > by1) { spawnWater(i, false); continue; }
      wPos[o] = x; wPos[o + 1] = y;
      const k = wAge[i] / wLife[i];
      wAlpha[i] = Math.min(1, k * 4) * Math.min(1, (1 - k) * 3) * soak;
    }
    for (let i = n; i < WMAX; i++) wAlpha[i] = 0;
    waterGeo.attributes.position.needsUpdate = true;
    waterGeo.attributes.aAlpha.needsUpdate = true;
    waterGeo.setDrawRange(0, n);
  }

  function stepPollen(dt, t) {
    const ct = t * PL.curlTime;
    for (let i = 0; i < PL.count; i++) {
      pAge[i] += dt;
      const o = i * 3;
      if (pAge[i] >= pLife[i] || pPos[o + 1] > PL.height) spawnPollen(i, false);
      noise.curl2(pPos[o] * PL.curlScale, pPos[o + 2] * PL.curlScale, ct, 1e-3, curl);
      pPos[o] += curl[0] * PL.curlAmp * dt;
      pPos[o + 2] += curl[1] * PL.curlAmp * dt;
      pPos[o + 1] += PL.rise * dt;
      const k = pAge[i] / pLife[i];
      pAlpha[i] = Math.min(1, k * 4) * Math.min(1, (1 - k) * 3);
    }
    pollenGeo.attributes.position.needsUpdate = true;
    pollenGeo.attributes.aAlpha.needsUpdate = true;
  }

  /** 새싹 Shape Key: 진행 0..4 → 닫힌 눈 → stage1 → stage2(떡잎 둘 + 본잎 눈) */
  function applySprout() {
    keys.fill(0);
    const p = growP;
    if (p <= 1) sprout.scale.setScalar(0.4 + 0.6 * easeOutCubic(p));
    else sprout.scale.setScalar(1);
    if (p > 1 && p <= 3) keys[0] = easeInOut(clamp01((p - 1) / 2));
    else if (p > 3) { const k = easeInOut(clamp01(p - 3)); keys[0] = 1 - k; keys[1] = k; }
  }

  applySprout();
  halo.position.copy(hoverPos);

  return {
    group,
    update(dt, t, state) {
      const entered = state !== lastState;
      lastState = state;
      const hb = heartbeat((t / C.pulsePeriod) % 1);
      seedMat.emissiveIntensity = C.glowBase + C.glowAmp * hb;
      const sc = window.innerHeight * 0.5 * Math.min(window.devicePixelRatio, 2) / Math.tan(THREE.MathUtils.degToRad(ctx.config.camera.fov / 2));
      waterPM.uniforms.uScale.value = sc;

      // 지면 아래 빛 줄기: 단면 시점이 아닐 때 (심기 전엔 희미한 미리보기)
      const grownK = phase === 'planted' ? 0.45 + 0.55 * clamp01(growP / R.gens) : 0.45;
      const breathe = state === 'idle' ? 1 : 1 - ST.breathe + ST.breathe * (0.5 + 0.5 * Math.sin(t * ST.breatheFreq * 6.283));
      streaks.uniforms.uAlpha.value = ST.opacity * grownK * breathe;
      streaks.mesh.visible = !sectionView;
      streaks.uniforms.uTime.value = state === 'idle' ? 0 : t;
      groundGlow.visible = phase === 'planted' && !sectionView;
      groundGlow.material.opacity = C.groundGlowOpacity * (0.6 + 0.4 * hb);
      groundGlow.scale.setScalar(C.groundGlowR * (1 + 0.15 * hb) * (1 + growP * 0.25));

      if (phase === 'hover') {
        const bob = state === 'idle' ? 0 : Math.sin(t * 1.1) * C.hoverBob;
        seedRoot.position.set(hoverPos.x, hoverPos.y + bob, hoverPos.z);
        seedRoot.rotation.y = state === 'idle' ? 0 : t * 0.3;
        halo.position.copy(seedRoot.position).y += 0.9;
        halo.scale.setScalar(C.haloSize * (1 + C.haloPulse * hb));
        halo.material.opacity = C.haloOpacity;
      }

      if (state !== 'field') {
        ambient.visible = false;
        section.visible = false;
        pollen.visible = false;
        return;
      }

      // ---- field ----
      ambient.visible = true;
      section.visible = phase === 'planted';
      pollen.visible = true;
      if (entered) { rootsDirty = true; }

      if (phase === 'falling') {
        fallT = Math.min(1, fallT + dt / C.fallDur);
        const k = fallT * fallT;   // 떨어짐 = 가속
        const to = new THREE.Vector3(plant.x, C.plantY, plant.z);
        seedRoot.position.lerpVectors(hoverPos, to, easeInOut(fallT));
        seedRoot.position.y = hoverPos.y + (C.plantY - hoverPos.y) * k + Math.sin(fallT * Math.PI) * 2;
        seedRoot.scale.setScalar(C.hoverScale + (C.plantScale - C.hoverScale) * easeInOut(fallT));
        seedRoot.rotation.y += dt * 2;
        halo.position.copy(seedRoot.position).y += 0.9;
        halo.material.opacity = C.haloOpacity * (1 - fallT);
        if (fallT >= 1) landSeed();
      }

      if (phase === 'planted') {
        if (growP < R.gens) {
          const prev = growP;
          growP = Math.min(R.gens, growP + dt / R.genDur);
          applySprout();
          rootsDirty = true;
          const g = Math.ceil(growP);
          if (g !== shownGen) {
            shownGen = g;
            hint();
            if (sectionView && g > 1) goSection(g, S.stepDur);
          }
          if (prev < R.gens && growP >= R.gens) {
            hint();
            if (!stamped) { stamped = true; ctx.ui.stamp(); }
          }
        }
        if (rootsDirty) writeRoots();
        tipClock -= dt;
        if (tipClock <= 0) { tipClock = 1 / 3; updateTipGrid(); }
        const gNow = Math.min(R.gens, Math.ceil(growP));
        if (sectionView) stepWater(dt, t, W.counts[gNow], W.pull[gNow]);
        water.visible = sectionView;
      }

      if (ringT >= 0) {
        ringT += dt;
        const k = clamp01(ringT / C.ringDur);
        ring.scale.setScalar(0.5 + easeOutCubic(k) * C.ringR);
        ring.material.opacity = C.ringOpacity * (1 - k);
        if (k >= 1) { ringT = -1; ring.visible = false; }
      }

      stepPollen(dt, t);

      // 봄비
      const lo = RN.center[1] - RN.box[1] / 2;
      const fall = RN.speed * dt;
      for (let i = 0; i < RN.count; i++) {
        const o = i * 6;
        rainPos[o + 1] -= fall; rainPos[o + 4] -= fall;
        if (rainPos[o + 1] < lo) { rainPos[o + 1] += RN.box[1]; rainPos[o + 4] += RN.box[1]; }
      }
      rainGeo.attributes.position.needsUpdate = true;
      for (const s of fogs) {
        const p = s.userData.phase;
        s.position.set(
          s.userData.base.x + Math.sin(t * FG.drift + p) * 4,
          s.userData.base.y,
          s.userData.base.z + Math.cos(t * FG.drift * 0.7 + p) * 3,
        );
      }
    },
    onEnter() {
      camTarget.set(0, ctx.config.camera.field.lookY, 0);
      sectionView = false;
      hint();
      if (phase === 'planted') {
        // 다시 오면: 착지 시점(마당 쪽 정면)에서 단면으로 바로 내려감 — 심은 상태 유지
        const fc = ctx.config.camera.field;
        aimSection(new THREE.Vector3(0, fc.eyeY, MID - fc.camR));
        shownGen = Math.ceil(growP);
        goSection(Math.max(0, Math.ceil(growP)), S.viewDur);
      }
    },
    onExit() {
      ++viewToken;
      sectionView = false;
      setCorridor(false);
      if (phase === 'falling') { fallT = 1; landSeed(); ++viewToken; sectionView = false; setCorridor(false); }
      down = null;
    },
    onPointer(ev) {
      if (ev.button !== 0) return;
      if (ev.type === 'down') { down = { x: ev.native.clientX, y: ev.native.clientY, t: performance.now() }; return; }
      if (ev.type !== 'up' || !down) return;
      const moved = Math.hypot(ev.native.clientX - down.x, ev.native.clientY - down.y);
      const quick = performance.now() - down.t < 600;
      down = null;
      if (moved > 6 || !quick) return;   // 드래그(궤도 카메라) 제외
      group.updateMatrixWorld();
      const camLocal = group.worldToLocal(ev.ray.origin.clone());
      if (phase === 'hover') {
        const p = new THREE.Vector3();
        const hitGround = ev.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
        const local = hitGround ? group.worldToLocal(p) : new THREE.Vector3(hoverPos.x, 0, hoverPos.z);
        startPlant(local, camLocal);
      } else if (phase === 'planted') {
        if (sectionView) leaveSection();
        else { aimSection(camLocal); goSection(Math.max(0, Math.ceil(growP)), S.viewDur); }
      }
    },
    dispose() {
      roots.mesh.geometry.dispose();
      rootMat.dispose();
      disposeTree(group);
    },
  };
}
