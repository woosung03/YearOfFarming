// 12월 · 여명 — 겨울 새벽, 작은 새 밭. 설계 = .claude/skills/design-works/m12.md
// 작은 밭(glb) + 작물 4종(glb Shape Key 'grow'). 마우스를 위로 올릴수록 해가 떠오르고 하늘이 밝아짐(ctx.sky.override).
// 클릭 = 작물이 한 단계씩 빠르게 자람(타임랩스). 위쪽 입력칸에 내년에 심을 것을 적으면 글자가 씨앗이 되어 앞줄에 심김 → 도장.
import { rng, smooth, clamp01, lerp, damp, clickTracker, glowTexture, meshesOf, disposeTree } from './_lib_e.js';

export const month = 12;

const easeOutBack = (k) => { const c = 1.6; const x = clamp01(k) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

export async function createWork(ctx) {
  const { THREE } = ctx;
  const W = ctx.config.w12;
  const SU = W.sun;
  const WI = W.wish;
  const group = new THREE.Group();
  group.name = 'work_m12';
  const rand = rng(1212);

  // ---------- 작은 새 밭 ----------
  const plot = await ctx.loadGLB('models/m12_plot.glb');
  plot.name = 'm12_plot';
  plot.position.fromArray(W.plot);
  group.add(plot);
  const [px, , pz] = W.plot;

  // ---------- 작물 (뒤 3줄 × 4) ----------
  const lib = await ctx.loadGLB('models/m12_crops.glb');
  const seedProto = lib.getObjectByName('m12_seed').clone(false);
  seedProto.position.set(0, 0, 0);
  const crops = [];   // { obj, meshes, g, from, to, t }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < W.cropX.length; c++) {
      const kind = W.cropKinds[(r * 3 + c) % W.cropKinds.length];
      const obj = lib.getObjectByName(kind).clone(true);
      obj.position.set(px + W.cropX[c] + (rand() - 0.5) * 0.12, W.ridgeTop - 0.01, pz + W.ridgeZ[r] + (rand() - 0.5) * 0.06);
      obj.rotation.set(0, rand() * Math.PI * 2, 0);
      group.add(obj);
      const meshes = meshesOf(obj).filter((m) => m.morphTargetInfluences);
      crops.push({ obj, meshes, g: 0, from: 0, to: 0, t: 1e9, delay: crops.length * W.growStagger });
    }
  }
  const setGrow = (cr, v) => { cr.g = v; for (const m of cr.meshes) m.morphTargetInfluences[0] = v; };
  crops.forEach((cr) => setGrow(cr, 0));
  let stage = 0;

  // ---------- 해: 원반 + 빛무리 + 광선 (밭 바깥쪽 -Z 지평선) ----------
  const sun = new THREE.Group();
  sun.name = 'm12_sun';
  const disc = new THREE.Mesh(
    new THREE.SphereGeometry(SU.radius, 24, 16),
    new THREE.MeshBasicMaterial({ color: SU.color, fog: false, toneMapped: false }),
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: SU.glowColor, transparent: true, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(SU.glow);
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({
    map: raysTexture(THREE), color: SU.glowColor, transparent: true, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending, opacity: 0,
  }));
  rays.scale.setScalar(SU.rays);
  sun.add(halo, rays, disc);
  sun.visible = false;
  group.add(sun);

  const SK = W.sky;
  const cTop = SK.top.map((h) => new THREE.Color(h));
  const cBot = SK.bottom.map((h) => new THREE.Color(h));
  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();
  const three = (arr, p, out) => (p < 0.5 ? out.copy(arr[0]).lerp(arr[1], p * 2) : out.copy(arr[1]).lerp(arr[2], p * 2 - 1));
  const threeN = (arr, p) => (p < 0.5 ? lerp(arr[0], arr[1], p * 2) : lerp(arr[1], arr[2], p * 2 - 1));

  let p = 0;          // 해 진행 0..1
  let pTarget = 0;
  let pApplied = -1;
  function applySun() {
    const elev = THREE.MathUtils.degToRad(lerp(SU.elevMin, SU.elevMax, p));
    sun.position.set(px + SU.x, Math.sin(elev) * SU.dist, pz - Math.cos(elev) * SU.dist);
    halo.material.opacity = 0.45 + 0.55 * p;
    rays.material.opacity = smooth((p - 0.2) / 0.6) * 0.8;
    ctx.sky.override({
      top: `#${three(cTop, p, tmpA).getHexString()}`,
      bottom: `#${three(cBot, p, tmpB).getHexString()}`,
      sunElev: lerp(SU.elevMin, SU.elevMax, p),
      sunIntensity: threeN(SK.sunIntensity, p),
      weight: 1,
    });
    dew.material.opacity = smooth((p - W.dew.from) / (W.dew.to - W.dew.from)) * 0.9;
    pApplied = p;
  }

  // ---------- 눈 ----------
  const SN = W.snow;
  const spos = new Float32Array(SN.count * 3);
  const sph = [];
  for (let i = 0; i < SN.count; i++) {
    spos[i * 3] = px + (rand() * 2 - 1) * SN.halfX;
    spos[i * 3 + 1] = rand() * SN.top;
    spos[i * 3 + 2] = pz + lerp(SN.zMin, SN.zMax, rand());
    sph.push(rand() * Math.PI * 2);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(spos, 3).setUsage(THREE.DynamicDrawUsage));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    color: SN.color, size: SN.size, map: glowTexture(), transparent: true, depthWrite: false, opacity: 0.9,
  }));
  snow.name = 'm12_snow';
  snow.frustumCulled = false;
  group.add(snow);

  // ---------- 이슬 (해가 오르면 밭 위에서 반짝) ----------
  const DW = W.dew;
  const dpos = [];
  for (let i = 0; i < DW.count; i++) {
    dpos.push(px + (rand() * 2 - 1) * 1.5, 0.05 + rand() * (W.ridgeTop + 0.2), pz + (rand() * 2 - 1) * 1.05);
  }
  const dew = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3)),
    new THREE.PointsMaterial({
      color: DW.color, size: DW.size, map: glowTexture(), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  dew.name = 'm12_dew';
  group.add(dew);

  // ---------- 내년 소원 → 씨앗 ----------
  const wishes = [];   // { text(sprite), seed, glow, t, x }
  const box = document.createElement('div');
  box.className = 'w12-wish';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = WI.maxLen;
  input.placeholder = '내년에 심을 것';
  input.setAttribute('aria-label', '내년에 심을 것');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '심기';
  box.append(input, btn);
  document.body.appendChild(box);
  // 입력 중 키(← → Esc Enter R…)가 카메라·전환으로 가지 않게
  const stopKey = (e) => e.stopPropagation();
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submitWish(); }
    else if (e.key === 'Escape') input.blur();
  });
  input.addEventListener('keyup', stopKey);
  btn.addEventListener('click', () => submitWish());

  function submitWish() {
    const text = input.value.trim().slice(0, WI.maxLen);
    if (!text || wishes.length >= WI.max) return;
    input.value = '';
    const i = wishes.length;
    const x = px + WI.slotX[i];
    const z = pz + W.ridgeZ[W.ridgeZ.length - 1];
    const label = textSprite(THREE, text, WI);
    label.position.set(x, WI.floatY, z);
    const seed = seedProto.clone();
    seed.material = seed.material.clone();
    seed.material.emissive = new THREE.Color(WI.seedGlow);
    seed.material.emissiveIntensity = 0;
    seed.position.set(x, W.ridgeTop, z);
    seed.scale.setScalar(1e-3);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: WI.seedGlow, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    glow.scale.setScalar(WI.seedGlowSize);
    glow.position.set(x, W.ridgeTop + 0.06, z);
    group.add(label, seed, glow);
    wishes.push({ label, seed, glow, t: 0, x, z, done: false });
    if (wishes.length >= WI.max) box.classList.remove('w12-show');
    btn.blur();
    input.blur();
  }

  const W_END = WI.floatDur + WI.dropDur + WI.plantDur;
  function setWish(w, now) {
    const t = w.t;
    const kDrop = smooth((t - WI.floatDur) / WI.dropDur);
    const kPlant = smooth((t - WI.floatDur - WI.dropDur) / WI.plantDur);
    // 글자: 나타나 잠깐 떠 있다가 작아지며 씨앗 자리로 내려옴
    const appear = smooth(t / 0.4);
    w.label.material.opacity = appear * (1 - kDrop);
    w.label.position.y = lerp(WI.floatY + Math.sin(now * 1.5) * 0.04, W.ridgeTop + 0.1, kDrop);
    w.label.scale.copy(w.label.userData.base).multiplyScalar(lerp(1, 0.05, kDrop));
    w.label.visible = w.label.material.opacity > 0.002;
    // 씨앗: 글자가 닿을 때 생겨 반쯤 흙에 묻힘
    const s = Math.max(1e-3, smooth((kDrop - 0.7) / 0.3));
    w.seed.scale.setScalar(s * WI.seedScale);
    w.seed.position.y = W.ridgeTop - 0.035 * kPlant;
    w.seed.material.emissiveIntensity = 1.2 * s * (1 - 0.6 * kPlant);
    w.glow.material.opacity = s * (0.9 - 0.55 * kPlant) * (0.85 + 0.15 * Math.sin(now * 2 + w.x));
  }

  // ---------- 안내 줄 ----------
  let hintKey = '';
  function refreshHint() {
    let key = 'sun';
    if (wishes.some((w) => w.done)) key = 'planted';
    else if (stage >= W.stages) key = 'wish';
    else if (stage > 0 || p > 0.6) key = 'grow';
    if (key === hintKey) return;
    hintKey = key;
    ctx.ui.setHint({
      sun: ctx.info.hint,
      grow: '클릭하면 작물이 한 단계씩 자랍니다.',
      wish: '내년에 심을 것을 위 칸에 적어 보세요.',
      planted: '내년의 씨앗을 심었습니다.',
    }[key]);
  }

  // ---------- 상태 ----------
  const click = clickTracker(W.clickPx);
  let raysSpin = 0;

  function grow() {
    if (stage >= W.stages) return;
    stage++;
    crops.forEach((cr) => { cr.from = cr.g; cr.to = stage / W.stages; cr.t = -cr.delay; });
  }

  function finishAll() {
    for (const cr of crops) if (cr.t < W.growDur) { cr.t = W.growDur; setGrow(cr, cr.to); }
    for (const w of wishes) {
      if (w.t < W_END) { w.t = W_END; setWish(w, 0); }
      if (!w.done) { w.done = true; ctx.ui.stamp(); }
    }
  }

  return {
    group,
    update(dt, t, state) {
      sun.visible = state === 'field';
      if (state === 'idle') return;
      // 눈
      for (let i = 0; i < SN.count; i++) {
        let y = spos[i * 3 + 1] - SN.fall * dt;
        if (y < 0.02) y = SN.top;
        spos[i * 3 + 1] = y;
        spos[i * 3] += Math.sin(t * 0.8 + sph[i]) * SN.drift * dt;
      }
      snowGeo.attributes.position.needsUpdate = true;

      if (state === 'field') {
        p = damp(p, pTarget, SU.follow, dt);
        if (Math.abs(p - pApplied) > 0.002) applySun();
        raysSpin += dt * 0.03;
        rays.material.rotation = raysSpin;
        dew.material.size = DW.size * (0.85 + 0.15 * Math.sin(t * 3));
        refreshHint();
      }
      // 타임랩스 성장 (조금 튀어 오르며)
      for (const cr of crops) {
        if (cr.t >= W.growDur) continue;
        cr.t += dt;
        if (cr.t < 0) continue;
        setGrow(cr, lerp(cr.from, cr.to, easeOutBack(cr.t / W.growDur)));
      }
      for (const w of wishes) {
        if (w.t < W_END) w.t += dt;
        setWish(w, t);
        if (!w.done && w.t >= W_END) { w.done = true; ctx.ui.stamp(); }
      }
    },
    onEnter() {
      p = 0; pTarget = 0;
      applySun();
      hintKey = '';
      refreshHint();
      if (wishes.length < WI.max) box.classList.add('w12-show');
    },
    onExit() {
      click.reset();
      box.classList.remove('w12-show');
      input.blur();
      finishAll();
      p = 0; pTarget = 0; pApplied = -1;
      sun.visible = false;
    },
    onPointer(ev) {
      if (ev.type === 'move') {
        if (ev.native.target?.closest?.('.w12-wish')) return;   // 입력칸 위에서는 해를 움직이지 않음
        pTarget = clamp01((ev.ndc.y - SU.ndcMin) / (SU.ndcMax - SU.ndcMin));
        return;
      }
      if (ev.button !== 0) return;
      if (ev.type === 'down') click.down(ev);
      else if (ev.type === 'up' && click.up(ev)) grow();
    },
    dispose() {
      box.remove();
      disposeTree(group);
    },
  };
}

/** 소원 글자 스프라이트 (캔버스에 그림 — 사용자 입력은 HTML로 넣지 않는다) */
function textSprite(THREE, text, WI) {
  const fs = 64;
  const font = `600 ${fs}px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width + fs);
  c.height = Math.round(fs * 1.7);
  g = c.getContext('2d');
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = WI.seedGlow;
  g.shadowBlur = 20;
  g.fillStyle = WI.color;
  g.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
  sp.userData.base = new THREE.Vector3(WI.textH * (c.width / c.height), WI.textH, 1);
  sp.scale.copy(sp.userData.base);
  return sp;
}

/** 해 광선: 가운데서 뻗는 가는 빛살 12개 */
function raysTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let k = 0; k < 12; k++) {
    g.rotate((Math.PI * 2) / 12);
    const len = k % 2 ? 100 : 124;
    const grad = g.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -5);
    g.lineTo(len, 0);
    g.lineTo(0, 5);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
