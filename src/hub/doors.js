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
const HU = CONFIG.hubUi;
const DS = HU.doorSeal;
const WHITE = new THREE.Color(D.light.white);
const SEAL_FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';

/**
 * 배치 7 d4: 그 달 무대가 처음 보여 줄 지평선색 (stages/_stage.js skyColors와 같은 식 — 무대 하늘 3색 중 지평선을 파스텔 쪽으로).
 * 무대 config에 하늘이 따로 있으면(11월 sky, 12월 sky.storm) 그것, 없으면 허브 하늘 팔레트. 파스텔 양 = 달 mood.pastel.amount → sky.pastel(12월) → 공용.
 */
const STAGE_HOR = CONFIG.layout.months.map((m, i) => {
  const S = CONFIG.stages?.[m] || {};
  const PA = CONFIG.stage.mood.pastel;
  const hor = S.sky?.horizon ?? (Array.isArray(S.sky?.storm) ? S.sky.storm[2] : CONFIG.sky.colors[i][2]);
  const amount = S.mood?.pastel?.amount ?? (typeof S.sky?.pastel === 'number' ? S.sky.pastel : PA.amount);
  return new THREE.Color(hor).lerp(new THREE.Color(PA.horizon), amount);
});

function stepLerp(table, f, out) {
  const n = table.length;
  const i0 = ((Math.floor(f) % n) + n) % n;
  const x = f - Math.floor(f);
  return out.copy(table[i0]).lerp(table[(i0 + 1) % n], x * x * (3 - 2 * x));
}

/** 전환 덮개 색 (연속 인덱스 f): 그 달 무대 지평선색 — 옆 달로 갈 때 색이 튀지 않게 보간 */
export function stageHorizonColor(f, out = new THREE.Color()) {
  return stepLerp(STAGE_HOR, f, out);
}

/** 문빛 색 (연속 인덱스 f): 그 달 무대 지평선색을 흰빛 쪽으로 (문 너머 = 그 달 무대) */
export function doorLightColor(f, out = new THREE.Color()) {
  return stepLerp(STAGE_HOR, f, out).lerp(WHITE, D.light.mix);
}

const HALO_VERT = /* glsl */ `
  attribute vec3 color;
  attribute float aDoor;
  uniform float uLit[${SECTOR_COUNT}];
  varying vec3 vColor;
  varying vec2 vUv;
  void main() {
    vColor = color * uLit[int(aDoor + 0.5)];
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
    gl_FragColor = vec4(vColor * a, a);   // 가산 혼합: 밝기 = vColor(문별 uLit 배율 포함)
  }`;

// 배치 8 MAY: 도장 찍힌 달 문의 박공 앞면 인장 — 문 8개 = 메시 1개(draw +1), 달마다 알파·배율 uniform 배열.
// 처음부터 장면에 붙어 있고(알파 0 → discard) 예열 때 같이 컴파일됨 — 나중에 visible을 켜지 않음 (배치 8 §2 예열 규칙)
const SEAL_VERT = /* glsl */ `
  attribute float aDoor;
  attribute vec3 aCenter;
  uniform float uSealA[${SECTOR_COUNT}];
  uniform float uSealS[${SECTOR_COUNT}];
  varying vec2 vUv;
  varying float vA;
  void main() {
    int i = int(aDoor + 0.5);
    vA = uSealA[i];
    vec3 p = aCenter + (position - aCenter) * uSealS[i];
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const SEAL_FRAG = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vUv;
  varying float vA;
  void main() {
    vec4 t = texture2D(map, vUv);
    float a = t.a * vA;
    if (a < 0.004) discard;
    gl_FragColor = vec4(t.rgb, a);
    #include <colorspace_fragment>
  }`;

