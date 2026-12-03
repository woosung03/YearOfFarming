// 4월 공허함 — 싹이 안 남. 설계 = .claude/skills/design-works/m04.md §배치 2 퀄업
// 밭 전체(15~160 m) = 빈 고랑(토막이 빠지고 어긋남) + 흐트러진 흙덩이(노이즈로 어긋남). 모든 움직임 0.3배.
// 두 랜턴(팀원과 나) = 메타볼 스칼라장 F = Σ rᵢ²/dᵢ²의 원천. 지면이 F로 빛나고(셰이더), Marching Squares 등고선 4겹이
// 빛 웅덩이 테두리를 그림. 랜턴이 피곤해지면(약 40 s) rᵢ가 줄어 두 웅덩이가 떨어져 각자 작아지고,
// 랜턴에 마우스를 올리면 그 r이 커져 웅덩이가 다시 하나로 합쳐짐. 먼지는 Random Walk로 0.3배 속도, 등고선 밖 어둠에서만.
// 화분(랜턴 사이) 클릭 → ctx.view로 속을 들여다봄(비어 있음) → 도장. 다시 클릭·시간 경과 → ctx.view(null).
import {
  glowSprite, glowTexture, part, ownMaterials, materialsByName, tagged, disposeTree, damp,
} from './_lib_d.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';
import { PoissonSampler } from '../src/algo/poisson.js';

export const month = 4;

