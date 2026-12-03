// 4월 공허함 — 싹이 안 남. 설계 = .claude/skills/design-works/m04.md
// 빈 고랑(흐트러진 흙덩이가 제자리에서 어긋남) + 속이 빈 화분 + 작은 랜턴 2개(팀원과 나).
// 모든 움직임 0.3배. 랜턴은 천천히 어두워지고 마우스를 올린 동안만 밝아짐.
// 화분 클릭 → ctx.view로 속을 들여다봄(비어 있음) → 도장. 다시 클릭·시간 경과 → ctx.view(null).
import {
  glowSprite, boxParticles, part, ownMaterials, materialsByName, tagged, disposeTree, damp,
} from './_lib_d.js';

export const month = 4;

export async function createWork(ctx) {
  const { THREE } = ctx;
  const C = ctx.config.w04;
  const TS = C.timeScale;
  const group = new THREE.Group();
  group.name = 'work_m04';

  // ---------- 오브젝트 ----------
  const [furrow, pot, ...lanternRoots] = await Promise.all([
    ctx.loadGLB('models/m04_furrow.glb'),
    ctx.loadGLB('models/m04_pot.glb'),
    ...C.lanternPos.map(() => ctx.loadGLB('models/m04_lantern.glb')),
  ]);
  group.add(furrow);
  const loose = [];
  furrow.traverse((o) => { if (/^m04_furrow_loose_\d+$/.test(o.name)) loose.push(o); });
  for (const o of loose) {
    o.userData.base = o.position.clone();
    o.userData.phase = Math.random() * Math.PI * 2;
  }

  pot.position.fromArray(C.potPos);
  pot.rotation.y = C.potYaw;
  pot.userData.m04Pot = true;
  group.add(pot);

  const lanterns = lanternRoots.map((root, i) => {
    ownMaterials(root);   // 같은 glb 2개 → 재질을 따로
    root.position.fromArray(C.lanternPos[i]);
    root.rotation.y = C.lanternYaw[i];
    root.userData.m04Lantern = i;
    group.add(root);
    const glass = part(root, 'm04_lantern_glass');
    const mat = materialsByName(glass).m04_glass;
    mat.color.set(C.lanternGlassOff);
    mat.emissive = new THREE.Color(C.lanternColor);
    const halo = glowSprite(THREE, C.haloColor, C.haloSize, C.haloOpacity);
    halo.position.copy(glass.position);
    halo.raycast = () => {};
    root.add(halo);
    return { root, mat, halo, level: 1 + (C.lanternFloor - 1) * C.tireStart, phase: i * 1.7 };
  });

  // ---------- 먼지 (field/focus에서만) ----------
  const { center, box } = C.area;
  const dust = boxParticles(THREE, { count: C.dust.count, box, center, color: C.dust.color, size: C.dust.size, opacity: C.dust.opacity });
  dust.points.visible = false;
  group.add(dust.points);
  const dustVel = new Float32Array(C.dust.count * 3);
  for (let i = 0; i < dustVel.length; i++) dustVel[i] = (Math.random() - 0.5) * C.dust.speed;

  // ---------- 상태 ----------
  let fatigue = C.tireStart;   // 0..1 피곤해짐 (FIELD/SELECT 정면에서 쌓임, 줄지 않음)
  let hovered = -1;
  let looking = 0;       // 0 = 아님, 1 = 들여다보러 가는 중, 2 = 보는 중
  let lookT = 0;
  let lookToken = 0;
  const potInside = new THREE.Vector3(C.potPos[0], C.look.y, C.potPos[2]);

  function applyLanterns(t) {
    for (const l of lanterns) {
      const fl = 1 + C.flicker * Math.sin(t * TS * C.flickerFreq * 6.283 + l.phase) * Math.sin(t * TS * 1.3 + l.phase * 2);
      const lv = l.level * l.level;   // 어두운 쪽을 더 어둡게 (호버 대비)
      l.mat.emissiveIntensity = C.lanternBright * lv * fl;
      l.halo.material.opacity = C.haloOpacity * lv;
      l.halo.visible = l.level > 0.02;
    }
  }

  function startLook() {
    looking = 1;
    lookT = 0;
    const token = ++lookToken;
    ctx.ui.setHint('화분 속을 들여다봅니다…');
    ctx.view({ target: potInside, distance: C.look.distance, height: C.look.height, dur: C.look.dur }).then(() => {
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

  return {
    group,
    update(dt, t, state) {
      if (state === 'idle') { dust.points.visible = false; return; }   // 멀리서는 지금 밝기 그대로 멈춤
      const sdt = dt * TS;
      fatigue = Math.min(1, fatigue + sdt / C.tireDur);
      lanterns.forEach((l, i) => {
        const target = i === hovered ? 1 : 1 + (C.lanternFloor - 1) * fatigue;
        l.level = damp(l.level, target, target > l.level ? C.hoverRise : C.hoverFall, dt);
      });
      applyLanterns(t);

      for (const o of loose) {
        const p = o.userData.phase;
        const w = t * TS * C.looseFreq * 6.283;
        o.position.set(
          o.userData.base.x + Math.sin(w + p) * C.looseAmp,
          o.userData.base.y,
          o.userData.base.z + Math.sin(w * 0.73 + p * 1.9) * C.looseAmp,
        );
        o.rotation.y = Math.sin(w * 0.61 + p) * C.looseRot;
      }

      dust.points.visible = true;
      for (let i = 0; i < C.dust.count; i++) {
        for (let k = 0; k < 3; k++) dust.pos[i * 3 + k] += dustVel[i * 3 + k] * sdt;
        dust.pos[i * 3 + 1] += Math.sin(t * TS + i) * 0.02 * sdt;
        dust.wrapY(i, dustVel[i * 3 + 1] > 0);
      }
      dust.commit();

      if (looking === 2) {
        lookT += dt;
        if (lookT > C.lookHold) endLook();
      }
    },
    onEnter() { hint(); },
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
