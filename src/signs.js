// 밭 입구 팻말 8개 (design-ui 수확 도장): 각 부채꼴 안쪽 호 바로 바깥, 마당을 향해 선다.
// 판 앞면 = 캔버스 (N월 · 키워드), 도장은 따로 붙인 면이 찍히듯 나타난다.
// 도장 알림 = ui.js가 document에 보내는 'yof:stamp' (detail {month}). barn.js가 만들고 update를 부른다.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { indexOfMonth, headingOfIndex, polar } from './layout.js';
import { monthInfo } from './months.js';
import { loadGLB } from './loader.js';

const S = CONFIG.signs;
const INK = '#3A2E24';      // palette SIGN_INK
const WOOD = '#B09470';     // palette SIGN_WOOD
const STAMP = '#B8402F';    // palette STAMP_RED (= style.css --stamp)
const FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';

export function createSigns(scene) {
  const group = new THREE.Group();
  group.name = 'signs';
  scene.add(group);

  const stampTex = makeStampTexture();
  const items = new Map();       // month → { draw, stamp, t }
  const pending = new Set();     // 모델 로드 전에 온 도장

  for (const month of CONFIG.layout.months) {
    loadGLB(S.path).then((sign) => {
      const i = indexOfMonth(month);
      const h = headingOfIndex(i) + THREE.MathUtils.degToRad(S.offsetDeg);
      polar(h, S.r, 0, sign.position);
      sign.rotation.y = -h;                 // +Z(판 앞) → 마당 중심
      sign.name = `sign_${month}`;
      // C안 허브 draw call 예산(≤ 120): 작은 팻말은 그림자를 던지지 않음 (받기만)
      sign.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      group.add(sign);

      const anchor = sign.getObjectByName('barn_sign_face') ?? sign;
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 256;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(S.faceW, S.faceH),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
      );
      face.position.z = 0.004;
      anchor.add(face);

      const stamp = new THREE.Mesh(
        new THREE.PlaneGeometry(S.faceH * 0.78, S.faceH * 0.78),
        new THREE.MeshStandardMaterial({ map: stampTex, transparent: true, depthWrite: false, roughness: 0.9 }),
      );
      stamp.position.set(S.faceW * 0.3, 0, 0.008);
      stamp.rotation.z = 0.2;
      stamp.visible = false;
      anchor.add(stamp);

      const draw = () => drawFace(canvas, month, tex);
      draw();
      document.fonts?.ready.then(draw);
      items.set(month, { stamp, t: -1 });
      if (pending.has(month)) mark(month);
    });
  }

  function mark(month) {
    const it = items.get(month);
    if (!it) { pending.add(month); return; }
    if (it.t >= 0) return;
    it.t = 0;
    it.stamp.visible = true;
  }
  document.addEventListener('yof:stamp', (ev) => mark(ev.detail?.month));
  // 처음으로(R): 팻말 도장 지움
  document.addEventListener('yof:reset', () => {
    pending.clear();
    for (const it of items.values()) { it.t = -1; it.stamp.visible = false; }
  });

  function update(dt) {
    for (const it of items.values()) {
      if (it.t < 0 || it.t >= 1) continue;
      it.t = Math.min(it.t + dt / S.stampDur, 1);
      const e = 1 - (1 - it.t) ** 3;
      it.stamp.scale.setScalar(1 + 1.4 * (1 - e));
      it.stamp.material.opacity = Math.min(it.t * 2.5, 1);
    }
  }

  return { group, update };
}

function drawFace(canvas, month, tex) {
  const g = canvas.getContext('2d');
  const { width: w, height: hgt } = canvas;
  g.fillStyle = WOOD;
  g.fillRect(0, 0, w, hgt);
  g.strokeStyle = 'rgba(58,46,36,0.18)';            // 나뭇결
  g.lineWidth = 2;
  for (let y = 18; y < hgt; y += 26) {
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y + 2); g.stroke();
  }
  g.strokeStyle = INK;
  g.lineWidth = 6;
  g.strokeRect(10, 10, w - 20, hgt - 20);
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  g.font = `700 104px ${FONT}`;
  g.fillText(`${month}월`, 40, hgt * 0.4);
  g.font = `500 52px ${FONT}`;
  g.fillText(monthInfo(month).keyword, 44, hgt * 0.76);
  tex.needsUpdate = true;
}

function makeStampTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = STAMP;
    g.fillStyle = STAMP;
    g.lineWidth = 14;
    g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.arc(128, 128, 90, 0, Math.PI * 2); g.stroke();
    g.font = `800 78px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('수확', 128, 132);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  return tex;
}
