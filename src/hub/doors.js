// 달마다 빛나는 문 (사용자 2026-12-09 · design-camera §2 문 진입 · design-overview §2-0 허브):
// 부채꼴 중심선 위 반지름 CONFIG.door.r, 앞면이 마당을 봄. DROP 끝에 문이 열리고 카메라가 문간을 지나 문빛(= 덮개 색)에 잠긴다.
// 허브 draw call 예산(≤ 120): 8개 문틀은 재질별로 월드 좌표에 굳혀 합치고, 문짝은 InstancedMesh,
// 문간 빛·후광은 정점색 메시 하나씩. 문 열림이 바뀐 문만 인스턴스 행렬을 고침 (평소 CPU 0).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';
import { SECTOR_COUNT, headingOfIndex, polar } from '../layout.js';
import { loadGLB } from '../loader.js';

const D = CONFIG.door;
const HOR = CONFIG.sky.colors.map((c) => new THREE.Color(c[2]));
const WHITE = new THREE.Color(D.light.white);

/** 문빛 색 (연속 인덱스 f — 옆 달로 갈 때 색이 튀지 않게): 그 달 지평선색을 흰빛 쪽으로 */
export function doorLightColor(f, out = new THREE.Color()) {
  const n = HOR.length;
  const i0 = ((Math.floor(f) % n) + n) % n;
  const x = f - Math.floor(f);
  return out.copy(HOR[i0]).lerp(HOR[(i0 + 1) % n], x * x * (3 - 2 * x)).lerp(WHITE, D.light.mix);
}

const HALO_VERT = /* glsl */ `
  attribute vec3 color;
  varying vec3 vColor;
  varying vec2 vUv;
  void main() {
    vColor = color;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const HALO_FRAG = /* glsl */ `
  uniform float alpha;
  varying vec3 vColor;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float a = pow(clamp(1.0 - length(p), 0.0, 1.0), 1.6) * alpha;
    gl_FragColor = vec4(vColor * a, a);
  }`;

function doorMatrix(i, out = new THREE.Matrix4()) {
  const h = headingOfIndex(i);
  return out.compose(
    polar(h, D.r, 0),
    new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -h),   // +Z(문 앞) → 마당 중심
    new THREE.Vector3().setScalar(D.scale),
  );
}

function partOf(o) {
  for (let p = o; p; p = p.parent) {
    if (p.name === 'door_leaf') return 'leaf';
    if (p.name === 'door_glow') return 'glow';
  }
  return 'frame';
}

function bake(geo, m4) {
  return (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m4);
}

export function createDoors(scene) {
  const group = new THREE.Group();
  group.name = 'hub_doors';
  scene.add(group);

  let leaves = [];          // InstancedMesh (문짝 재질마다)
  let hinge = null;         // 문틀 기준 경첩 행렬 (glb 좌표)
  const last = new Float32Array(SECTOR_COUNT).fill(-1);
  const mats = [];
  const _m = new THREE.Matrix4();
  const _r = new THREE.Matrix4();

  loadGLB(D.path).then((model) => {
    model.updateMatrixWorld(true);
    const frameByMat = new Map();   // material → [geo]
    const glowGeos = [];
    const leafParts = [];           // { geo(경첩 기준), material }
    const leafNode = model.getObjectByName('door_leaf');
    hinge = leafNode.matrixWorld.clone();
    const hingeInv = hinge.clone().invert();
    const doorM = Array.from({ length: SECTOR_COUNT }, (_, i) => doorMatrix(i));
    const col = new THREE.Color();

    model.traverse((o) => {
      if (!o.isMesh) return;
      const part = partOf(o);
      if (part === 'frame') {
        if (!frameByMat.has(o.material)) frameByMat.set(o.material, []);
        for (const m of doorM) frameByMat.get(o.material).push(bake(o.geometry, _m.multiplyMatrices(m, o.matrixWorld)));
      } else if (part === 'leaf') {
        leafParts.push({ geo: bake(o.geometry, _m.multiplyMatrices(hingeInv, o.matrixWorld)), material: o.material });
      } else {
        // 문간 빛: 문마다 그 달 문빛 색을 정점색으로 + 같은 자리에 후광 판
        doorM.forEach((m, i) => {
          const g = bake(o.geometry, _m.multiplyMatrices(m, o.matrixWorld));
          g.deleteAttribute('normal');
          doorLightColor(i, col).multiplyScalar(D.light.strength);
          const c = new Float32Array(g.attributes.position.count * 3);
          for (let k = 0; k < c.length; k += 3) { c[k] = col.r; c[k + 1] = col.g; c[k + 2] = col.b; }
          g.setAttribute('color', new THREE.BufferAttribute(c, 3));
          glowGeos.push(g);
        });
      }
    });

    for (const [material, geos] of frameByMat) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.raycast = () => {};
      group.add(mesh);
    }

    // 문간 빛 (톤 매핑·안개 없이 — 멀리서도 빛으로 읽힘)
    const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false });
    mats.push(glowMat);
    const glow = new THREE.Mesh(mergeGeometries(glowGeos, false), glowMat);
    glowGeos.forEach((g) => g.dispose());
    glow.matrixAutoUpdate = false;
    glow.raycast = () => {};
    group.add(glow);

    // 후광: 문간 앞에 선 판 하나씩 (가산 혼합)
    const gb = new THREE.Box3().setFromObject(model.getObjectByName('door_glow'));
    const gw = gb.max.x - gb.min.x, gh = gb.max.y - gb.min.y;
    const haloGeos = doorM.map((m, i) => {
      const g = new THREE.PlaneGeometry(gw * D.halo.w, gh * D.halo.h);
      g.translate(0, gb.min.y + gh * D.halo.y, gb.max.z + 0.35);   // 문간 앞(+Z = 마당 쪽)
      g.applyMatrix4(m);
      g.deleteAttribute('normal');
      doorLightColor(i, col);
      const c = new Float32Array(g.attributes.position.count * 3);
      for (let k = 0; k < c.length; k += 3) { c[k] = col.r; c[k + 1] = col.g; c[k + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    });
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, uniforms: { alpha: { value: D.halo.alpha } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    mats.push(haloMat);
    const halo = new THREE.Mesh(mergeGeometries(haloGeos, false), haloMat);
    haloGeos.forEach((g) => g.dispose());
    halo.matrixAutoUpdate = false;
    halo.renderOrder = 2;
    halo.raycast = () => {};
    group.add(halo);

    // 문짝: 재질마다 InstancedMesh 하나 (8개)
    leaves = leafParts.map(({ geo, material }) => {
      const im = new THREE.InstancedMesh(geo, material, SECTOR_COUNT);
      im.castShadow = false;      // 허브 draw call 예산: 그림자는 문틀만
      im.receiveShadow = true;
      im.raycast = () => {};
      im.userData.doorM = doorM;
      group.add(im);
      return im;
    });
    last.fill(-1);
    update(new Float32Array(SECTOR_COUNT));
  });

  /** open[i] = 0(평소 틈) .. 1(다 열림). 바뀐 문만 행렬 갱신 */
  function update(open) {
    if (!leaves.length) return;
    let dirty = false;
    for (let i = 0; i < SECTOR_COUNT; i++) {
      const v = open[i];
      if (v === last[i]) continue;
      last[i] = v;
      dirty = true;
      const a = D.ajar + (D.open - D.ajar) * v;
      _m.multiplyMatrices(leaves[0].userData.doorM[i], hinge).multiply(_r.makeRotationY(a));
      for (const im of leaves) im.setMatrixAt(i, _m);
    }
    if (dirty) for (const im of leaves) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
  }

  return { group, update };
}