// Marching Squares 선분 표: 칸 코너 v0(i,j) v1(i+1,j) v2(i+1,j+1) v3(i,j+1), 변 e0 v0-v1 · e1 v1-v2 · e2 v2-v3 · e3 v3-v0
const MS_EDGES = [
  [], [3, 0], [0, 1], [3, 1], [1, 2], null, [0, 2], [3, 2],
  [2, 3], [0, 2], null, [1, 2], [1, 3], [0, 1], [0, 3], [],
];

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w04;
  const TS = C.timeScale;
  const PL = C.pool;
  const CT = C.contour;
  const group = new THREE.Group();
  group.name = 'work_m04';
  const contains = (x, z) => ctx.sector.contains(x, z);
  const MID = Math.hypot(ctx.sector.center.x, ctx.sector.center.z);   // 작품 로컬 (0,0,MID) = 마당 중심
  const rnd = mulberry32(404);
  const noise = createNoise(41);

  const [ridgeRoot, pot, ...lanternRoots] = await Promise.all([
    ctx.loadGLB('models/m04_ridge.glb'),
    ctx.loadGLB('models/m04_pot.glb'),
    ...C.lanternPos.map(() => ctx.loadGLB('models/m04_lantern.glb')),
  ]);

  // ---------- 메타볼 장 (#21): 셰이더·CPU가 같은 값 ----------
  const lv = PL.levels;
  const poolUniforms = {
    uL: { value: new THREE.Vector4(C.lanternPos[0][0], C.lanternPos[0][2], C.lanternPos[1][0], C.lanternPos[1][2]) },
    uR2: { value: new THREE.Vector2(1, 1) },
    uLv: { value: new THREE.Vector4(lv[0], lv[1], lv[2], lv[3]) },
    uPoolColor: { value: new THREE.Color(PL.color) },
    uPoolGain: { value: PL.gain },
  };
  const r2 = [1, 1];
  function field(x, z) {
    const ax = x - C.lanternPos[0][0], az = z - C.lanternPos[0][2];
    const bx = x - C.lanternPos[1][0], bz = z - C.lanternPos[1][2];
    return r2[0] / Math.max(ax * ax + az * az, 1) + r2[1] / Math.max(bx * bx + bz * bz, 1);
  }
  /** 지면 재질에 빛 웅덩이 채움을 넣는다 (메시 로컬 = 작품 로컬: 메시는 group 바로 아래·변환 없음) */
  function poolify(mat) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, poolUniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPoolXZ;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec4 pp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            pp = instanceMatrix * pp;
          #endif
            vPoolXZ = pp.xz; }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vPoolXZ;
          uniform vec4 uL; uniform vec2 uR2; uniform vec4 uLv; uniform vec3 uPoolColor; uniform float uPoolGain;
          float poolF(vec2 p) {
            vec2 a = p - uL.xy, b = p - uL.zw;
            return uR2.x / max(dot(a, a), 1.0) + uR2.y / max(dot(b, b), 1.0);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float f = poolF(vPoolXZ);
            float k = smoothstep(uLv.x * 0.45, uLv.x, f) * (0.35 + 0.65 * smoothstep(uLv.x, uLv.w, f));
            totalEmissiveRadiance += uPoolColor * uPoolGain * k; }`);
    };
    mat.customProgramCacheKey = () => 'm04pool';
    return mat;
  }

  // ---------- 밭 전체 빈 고랑 (인스턴싱, 반지름 방향 줄 — 토막이 빠지고 어긋남) ----------
  const F = C.furrow;
  const half = ctx.sector.span / 2 - F.margin * Math.PI / 180;
  const placed = [];
  for (let j = 0; j < F.rows; j++) {
    const phi = -half + (j + 0.5) * (2 * half / F.rows);
    const r0 = Math.max(ctx.sector.innerR + 0.6,
      j % 8 === 0 ? F.startR[0] : j % 4 === 0 ? F.startR[1] : j % 2 === 0 ? F.startR[2] : F.startR[3]);
    const r1 = ctx.sector.outerR - 0.6;
    const n = Math.max(1, Math.round((r1 - r0) / F.seg));
    const len = (r1 - r0) / n;
    const hs = 0.8 + rnd() * 0.35;
    for (let i = 0; i < n; i++) {
      if (rnd() < F.gap) continue;
      placed.push({ phi, r: r0 + (i + 0.5) * len, len, hs, yaw: (rnd() - 0.5) * 2 * F.yawJitter });
    }
  }
  ridgeRoot.updateMatrixWorld(true);
  const ridgeMesh = ridgeRoot.getObjectByName('m04_ridge');
  const clodMesh = part(ridgeRoot, 'm04_ridge_clod');
  const ridges = new THREE.InstancedMesh(ridgeMesh.geometry, poolify(ridgeMesh.material.clone()), placed.length);
  ridges.frustumCulled = false;   // 밭 전체
  ridges.raycast = () => {};
  ridges.castShadow = false;
  ridges.receiveShadow = false;   // 160 m 밭에서 그림자 지도 줄무늬
  group.add(ridges);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    placed.forEach((g, k) => {
      const dx = Math.sin(g.phi), dz = -Math.cos(g.phi);
      q.setFromAxisAngle(up, Math.atan2(dx, dz) + g.yaw);
      p.set(dx * g.r, 0, MID + dz * g.r);
      s.set(1, g.hs, g.len / F.seg);
      ridges.setMatrixAt(k, m.compose(p, q, s));
      ridges.setColorAt(k, col.setScalar(1 - F.tint + rnd() * F.tint * 2));
    });
    ridges.instanceMatrix.needsUpdate = true;
    ridges.instanceColor.needsUpdate = true;
  }

  // 흙 바닥: 부채꼴 판
  {
    const N = 48, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const phi = -ctx.sector.span / 2 + (i / N) * ctx.sector.span;
      for (const r of [ctx.sector.innerR, ctx.sector.outerR]) pos.push(Math.sin(phi) * r, F.bedY, MID - Math.cos(phi) * r);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nrm = new Float32Array(pos.length);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(idx);
    const bed = new THREE.Mesh(g, poolify(new THREE.MeshStandardMaterial({
      color: F.bedColor, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    })));
    bed.raycast = () => {};
    group.add(bed);
  }

  // 흐트러진 흙덩이 (Poisson 배치, 노이즈로 제자리에서 어긋남)
  const CL = C.clods;
  const sampler = new PoissonSampler({
    minDist: CL.minDist, bounds: { minX: -64, maxX: 64, minZ: -75, maxZ: 75 }, contains, seed: 44,
  });
  sampler.fill();
  const clodBase = [];
  for (let i = 0; i < sampler.points.length; i += 2) {
    clodBase.push({
      x: sampler.points[i], z: sampler.points[i + 1], yaw: rnd() * Math.PI * 2,
      s: CL.scale[0] + rnd() * (CL.scale[1] - CL.scale[0]),
    });
  }
  const clods = new THREE.InstancedMesh(clodMesh.geometry, poolify(clodMesh.material.clone()), clodBase.length);
  clods.frustumCulled = false;
  clods.raycast = () => {};
  clods.castShadow = false;
  clods.receiveShadow = false;
  group.add(clods);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  function writeClods(w) {
    clodBase.forEach((c, i) => {
      const nx = noise.noise3(c.x * 0.05, c.z * 0.05, w);
      const nz = noise.noise3(c.x * 0.05 + 31.7, c.z * 0.05 - 12.3, w);
      _p.set(c.x + nx * CL.amp, 0, c.z + nz * CL.amp);
      _q.setFromAxisAngle(_up, c.yaw + nx * CL.rot);
      _s.setScalar(c.s);
      clods.setMatrixAt(i, _m.compose(_p, _q, _s));
    });
    clods.instanceMatrix.needsUpdate = true;
  }
  writeClods(0);

  // ---------- 화분 (랜턴 사이) ----------
  pot.position.fromArray(C.potPos);
  pot.rotation.y = C.potYaw;
  pot.scale.setScalar(C.potScale);
  pot.userData.m04Pot = true;
  group.add(pot);
  const potHit = new THREE.Mesh(
    new THREE.CylinderGeometry(C.potHitR, C.potHitR, 2.6, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  potHit.position.set(C.potPos[0], 1.3, C.potPos[2]);
  potHit.userData.m04Pot = true;
  group.add(potHit);

  // ---------- 랜턴 2개 (팀원과 나) ----------
  const lanterns = lanternRoots.map((root, i) => {
    ownMaterials(root);   // 같은 glb 2개 → 재질을 따로
    root.position.fromArray(C.lanternPos[i]);
    root.rotation.y = C.lanternYaw[i];
    root.scale.setScalar(C.lanternScale);
    root.userData.m04Lantern = i;
    group.add(root);
    const glass = part(root, 'm04_lantern_glass');
    const mat = materialsByName(glass).m04_glass;
    mat.color.set(C.lanternGlassOff);
    mat.emissive = new THREE.Color(C.lanternColor);
    const halo = glowSprite(THREE, C.haloColor, C.haloSize / C.lanternScale, C.haloOpacity);
    halo.position.copy(glass.position);
    halo.raycast = () => {};
    root.add(halo);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(C.lanternHitR / C.lanternScale, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(glass.position);
    root.add(hit);
    return { root, mat, halo, level: 1 + (C.lanternFloor - 1) * C.tireStart, phase: i * 1.7 };
  });

  // ---------- 등고선 (Marching Squares #37) ----------
  const NG = CT.grid;
  const B = { minX: -63, maxX: 63, minZ: -74, maxZ: 75 };
  const dxg = (B.maxX - B.minX) / NG, dzg = (B.maxZ - B.minZ) / NG;
  const vals = new Float32Array((NG + 1) * (NG + 1));
  const cellIn = new Uint8Array(NG * NG);
  for (let j = 0; j < NG; j++) {
    for (let i = 0; i < NG; i++) {
      const x0 = B.minX + i * dxg, z0 = B.minZ + j * dzg;
      cellIn[j * NG + i] = contains(x0, z0) && contains(x0 + dxg, z0) && contains(x0, z0 + dzg) && contains(x0 + dxg, z0 + dzg) ? 1 : 0;
    }
  }
  const MAXS = CT.maxSegs;
  const cPos = new Float32Array(MAXS * 12);
  const cN = new Float32Array(MAXS * 8);   // 리본 옆 방향 (xz 단위 벡터 × 쪽) — 폭은 셰이더가 거리에 맞춰 정함
  const cU = new Float32Array(MAXS * 4);   // 쪽 −1 / +1 (빛 단면)
  const cG = new Float32Array(MAXS * 4);
  const cIdx = new Uint32Array(MAXS * 6);
  for (let i = 0; i < MAXS; i++) cU.set([1, -1, 1, -1], i * 4);
  for (let i = 0; i < MAXS; i++) { const b = i * 4; cIdx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6); }
  const contourGeo = new THREE.BufferGeometry();
  contourGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3).setUsage(THREE.DynamicDrawUsage));
  contourGeo.setAttribute('aN', new THREE.BufferAttribute(cN, 2).setUsage(THREE.DynamicDrawUsage));
  contourGeo.setAttribute('aU', new THREE.BufferAttribute(cU, 1));
  contourGeo.setAttribute('aG', new THREE.BufferAttribute(cG, 1).setUsage(THREE.DynamicDrawUsage));
  contourGeo.setIndex(new THREE.BufferAttribute(cIdx, 1));
  contourGeo.setDrawRange(0, 0);
  const contourUniforms = {
    uColor: { value: new THREE.Color(CT.color) }, uAlpha: { value: CT.opacity },
    uPull: { value: CT.depthPull }, uW: { value: CT.width * 0.5 }, uPx: { value: CT.minPx * 0.5 * Math.tan(THREE.MathUtils.degToRad(ctx.config.camera.fov / 2)) * 2 / 720 },
  };
  const contours = new THREE.Mesh(contourGeo, new THREE.ShaderMaterial({
    uniforms: contourUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec2 aN; attribute float aU; attribute float aG; uniform float uW, uPx, uPull; varying float vU; varying float vG;
      void main() {
        vG = aG; vU = aU;
        float dist = length((modelViewMatrix * vec4(position, 1.0)).xyz);
        vec3 p = position;
        p.xz += aN * max(uW, uPx * dist);   // 멀리(SELECT 부감)서도 최소 몇 픽셀 폭
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xyz *= 1.0 - uPull;              // 눈 쪽으로 살짝 당김: 화면 위치 그대로, 깊이만 앞 (멀리서 고랑에 묻히지 않게)
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uAlpha; varying float vU; varying float vG;
      void main() { gl_FragColor = vec4(uColor, uAlpha * vG * exp(-vU * vU * 3.0)); }`,
  }));
  contours.frustumCulled = false;
  contours.raycast = () => {};
  contours.renderOrder = 2;
  group.add(contours);

  let nSeg = 0;
  function pushSeg(ax, az, bx, bz, g) {
    if (nSeg >= MAXS) return;
    const w = CT.width * 0.5;
    let tx = bx - ax, tz = bz - az;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len; tz /= len;
    const ex = tx * w, ez = tz * w;   // 이음매 덮기
    const o = nSeg * 12, y = CT.y;
    cPos[o] = ax - ex; cPos[o + 1] = y; cPos[o + 2] = az - ez;
    cPos[o + 3] = ax - ex; cPos[o + 4] = y; cPos[o + 5] = az - ez;
    cPos[o + 6] = bx + ex; cPos[o + 7] = y; cPos[o + 8] = bz + ez;
    cPos[o + 9] = bx + ex; cPos[o + 10] = y; cPos[o + 11] = bz + ez;
    const n = nSeg * 8;
    cN[n] = -tz; cN[n + 1] = tx; cN[n + 2] = tz; cN[n + 3] = -tx;
    cN[n + 4] = -tz; cN[n + 5] = tx; cN[n + 6] = tz; cN[n + 7] = -tx;
    cG.fill(g, nSeg * 4, nSeg * 4 + 4);
    nSeg++;
  }
  const ex = [0, 0, 0, 0], ez = [0, 0, 0, 0];
  function marchingSquares() {
    for (let j = 0; j <= NG; j++) {
      const z = B.minZ + j * dzg;
      for (let i = 0; i <= NG; i++) vals[j * (NG + 1) + i] = field(B.minX + i * dxg, z);
    }
    nSeg = 0;
    for (let li = 0; li < lv.length; li++) {
      const L = lv[li], g = CT.levelGain[li];
      for (let j = 0; j < NG; j++) {
        for (let i = 0; i < NG; i++) {
          if (!cellIn[j * NG + i]) continue;
          const k0 = j * (NG + 1) + i;
          const v0 = vals[k0], v1 = vals[k0 + 1], v2 = vals[k0 + NG + 2], v3 = vals[k0 + NG + 1];
          const cs = (v0 > L ? 1 : 0) | (v1 > L ? 2 : 0) | (v2 > L ? 4 : 0) | (v3 > L ? 8 : 0);
          if (cs === 0 || cs === 15) continue;
          const x0 = B.minX + i * dxg, z0 = B.minZ + j * dzg;
          // 변 위 교차점 (선형 보간)
          ex[0] = x0 + dxg * (L - v0) / (v1 - v0); ez[0] = z0;
          ex[1] = x0 + dxg; ez[1] = z0 + dzg * (L - v1) / (v2 - v1);
          ex[2] = x0 + dxg * (L - v3) / (v2 - v3); ez[2] = z0 + dzg;
          ex[3] = x0; ez[3] = z0 + dzg * (L - v0) / (v3 - v0);
          let segs = MS_EDGES[cs];
          if (segs === null) {   // 안장점: 칸 가운데 값으로 이음 결정
            const mid = (v0 + v1 + v2 + v3) / 4 > L;
            segs = cs === 5 ? (mid ? [0, 1, 2, 3] : [3, 0, 1, 2]) : (mid ? [3, 0, 1, 2] : [0, 1, 2, 3]);
          }
          for (let s = 0; s < segs.length; s += 2) pushSeg(ex[segs[s]], ez[segs[s]], ex[segs[s + 1]], ez[segs[s + 1]], g);
        }
      }
    }
    contourGeo.attributes.position.needsUpdate = true;
    contourGeo.attributes.aG.needsUpdate = true;
    contourGeo.attributes.aN.needsUpdate = true;
    contourGeo.setDrawRange(0, nSeg * 6);
  }

  // ---------- 먼지 (Random Walk #44) — 등고선 밖 어둠에서만 ----------
  const D = C.dust;
  const dPos = new Float32Array(D.count * 3);
  const dAlpha = new Float32Array(D.count);
  const dDir = new Float32Array(D.count * 2);
  function placeDust(i) {
    let x, z;
    do { x = B.minX + rnd() * (B.maxX - B.minX); z = B.minZ + rnd() * (B.maxZ - B.minZ); } while (!contains(x, z));
    dPos[i * 3] = x; dPos[i * 3 + 1] = D.height[0] + rnd() * (D.height[1] - D.height[0]); dPos[i * 3 + 2] = z;
    const a = rnd() * Math.PI * 2;
    dDir[i * 2] = Math.cos(a); dDir[i * 2 + 1] = Math.sin(a);
  }
  for (let i = 0; i < D.count; i++) placeDust(i);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1));
  const dustUniforms = {
    uAlpha: { value: D.opacity }, uSize: { value: D.size }, uScale: { value: 800 },
    uColor: { value: new THREE.Color(D.color) }, uMap: { value: glowTexture(THREE) },
  };
  const dust = new THREE.Points(dustGeo, new THREE.ShaderMaterial({
    uniforms: dustUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aAlpha; uniform float uSize, uScale; varying float vA;
      void main() {
        vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.0, uSize * uScale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; uniform vec3 uColor; uniform sampler2D uMap; varying float vA;
      void main() { if (vA <= 0.01) discard; gl_FragColor = vec4(uColor, uAlpha * vA * texture2D(uMap, gl_PointCoord).a); }`,
  }));
  dust.frustumCulled = false;
  dust.raycast = () => {};
  dust.visible = false;
  group.add(dust);
  function stepDust(sdt) {
    const turn = Math.min(1, sdt * 2);   // 걸음마다 방향을 새로 고를 확률
    const L0 = lv[0];
    for (let i = 0; i < D.count; i++) {
      if (rnd() < turn) {
        const a = rnd() * Math.PI * 2;
        dDir[i * 2] = Math.cos(a); dDir[i * 2 + 1] = Math.sin(a);
      }
      const o = i * 3;
      dPos[o] += dDir[i * 2] * D.step * sdt;
      dPos[o + 2] += dDir[i * 2 + 1] * D.step * sdt;
      dPos[o + 1] += (rnd() - 0.5) * D.step * 0.4 * sdt;
      if (dPos[o + 1] < D.height[0] || dPos[o + 1] > D.height[1] || !contains(dPos[o], dPos[o + 2])) placeDust(i);
      const f = field(dPos[o], dPos[o + 2]);
      dAlpha[i] = 1 - Math.min(1, Math.max(0, (f - L0 * 0.4) / (L0 * 0.6)));   // 등고선 안 = 안 보임
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustGeo.attributes.aAlpha.needsUpdate = true;
  }

  // ---------- 상태 ----------
  let fatigue = C.tireStart;   // 0..1 피곤해짐 (FIELD/SELECT 정면에서 쌓임, 줄지 않음)
  let hovered = -1;
  let looking = 0;       // 0 = 아님, 1 = 들여다보러 가는 중, 2 = 보는 중
  let lookT = 0;
  let lookToken = 0;
  let msClock = 1e9;     // 등고선 다시 계산까지 남은 시간
  const potInside = new THREE.Vector3(C.potPos[0], C.look.y * C.potScale, C.potPos[2]);

  function applyLanterns(t, breathe = 0) {
    lanterns.forEach((l, i) => {
      const fl = 1 + C.flicker * Math.sin(t * TS * C.flickerFreq * 6.283 + l.phase) * Math.sin(t * TS * 1.3 + l.phase * 2);
      const lvl = l.level * l.level;   // 어두운 쪽을 더 어둡게 (호버 대비)
      l.mat.emissiveIntensity = C.lanternBright * lvl * fl;
      l.halo.material.opacity = C.haloOpacity * lvl;
      l.halo.visible = l.level > 0.02;
      const r = (PL.rMin + (PL.rMax - PL.rMin) * l.level) * (1 + breathe * Math.sin(t * PL.breatheFreq * 6.283 + l.phase));
      r2[i] = r * r;
    });
    poolUniforms.uR2.value.set(r2[0], r2[1]);
  }

  function startLook() {
    looking = 1;
    lookT = 0;
    const token = ++lookToken;
    ctx.ui.setHint('화분 속을 들여다봅니다…');
    ctx.view({
      target: potInside, distance: C.look.distance * C.potScale, height: C.look.height * C.potScale, dur: C.look.dur,
    }).then(() => {
      if (token !== lookToken || looking !== 1) return;
      looking = 2;
      ctx.ui.setHint('화분 속은 비어 있습니다. (클릭하면 돌아갑니다)');
      ctx.ui.stamp();
    });
  }

  function endLook() {
    if (!looking) return;
    looking = 0;
    lookToken++;
    ctx.view(null);
    hint();
  }

  function hint() { ctx.ui.setHint(`${ctx.info.hint} 화분을 클릭하면 속을 들여다봅니다.`); }

  applyLanterns(0);
  marchingSquares();

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') { dust.visible = false; return; }   // 멀리서는 지금 웅덩이·밝기 그대로 멈춤
      const sdt = dt * TS;
      fatigue = Math.min(1, fatigue + sdt / C.tireDur);
      lanterns.forEach((l, i) => {
        const target = i === hovered ? 1 : 1 + (C.lanternFloor - 1) * fatigue;
        l.level = damp(l.level, target, target > l.level ? C.hoverRise : C.hoverFall, dt);
      });
      applyLanterns(t, state === 'focus' ? PL.breathe : 0);
      dustUniforms.uScale.value = window.innerHeight * 0.5 * Math.min(window.devicePixelRatio, 2)
        / Math.tan(THREE.MathUtils.degToRad(ctx.config.camera.fov / 2));
      dust.visible = true;

      msClock += dt;
      if (msClock >= 1 / (state === 'field' ? CT.fieldHz : CT.focusHz)) { msClock = 0; marchingSquares(); }
      if (state !== 'field') return;   // focus = 웅덩이만 숨 쉼 (먼지·흙덩이 멈춤)

      writeClods(t * TS * C.clods.freq);
      stepDust(sdt);

      if (looking === 2) {
        lookT += dt;
        if (lookT > C.lookHold) endLook();
      }
    },
    onEnter() { hint(); msClock = 1e9; },
    onExit() {
      // 카메라는 main이 정리 (다음 착지는 기본 시점) → 상태만 지움
      looking = 0; lookToken++;
      hovered = -1;
    },
    onPointer(ev) {
      if (ev.type === 'move') {
        const l = ev.hit && tagged(ev.hit.object, 'm04Lantern');
        hovered = l ? l.userData.m04Lantern : -1;
        return;
      }
      if (ev.type !== 'down' || ev.button !== 0) return;
      if (looking) { endLook(); return; }
      if (ev.hit && tagged(ev.hit.object, 'm04Pot')) startLook();
    },
    dispose() { disposeTree(group); },
  };
}
