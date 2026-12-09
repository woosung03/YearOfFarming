// 하늘 섬 (사용자 2026-12-09 — 문과 문 밑 공간만 남기고 뒤를 지움, ★ 떠 있는 섬 · 흰 돌 제단 분위기):
// 윗면(마당·부채꼴 밭)은 world.js. 여기 = 돌 테두리 + 부채꼴 경계 위 돌기둥 8개 + 아래로 좁아지는 바위 밑동
// + 섬 둘레에 떠 있는 바위 + 구름 바다. 전부 정지 메시(행렬 굳힘), 매 프레임 CPU = 구름 유니폼 몇 개뿐.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.js';
import { SECTOR_COUNT, SECTOR_RAD, headingOfIndex, polar } from '../layout.js';
import { BACKDROP } from '../world.js';

const I = CONFIG.island;
const L = CONFIG.layout;
const SKY = CONFIG.sky.colors;
const WHITE = new THREE.Color('#FFFFFF');

/** 결정적 난수 (스크린샷이 매번 같도록) */
function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 부드러운 각도 노이즈 (둘레 울퉁불퉁) */
function wobble(a, y, k) {
  return Math.sin(a * 5 + y * 0.21 + k) * 0.5 + Math.sin(a * 11 - y * 0.37 + 2 * k) * 0.3
    + Math.sin(a * 23 + y * 0.9 + 3 * k) * 0.2;
}

function paint(geo, colorAt) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorAt(pos.getX(i), pos.getY(i), pos.getZ(i), c);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const nonIndexed = (g) => (g.index ? g.toNonIndexed() : g);

/** 돌 테두리: 윗면 고리 + 바깥 돌 띠(지면 아래 lipH까지) + 안쪽 턱 */
function rimGeometry() {
  const stone = new THREE.Color(I.stone);
  const dark = new THREE.Color(I.stoneDark);
  const parts = [
    new THREE.RingGeometry(L.outerR, I.rimR, 96, 1).rotateX(-Math.PI / 2).translate(0, I.rimH, 0),
    new THREE.CylinderGeometry(I.rimR, I.rimR, I.rimH + I.lipH, 96, 2, true).translate(0, (I.rimH - I.lipH) / 2, 0),
    new THREE.CylinderGeometry(L.outerR, L.outerR, I.rimH, 96, 1, true).translate(0, I.rimH / 2, 0),
  ].map(nonIndexed);
  // 안쪽 턱(원통 법선 = 바깥)은 재질 DoubleSide로 보임
  parts.forEach((g) => paint(g, (x, y, z, c) => {
    const a = Math.atan2(x, z);
    c.copy(stone).lerp(dark, 0.35 + 0.35 * wobble(a, y * 4, 1.3) + (y < 0 ? 0.25 : 0));
  }));
  const g = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return g;
}

/** 바위 밑동: 테두리 아래에서 끝까지 좁아지는 원뿔, 둘레·높이 울퉁불퉁 + 위 → 아래 색 */
function undersideGeometry() {
  const geo = nonIndexed(new THREE.CylinderGeometry(I.rimR, I.tipR, I.depth, 48, 14, true))
    .translate(0, -I.lipH - I.depth / 2, 0);
  const pos = geo.attributes.position;
  const top = -I.lipH;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(x, z);
    const d = (top - y) / I.depth;          // 0 = 위 .. 1 = 끝
    // 위 가장자리는 테두리와 맞물리게 그대로, 아래로 갈수록 울퉁불퉁 + 배가 살짝 부른 모양
    const bulge = Math.sin(Math.min(1, d * 1.4) * Math.PI) * 0.12;
    const k = 1 + (wobble(a, y, 0.7) * I.jag + bulge) * Math.min(1, d * 6);
    pos.setX(i, (x / r) * r * k);
    pos.setZ(i, (z / r) * r * k);
  }
  geo.computeVertexNormals();
  const cols = I.rock.map((c) => new THREE.Color(c));
  const stone = new THREE.Color(I.stoneDark);
  paint(geo, (x, y, z, c) => {
    const d = THREE.MathUtils.clamp((top - y) / I.depth, 0, 1);
    const n = wobble(Math.atan2(x, z), y * 2, 4.1) * 0.08;
    if (d < 0.06) c.copy(stone).lerp(cols[0], d / 0.06);
    else if (d < 0.5) c.copy(cols[0]).lerp(cols[1], (d - 0.06) / 0.44);
    else c.copy(cols[1]).lerp(cols[2], (d - 0.5) / 0.5);
    c.multiplyScalar(1 + n);
  });
  return geo;
}

