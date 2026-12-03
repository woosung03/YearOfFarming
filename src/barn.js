// 중앙 헛간(=프로젝트) — models/barn.glb (tools/Blender/generators/barn.py) + 월별 상태 (design-barn §2).
// setBlend(연속 밭 인덱스)가 매 프레임 불리며 두 달 사이 상태를 보간한다. 수치 = CONFIG.barnModel.
// 앞 박공(문) = 12시(3월, -Z), 뒤 박공에도 문 — SELECT 카메라는 늘 고른 밭의 반대편에서 헛간을 본다.
// 밭 입구 팻말(signs.js)도 여기서 만든다 (main.js를 건드리지 않기 위해 — PLAN 경계).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT } from './layout.js';
import { loadGLB } from './loader.js';
import { createSigns } from './signs.js';

const M = CONFIG.barnModel;
// 바깥으로 열리는 회전 부호 (생성기: L = 경첩 -X, B = 뒤쪽 끝)
const DOOR_SIGN = { barn_door_L: 1, barn_door_R: -1, barn_door_BL: -1, barn_door_BR: 1 };
const FADE_PARTS = new Set(['barn_leaves']);   // 나머지 부품은 땅(피벗)에서 자라듯 scale.y

const lerp = THREE.MathUtils.lerp;

export function createBarn(scene) {
  const group = new THREE.Group();
  group.name = 'barn';
  scene.add(group);

  const signs = createSigns(scene);
  let rig = null;
  let lastF = 0;
  let lastT = performance.now();

  loadGLB(M.path).then((root) => {
    rig = buildRig(root);
    group.add(root);
    apply(lastF, 0);
  });

  /** f = 밭 인덱스(소수, 순환) — 회전 중 다음 달 상태로 보간 */
  function setBlend(f) {
    const now = performance.now();
    const dt = Math.min((now - lastT) / 1000, 0.1);
    lastT = now;
    lastF = f;
    if (rig) apply(f, dt);
    signs.update(dt);
  }

  function apply(f, dt) {
    const n = SECTOR_COUNT;
    const i0 = ((Math.floor(f) % n) + n) % n;
    const i1 = (i0 + 1) % n;
    const k = f - Math.floor(f);
    const at = (arr) => lerp(arr[i0], arr[i1], k);

    const door = THREE.MathUtils.degToRad(at(M.doorDeg));
    for (const d of rig.doors) d.obj.rotation.y = d.sign * door;

    rig.windows.forEach((w, j) => {
      w.emissiveIntensity = lerp(M.windowGlow[i0][j], M.windowGlow[i1][j], k);
    });
    for (const g of rig.glow) g.emissiveIntensity = at(M.glow);

    for (const p of rig.parts) {
      const v = at(M.parts[p.name]);
      p.obj.visible = v > 0.001;
      if (p.mats) for (const m of p.mats) m.opacity = v;
      else p.obj.scale.y = Math.max(v, 0.001);
    }

    const fade = at(M.fade);
    for (const r of rig.reds) r.color.copy(rig.redBase).lerp(rig.redFaded, fade);

    const ng = at(M.newGlow);
    for (const g of rig.newGlow) g.emissiveIntensity = ng;
    if (rig.light) rig.light.intensity = (ng / Math.max(...M.newGlow)) * M.newLight.intensity;

    rig.smoke?.update(dt, at(M.smoke));
  }

  return { group, setBlend };
}

