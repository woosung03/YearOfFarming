// 중앙 헛간(=프로젝트) — models/barn.glb (tools/Blender/generators/barn.py) + 월별 상태 (design-barn §2).
// setBlend(연속 밭 인덱스)가 매 프레임 불리며 두 달 사이 상태를 보간한다. 수치 = CONFIG.barnModel.
// 앞 박공(문) = 12시(3월, -Z), 뒤 박공에도 문 — SELECT 카메라는 늘 고른 밭의 반대편에서 헛간을 본다.
// 밭 입구 팻말(signs.js)도 여기서 만든다 (main.js를 건드리지 않기 위해 — PLAN 경계).
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { SECTOR_COUNT } from './layout.js';
import { loadGLB } from './loader.js';
import { createSigns } from './signs.js';
import { createNoise } from './algo/noise.js';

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

/**
 * 굴뚝 연기 = Curl Noise (#07, design-barn §2 배치 2): 입자가 위로 뜨면서 발산 없는 curl3 장을 따라 소용돌이친다.
 * 장은 시간에 따라 아래로 흘러(scroll) 같은 자리라도 모양이 계속 바뀐다. amount 0이면 새로 안 나옴.
 * 입자 수 = barnModel.smokeCount (6월에만 켜짐) — 위치 적분만 CPU, 크기·투명도·색은 셰이더(나이 attribute).
 */
function createSmoke(parent) {
  const N = M.smokeCount;
  const C = M.smokeCurl;
  const noise = createNoise(C.seed);
  const pos = new Float32Array(N * 3);
  const life = new Float32Array(N).fill(-1);      // 0..1 나이 비율, -1 = 쉬는 중
  const seed = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uSize: { value: new THREE.Vector2(...M.smokeSize) },
    uScale: { value: 1 },
    uOpacity: { value: M.smokeOpacity },
    uColor0: { value: new THREE.Color(M.smokeColor[0]) },
    uColor1: { value: new THREE.Color(M.smokeColor[1]) },
  }]);
  const pixelScale = () => (window.innerHeight * Math.min(window.devicePixelRatio, 2))
    / (2 * Math.tan(THREE.MathUtils.degToRad(CONFIG.camera.fov) / 2));
  uniforms.uScale.value = pixelScale();
  window.addEventListener('resize', () => { uniforms.uScale.value = pixelScale(); });

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: true,
    vertexShader: /* glsl */`
      attribute float aLife;
      attribute float aSeed;
      uniform vec2 uSize;
      uniform float uScale;
      varying float vLife;
      varying float vSeed;
      #include <fog_pars_vertex>
      void main() {
        vLife = aLife;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float size = mix(uSize.x, uSize.y, sqrt(max(aLife, 0.0))) * (0.8 + 0.4 * aSeed);
        gl_PointSize = aLife < 0.0 ? 0.0 : min(size * uScale / max(-mvPosition.z, 0.1), 256.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform float uOpacity;
      uniform vec3 uColor0;
      uniform vec3 uColor1;
      varying float vLife;
      varying float vSeed;
      #include <fog_pars_fragment>
      void main() {
        if (vLife < 0.0) discard;
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p) * 2.0;
        float m = (1.0 - smoothstep(0.2, 1.0, d)) * (0.85 + 0.15 * sin(vSeed * 40.0 + p.x * 9.0));
        float a = m * smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife)) * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(uColor0, uColor1, vLife), a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'barn_smoke_particles';
  points.frustumCulled = false;
  points.raycast = () => {};                     // 연기는 클릭 대상 아님
  parent.add(points);

  const v = [0, 0, 0];
  let spawnAcc = 0;
  let alive = 0;
  let t = 0;
  return {
    update(dt, amount) {
      points.visible = amount > 0.001 || alive > 0;
      if (!points.visible) return;
      t += dt;
      spawnAcc = Math.min(spawnAcc + dt * amount * (N / M.smokeLife), 1);
      alive = 0;
      const f = C.freq;
      for (let i = 0; i < N; i++) {
        if (life[i] < 0) {
          if (spawnAcc < 1) continue;
          spawnAcc -= 1;
          life[i] = 0;
          seed[i] = Math.random();
          const a = Math.random() * Math.PI * 2, r = Math.random() * M.smokeSpread;
          pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
        }
        life[i] += dt / M.smokeLife;
        if (life[i] >= 1) { life[i] = -1; continue; }
        alive++;
        const k = i * 3;
        // curl3 장을 시간에 따라 아래로 흘려(scroll) 샘플 → 오르는 연기에 소용돌이. 높이 올라갈수록 세게
        noise.curl3(pos[k] * f, (pos[k + 1] - t * C.scroll) * f, pos[k + 2] * f + seed[i] * C.split, 1e-3, v);
        const amp = C.amp * (0.35 + 0.65 * Math.min(life[i] * 2, 1));
        pos[k] += v[0] * amp * dt + M.smokeWind[0] * life[i] * dt;
        pos[k + 1] += (M.smokeRise * (1 - 0.5 * life[i]) + v[1] * amp * 0.5) * dt;
        pos[k + 2] += v[2] * amp * dt + M.smokeWind[1] * life[i] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      geo.attributes.aSeed.needsUpdate = true;
    },
  };
}