/** 인장 아틀라스 (4 × 2칸, layout.months 순서): 굵은 원 + "N월", 달마다 기울기 = hubUi.seal.rot, 인주 빠진 점 몇 개 */
function drawSealAtlas(canvas) {
  const c = DS.cell;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  CONFIG.layout.months.forEach((m, i) => {
    const cx = (i % 4 + 0.5) * c, cy = (Math.floor(i / 4) + 0.5) * c;
    g.save();
    g.translate(cx, cy);
    g.rotate(THREE.MathUtils.degToRad(HU.seal.rot[i] ?? 0));
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = g.fillStyle = DS.ink;
    g.lineWidth = c * 0.075;
    g.beginPath();
    g.arc(0, 0, c * 0.4, 0, Math.PI * 2);
    g.stroke();
    g.font = `800 ${Math.round(c * (m >= 10 ? 0.27 : 0.33))}px ${SEAL_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`${m}월`, 0, c * 0.02);
    // 인주가 덜 묻은 자리 (결정적 — 스크린샷 고정)
    g.globalCompositeOperation = 'destination-out';
    let a = (m * 2654435761) >>> 0;
    const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let k = 0; k < 36; k++) {
      g.globalAlpha = 0.35 + rnd() * 0.5;
      g.beginPath();
      g.arc((rnd() - 0.5) * c * 0.9, (rnd() - 0.5) * c * 0.9, 0.6 + rnd() * c * 0.018, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  });
}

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

/** 정점마다 문 번호 (문별 밝기 uLit[aDoor]) */
function tagDoor(geo, i) {
  geo.setAttribute('aDoor', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(i), 1));
  return geo;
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

  // 배치 7: 문별 밝기 배율 (엔딩 순차 점등 × 호버) → 문간 빛·후광 셰이더 uLit
  const lit = { value: new Float32Array(SECTOR_COUNT).fill(1) };
  const endLit = new Float32Array(SECTOR_COUNT).fill(1);
  let hover = -1;
  // 배치 8: 문을 새로 가리키면 그 문빛·후광이 pulse.dur초 동안 반 사인으로 한 번 솟음 (소리 대신). 시계 = performance.now (?shot&freeze면 가상 시계)
  const PU = HU.hover.pulse;
  let pulseAt = -1;   // ms, -1 = 펄스 없음
  function paintLit(bump = 0) {
    for (let i = 0; i < SECTOR_COUNT; i++) lit.value[i] = endLit[i] * (i === hover ? HU.hover.halo + bump : 1);
  }
  function tickPulse() {
    if (pulseAt < 0) return;
    const k = (performance.now() - pulseAt) / 1000 / PU.dur;
    if (k >= 1 || k < 0) { pulseAt = -1; paintLit(); return; }
    paintLit(PU.peak * Math.sin(Math.PI * k));
  }

  // 배치 8 MAY: 문 인장 상태 — 0 없음 · 1 찍힘 대기(무대 안에서 찍힘 → 허브가 다시 그려질 때 찍히는 연출) · 2 찍히는 중 · 3 찍힘
  const sealA = { value: new Float32Array(SECTOR_COUNT) };
  const sealS = { value: new Float32Array(SECTOR_COUNT).fill(1) };
  const sealState = new Uint8Array(SECTOR_COUNT);
  const sealAt = new Float64Array(SECTOR_COUNT);
  document.addEventListener('yof:stamp', (ev) => {
    const i = CONFIG.layout.months.indexOf(ev.detail?.month);
    if (i >= 0 && sealState[i] === 0) sealState[i] = 1;
  });
  document.addEventListener('yof:reset', () => {
    sealState.fill(0);
    sealA.value.fill(0);
    sealS.value.fill(1);
  });
  function tickSeal() {
    const now = performance.now();
    const P = DS.press;
    for (let i = 0; i < SECTOR_COUNT; i++) {
      const st = sealState[i];
      if (st === 1) { sealState[i] = 2; sealAt[i] = now; }
      if (sealState[i] !== 2) continue;
      const k = Math.min(1, Math.max(0, (now - sealAt[i]) / 1000 / P.dur));
      const e = 1 - (1 - k) ** 3;                         // 빠르게 눌렸다가 자리 잡음
      sealA.value[i] = Math.min(1, k * 2.5);
      sealS.value[i] = P.from + (1 - P.from) * e;
      if (k >= 1) { sealState[i] = 3; sealA.value[i] = 1; sealS.value[i] = 1; }
    }
  }

  // 배치 7 d5: 문 고르기용 보이지 않는 상자 (씬에 넣지 않음 → draw 0). glb 로드 전에도 클릭됨
  const pickers = [];
  {
    const P = HU.doorPick;
    const box = new THREE.BoxGeometry(P.w, P.h, P.d);
    for (let i = 0; i < SECTOR_COUNT; i++) {
      const h = headingOfIndex(i);
      const mesh = new THREE.Mesh(box);
      polar(h, D.r, P.h / 2, mesh.position);
      mesh.rotation.y = -h;
      mesh.userData.pick = 'door';
      mesh.userData.index = i;
      mesh.updateMatrixWorld(true);
      pickers.push(mesh);
    }
  }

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
          glowGeos.push(tagDoor(g, i));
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
    glowMat.onBeforeCompile = (sh) => {
      sh.uniforms.uLit = lit;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aDoor;
          uniform float uLit[${SECTOR_COUNT}];
          varying float vDoorLit;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vDoorLit = uLit[int(aDoor + 0.5)];`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vDoorLit;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb *= vDoorLit;`);
    };
    glowMat.customProgramCacheKey = () => 'yof-door-glow';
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
      return tagDoor(g, i);
    });
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, uniforms: { alpha: { value: D.halo.alpha }, uLit: lit },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    mats.push(haloMat);
    const halo = new THREE.Mesh(mergeGeometries(haloGeos, false), haloMat);
    haloGeos.forEach((g) => g.dispose());
    halo.matrixAutoUpdate = false;
    halo.renderOrder = 2;
    halo.raycast = () => {};
    group.add(halo);

    // 배치 8 MAY: 박공 앞면 인장 8장 = 메시 1개 (아틀라스 4 × 2, 문 번호 aDoor, 눌림 배율 중심 aCenter)
    {
      const canvas = document.createElement('canvas');
      canvas.width = DS.cell * 4;
      canvas.height = DS.cell * 2;
      drawSealAtlas(canvas);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      document.fonts?.ready.then(() => { drawSealAtlas(canvas); tex.needsUpdate = true; });
      const ctr = new THREE.Vector3();
      const sealGeos = doorM.map((m, i) => {
        const g = new THREE.PlaneGeometry(DS.size, DS.size);
        const uv = g.attributes.uv;
        const col = i % 4, row = Math.floor(i / 4);
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / 4, 1 - (row + 1 - uv.getY(k)) / 2);
        g.translate(0, DS.y, DS.z);
        g.applyMatrix4(m);
        g.deleteAttribute('normal');
        ctr.set(0, DS.y, DS.z).applyMatrix4(m);
        const c = new Float32Array(g.attributes.position.count * 3);
        for (let k = 0; k < c.length; k += 3) { c[k] = ctr.x; c[k + 1] = ctr.y; c[k + 2] = ctr.z; }
        g.setAttribute('aCenter', new THREE.BufferAttribute(c, 3));
        return tagDoor(g, i);
      });
      const sealMat = new THREE.ShaderMaterial({
        vertexShader: SEAL_VERT, fragmentShader: SEAL_FRAG,
        uniforms: { map: { value: tex }, uSealA: sealA, uSealS: sealS },
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      mats.push(sealMat);
      const seal = new THREE.Mesh(mergeGeometries(sealGeos, false), sealMat);
      sealGeos.forEach((g) => g.dispose());
      seal.name = 'hub_door_seals';
      seal.matrixAutoUpdate = false;
      seal.renderOrder = 1;
      seal.raycast = () => {};
      group.add(seal);
    }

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

  /** open[i] = 0(평소 틈) .. 1(다 열림). 바뀐 문만 행렬 갱신 + 호버 펄스 진행 (허브 매 프레임) */
  function update(open) {
    tickPulse();
    tickSeal();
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

  return {
    group,
    update,
    /** 문 고르기 상자 8개 (raycaster.intersectObjects용, userData {pick:'door', index}) */
    pickers,
    /** 마우스가 올라간 문 (-1 = 없음) — 후광을 밝게, 새로 가리키면 펄스 한 번 */
    setHover(i) {
      if (i === hover) return;
      hover = i;
      pulseAt = i >= 0 && PU ? performance.now() : -1;
      paintLit();
    },
    /** 엔딩 순차 점등: values[i] = 문 i 밝기 배율 (1 = 평소). null = 평소로 */
    setLit(values) {
      for (let i = 0; i < SECTOR_COUNT; i++) endLit[i] = values ? values[i] : 1;
      if (pulseAt < 0) paintLit();   // 펄스 중이면 tickPulse가 칠함
    },
  };
}