/** glb 안 부품을 이름으로 찾아 상태 조작용으로 묶는다 */
function buildRig(root) {
  const glowColor = new THREE.Color(M.glowColor);
  const reds = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.pick = 'barn';
    for (const m of [o.material].flat()) if (m.name === 'barn_red') reds.add(m);
  });
  const redBase = [...reds][0]?.color.clone() ?? new THREE.Color('#A8322A');

  const emissiveOf = (name) => {
    const obj = root.getObjectByName(name);
    if (!obj) return [];
    const out = [];
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();   // 창마다 따로 밝기
      o.material.emissive.copy(glowColor);
      o.material.emissiveIntensity = 0;
      out.push(o.material);
    });
    return out;
  };

  const doors = Object.entries(DOOR_SIGN)
    .map(([name, sign]) => ({ obj: root.getObjectByName(name), sign }))
    .filter((d) => d.obj);

  const windows = [];
  for (let n = 0; n < 8; n++) windows.push(emissiveOf(`barn_window_${n}`)[0] ?? { emissiveIntensity: 0 });

  const parts = Object.keys(M.parts).map((name) => {
    const obj = root.getObjectByName(name);
    if (!obj) return null;
    let mats = null;
    if (FADE_PARTS.has(name)) {
      mats = [];
      obj.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        o.material.transparent = true;
        mats.push(o.material);
      });
    }
    return { name, obj, mats };
  }).filter(Boolean);

  // 새 헛간 창 (재질 이름 barn_new_glow)
  const newGlow = [];
  root.getObjectByName('barn_new')?.traverse((o) => {
    if (!o.isMesh) return;
    o.material = [o.material].flat().map((m) => {
      if (m.name !== 'barn_new_glow') return m;
      const c = m.clone();
      c.emissive.copy(glowColor);
      c.emissiveIntensity = 0;
      newGlow.push(c);
      return c;
    });
    if (o.material.length === 1) o.material = o.material[0];
  });

  // 12월 첫 햇빛: 늘 씬에 두고 세기만 바꾼다 (켜고 끄면 셰이더 재컴파일)
  let light = null;
  const lightAt = root.getObjectByName('barn_newlight');
  if (lightAt) {
    light = new THREE.PointLight(M.newLight.color, 0, M.newLight.distance, 2);
    lightAt.add(light);
  }

  const smokeAt = root.getObjectByName('barn_smoke');
  const smoke = smokeAt ? createSmoke(smokeAt) : null;

  return {
    doors, windows,
    glow: emissiveOf('barn_glow'),
    parts,
    reds: [...reds], redBase, redFaded: new THREE.Color(M.fadeColor),
    newGlow, light, smoke,
  };
}

/** 굴뚝 연기: 둥근 점 스프라이트가 올라가며 퍼지고 사라진다. amount 0이면 새로 안 나옴 */
function createSmoke(parent) {
  const N = M.smokeCount;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 4);
  const age = new Float32Array(N).fill(-1);       // -1 = 쉬는 중
  const drift = new Float32Array(N * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));

  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);

  const mat = new THREE.PointsMaterial({
    size: M.smokeSize, map: new THREE.CanvasTexture(c), vertexColors: true,
    transparent: true, depthWrite: false, color: '#E4DFD6',
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'barn_smoke_particles';
  points.frustumCulled = false;
  points.raycast = () => {};                     // 연기는 클릭 대상 아님
  parent.add(points);

  let spawnAcc = 0;
  return {
    update(dt, amount) {
      points.visible = amount > 0.001 || age.some((a) => a >= 0);
      if (!points.visible) return;
      spawnAcc += dt * amount * (N / M.smokeLife);
      for (let i = 0; i < N; i++) {
        if (age[i] < 0) {
          if (spawnAcc < 1) continue;
          spawnAcc -= 1;
          age[i] = 0;
          pos.set([0, 0, 0], i * 3);
          drift[i * 2] = (Math.random() - 0.5) * M.smokeSpread;
          drift[i * 2 + 1] = (Math.random() - 0.5) * M.smokeSpread;
        }
        age[i] += dt;
        const life = age[i] / M.smokeLife;
        if (life >= 1) { age[i] = -1; col[i * 4 + 3] = 0; continue; }
        pos[i * 3] += drift[i * 2] * dt;
        pos[i * 3 + 1] += M.smokeRise * dt;
        pos[i * 3 + 2] += drift[i * 2 + 1] * dt;
        const a = Math.min(life * 6, 1) * (1 - life) * 0.55;
        col.set([1, 1, 1, a], i * 4);
      }
      spawnAcc = Math.min(spawnAcc, 1);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}