/** 떠 있는 바위들 (섬 둘레 아래) */
function rocksGeometry() {
  const R = I.rocks;
  const rnd = rand(R.seed);
  const cols = I.rock.map((c) => new THREE.Color(c));
  const parts = [];
  for (let n = 0; n < R.count; n++) {
    const h = (n + rnd() * 0.6) / R.count * Math.PI * 2;
    const r = THREE.MathUtils.lerp(R.r[0], R.r[1], rnd());
    const y = THREE.MathUtils.lerp(R.y[0], R.y[1], rnd());
    const s = THREE.MathUtils.lerp(R.size[0], R.size[1], rnd());
    const g = nonIndexed(new THREE.IcosahedronGeometry(1, 1));
    const p = g.attributes.position;
    // 위는 납작(돌 윗면), 아래는 뾰족하게
    for (let i = 0; i < p.count; i++) {
      let px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      const j = 0.85 + 0.3 * (Math.sin(px * 7.1 + n) * Math.sin(pz * 5.3 + py * 3.1 + n) * 0.5 + 0.5);
      if (py > 0.35) py = 0.35;
      else if (py < 0) py *= 1.9;
      p.setXYZ(i, px * j, py, pz * j);
    }
    g.scale(s, s, s).rotateY(rnd() * Math.PI).translate(...polar(h, r, y).toArray());
    g.computeVertexNormals();
    paint(g, (x, yy, z, c) => {
      const d = THREE.MathUtils.clamp((y + s * 0.35 - yy) / (s * 2.2), 0, 1);
      c.copy(new THREE.Color(I.stoneDark)).lerp(cols[1], Math.min(1, d * 3)).lerp(cols[2], Math.max(0, d * 2 - 1));
    });
    parts.push(g);
  }
  const g = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return g;
}

/** 돌기둥 하나 (바닥 y = 0): 받침 + 기둥 + 금빛 기둥머리 — 정점색 */
function pillarGeometry() {
  const P = I.pillar;
  const stone = new THREE.Color(I.stone);
  const cap = new THREE.Color(P.cap);
  const parts = [
    [new THREE.BoxGeometry(P.radius * 3, 0.5, P.radius * 3).translate(0, 0.25, 0), stone],
    [new THREE.CylinderGeometry(P.radius, P.radius * 1.12, P.h - 1.0, 12, 1).translate(0, 0.5 + (P.h - 1.0) / 2, 0), stone],
    [new THREE.CylinderGeometry(P.radius * 1.5, P.radius * 1.05, 0.3, 12, 1).translate(0, P.h - 0.35, 0), cap],
    [new THREE.BoxGeometry(P.radius * 3.2, 0.22, P.radius * 3.2).translate(0, P.h - 0.09, 0), cap],
  ].map(([g, c]) => paint(nonIndexed(g), (x, y, z, out) => out.copy(c).multiplyScalar(0.92 + 0.08 * Math.sin(y * 5.0))));
  const g = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return g;
}

/** 테두리 윗면 눈금 (금빛 줄눈) — 한 메시, 정점색 */
function tickGeometry() {
  const T = I.ticks;
  const gold = new THREE.Color(T.color);
  const mid = (L.outerR + I.rimR) / 2;
  const parts = [];
  for (let k = 0; k < T.count; k++) {
    const big = k % T.major === 0 ? 1 : 0;
    const h = (k / T.count) * Math.PI * 2;
    const g = nonIndexed(new THREE.BoxGeometry(T.width[big], T.h, T.len[big]))
      .translate(0, I.rimH + T.h / 2, -mid)
      .rotateY(-h);
    parts.push(paint(g, (x, y, z, out) => out.copy(gold)));
  }
  const g = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return g;
}

const CLOUD_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const CLOUD_FRAG = /* glsl */ `
  uniform float uTime, uScale, uCover;
  uniform vec2 uFade;
  uniform vec3 uLight, uShade, uBack;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return v;
  }
  void main() {
    vec2 p = vWorld.xz * uScale + vec2(uTime, uTime * 0.37);
    float n = fbm(p);
    float m = smoothstep(uCover, uCover + 0.28, n);            // 구름 덩이
    float lit = smoothstep(uCover, uCover + 0.5, fbm(p * 1.7 + 3.1));   // 덩이 안 밝은 면
    vec3 cloud = mix(uShade, uLight, 0.35 + 0.65 * lit);
    vec3 col = mix(mix(uShade, uBack, 0.5), cloud, m);       // 구름 사이 = 아래 깊은 하늘
    float d = distance(vWorld.xz, cameraPosition.xz);
    col = mix(col, uBack, smoothstep(uFade.x, uFade.y, d));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function createIsland(scene) {
  const group = new THREE.Group();
  group.name = 'hub_island';
  scene.add(group);
  const disposables = [];
  const add = (geo, mat, { cast = false, receive = true } = {}) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    group.add(mesh);
    disposables.push(geo, mat);
    return mesh;
  };

  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  add(rimGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  add(undersideGeometry(), rockMat, { receive: false });
  add(rocksGeometry(), rockMat, { receive: false });

  add(tickGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 }));

  // 돌기둥 8개: 부채꼴 경계 위 (문 = 부채꼴 중심선, 기둥 = 그 사이)
  const pillars = new THREE.InstancedMesh(pillarGeometry(), stoneMat, SECTOR_COUNT);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < SECTOR_COUNT; i++) {
    const h = headingOfIndex(i) + SECTOR_RAD / 2;
    m4.makeTranslation(polar(h, I.pillar.r, I.rimH));
    pillars.setMatrixAt(i, m4);
  }
  pillars.castShadow = true;
  pillars.receiveShadow = true;
  pillars.raycast = () => {};
  pillars.computeBoundingSphere();
  group.add(pillars);
  disposables.push(pillars.geometry);

  // 구름 바다
  const C = I.clouds;
  const uniforms = {
    uTime: { value: 0 }, uScale: { value: C.scale }, uCover: { value: C.cover },
    uFade: { value: new THREE.Vector2(C.fade[0], C.fade[1]) },
    uLight: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
    uBack: BACKDROP.color,
  };
  const cloudMat = new THREE.ShaderMaterial({ uniforms, vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG, fog: false });
  const clouds = add(new THREE.CircleGeometry(C.radius, 64).rotateX(-Math.PI / 2), cloudMat, { receive: false });
  clouds.position.y = C.y;
  clouds.updateMatrix();
  clouds.frustumCulled = false;
  clouds.renderOrder = 0;

  const hor = SKY.map((c) => new THREE.Color(c[2]));
  const mid = SKY.map((c) => new THREE.Color(c[1]));
  const _a = new THREE.Color();
  /** blend = 연속 달 인덱스 (camera director) */
  function update(dt, blend) {
    uniforms.uTime.value += dt * C.speed;
    const n = hor.length;
    const fl = Math.floor(blend);
    const i0 = ((fl % n) + n) % n, i1 = (i0 + 1) % n;
    const x = blend - fl, k = x * x * (3 - 2 * x);
    uniforms.uLight.value.copy(hor[i0]).lerp(hor[i1], k).lerp(WHITE, C.light);
    _a.copy(mid[i0]).lerp(mid[i1], k);
    uniforms.uShade.value.copy(_a).multiplyScalar(1 - C.shade);
  }

  return { group, update };
}
