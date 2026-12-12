// 11월 쇄신 — 갈아엎기 무대 (배치 6 2단계 wt-c). SoT = design-works/m11.md §C안 무대 · §배치 6 구현 · §피드백 1라운드
// 밤·서리. 그 달 땅(단단한 골·서리·앙상한 나무)의 밭 전체 = 시든 옛 밭(land.height/tint + 옛 이랑 위 옛 작물 줄 — 땅 풀 층은 숨김).
// 배치 8 (사용자 2026-12-11 "쟁기 연출이 이상해" → "마우스로 직접 긋기"): 쟁기 폐기. 밭을 끌어 칸 열·칸 줄 하나를 끝에서 끝까지 긋고,
// 마우스가 지나간 길 그대로 차가운 날빛이 가르고, 획이 지난 칸이 고랑으로 정해짐 → draw.lines획을 다 그으면 나머지 칸이 번짐 → 도장. (아래 쟁기 설명 = 이전 기록)
// 밭 클릭 → 쟁기(등불)가 관람자 쪽 가운데 WFC 칸 열을 왕복 →
// 주인공 = 쟁기와 새 고랑, 알고리즘 = Wave Function Collapse(#42) 하나: 칸마다 타일 후보(빈 칸·직선·굽은 고랑·교차)를
// 이웃 변 고랑 유무가 맞게 줄여 가며(AC-3), 쟁기가 지나간 칸 중 엔트로피가 가장 낮은 칸부터 결정 → 쟁기가 끝나면 나머지 칸도
// 엔트로피 낮은 순서로. 결정된 칸 = 입체 흙 둔덕 타일이 솟음(격자 선 없음 — 능선이 변 가운데로 이어지고, 아직 안 정해진 이웃 쪽
// 능선 끝은 둥글게 줄었다가 이웃이 정해지면 이어짐). 옛 작물은 쟁기 줄에서 밭 전체로 퍼지는 시각에 Voronoi 조각으로 갈라져 흙으로(효과),
// 일부 조각은 끝내 남아 반짝이다 사라짐 → 도장. 시드 고정으로 로드 때 한 번 풀고, 모든 모습 = 타임라인 tau 하나의 함수(GPU).
// 피드백 2라운드 (사용자 2026-12-10 ★): 착지 = 10월 끝 모습(오후 햇빛·10월 땅색·이랑 사이 상자 더미·덜 시든 황금빛 작물·
// 먼 나무 단풍) → onEnter 뒤 buildStage intro에 작물이 시들고 서리·밤·달 → 쟁기가 왼쪽 밖에서 출발 자리로 들어와 등불이 켜짐 → 그다음 클릭.
// (상자 더미 대역·서리빛 디졸브는 3라운드에서 뺌 — 10월 끝엔 상자가 이미 날아가고 없음)
// 피드백 3라운드 (사용자 2026-12-10 ★ 3A·4A): 착지 = 10월 끝 그대로(상자는 날아가고 빈 밭, 작업대 위 작은 빛) → 9 s 동안 단계로 하나씩
// ① 작업대 빛이 툭 꺼짐 ② 찬바람에 단풍이 떨어져 쓸려 감 ③ 해가 지고 밤·달이 언덕 뒤에서 떠오름 ④ 서리(땅·작물 시듦·작업대 하얗게)
// ⑤ 작업대가 땅속으로 가라앉음 ⑥ 쟁기가 들어와 등불 = "지난 것을 다 걷어 내고 새로 시작하려는 결심". 변화 중 클릭 = 바로 이 달(skip).
// 재사용 원천 = works/m11.js (solveWFC · shardGeometries · shardMaterial — 옮겨 씀, 원본은 그대로).
// 12월 착지(= 11월 끝 고랑)가 furrowPlan · furrowTiles · lightState · lightsNow · lightsMix · oldFieldTint · skyMixer를 import해서 씀.
// 계약 = src/stage-ctx.js 머리 주석. 수치 = src/config/stages/m11.js (ctx.config.stages[11])
import { buildStage, skyColors } from './_stage.js';
import { createFieldMask } from './_land.js';
import { createNoise, mulberry32 } from '../src/algo/noise.js';
import { skyPalette } from '../src/stage-ctx.js';

export const month = 11;
export const assets = ['models/m11_oldcrop.glb', 'models/m10_workbench.glb'];   // 배치 8: 쟁기 glb 안 씀 (파일은 남김)

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const NEVER = 1e6;
/** 11월을 끝까지 그은 무늬 (12월 착지가 같은 무늬를 씀 — 안 거치고 오면 draw.preset) */
let lastPlan = null;

// 타일 = 네 변(N 먼 쪽 −Z · E +X · S 관람자 쪽 +Z · W −X)에 고랑이 지나는지 비트: N=1 E=2 S=4 W=8
// 0 빈 칸 · 1 직선 N-S · 2 직선 E-W · 3~6 굽은 고랑 NE ES SW WN · 7 교차
const TILE_EDGES = [0, 5, 10, 3, 6, 12, 9, 15];

export async function load(ctx) {
  const { THREE } = ctx;
  const S = ctx.config.stages[ctx.month];
  const A = S.area, O = S.old, DR = S.draw, CR = S.crops, IN = S.intro;
  const COLS = A.cols, ROWS = A.rows, CELL = A.cell, NCELL = COLS * ROWS;
  const AX0 = A.x0, AZ0 = A.z0;
  const rowZ = (j) => AZ0 + (j + 0.5) * CELL;
  const fieldR = ctx.config.land.fieldR;

  // ---------- 땅: 밭 전체 = 시든 옛 밭 (피드백 1라운드 사용자 2026-12-10 — 땅 이랑을 걷고 옛 이랑 + 짚·서리 색), 둘레는 그대로 ----------
  //   착지 땅색(intro tintFrom) = 10월 끝: 같은 옛 이랑 결 위에 10월 흙 + 이랑 꼭대기 그루터기 빛 (피드백 2라운드)
  const N = createNoise(1101);
  const LC = ctx.config.land, FU = LC.months[ctx.month].furrow;
  const fieldK = createFieldMask(ctx);                  // 땅(_land.js)과 같은 밭 경계 — 옛 밭이 땅의 밭 경계와 맞게
  const landRidge = (x, z) => Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * (x * Math.cos(FU.angle) + z * Math.sin(FU.angle))) / FU.spacing), FU.sharp);
  const oldRidge = (z) => O.ridgeAmp * (0.5 + 0.5 * Math.cos((2 * Math.PI * (z - rowZ(0))) / O.ridgeSpacing));
  const oldTint = oldFieldTint(THREE, S, N);
  const IF = IN.field, cF10 = new THREE.Color(IF.soil), cF10s = new THREE.Color(IF.straw), cTmp = new THREE.Color();
  const st = buildStage(ctx, {
    sky: S.sky,
    fog: S.fog,
    mood: S.mood,
    light: S.light,
    intro: { from: IN.from, dur: IN.dur,
      tintFrom: (x, z, c) => {
        const k = fieldK(x, z);
        if (k <= 0.001) return;
        const ridge = oldRidge(z) / O.ridgeAmp;
        cTmp.copy(cF10).multiplyScalar(1 - IF.shade * (1 - ridge)).lerp(cF10s, IF.stubble * ridge * (0.6 + 0.4 * N.noise2(x * 0.9 + 4, z * 0.9)));
        c.lerp(cTmp, k * IF.mix);
      } },
    land: {
      // 땅 높이 h = 높낮이 + 땅 이랑 × 밭 마스크 → 밭 안에서 땅 이랑을 빼고 옛 이랑(z 줄 — 새 고랑과 결이 다름)을 넣음
      height: (x, z, h) => {
        const k = fieldK(x, z);
        if (k <= 0.0001) return h;
        return h + k * (oldRidge(z) + 0.03 * N.noise2(x * 0.7, z * 0.7) - FU.amp * (landRidge(x, z) - 0.5));
      },
      tint: (x, z, c) => oldTint(x, z, c, fieldK(x, z)),
    },
  });
  const { scene, land } = st;
  const ST = IN.stages;
  // 하늘·안개 색 = 공용 intro가 k 하나로 섞음 → ③ 밤 단계 곡선으로 덮어씀, 땅색(land.setFrom)은 ④ 서리 단계로 (피드백 3라운드)
  const skyMix = skyMixer(ctx, scene, S.sky, { ...ctx.config.stage.mood.pastel, ...(S.mood?.pastel || {}) });
  st.lights.key.color.set(S.keyColor);
  const lightTo = lightsNow(st.lights);                 // 이 달(밤·달빛) — 착지 = 10월 오후 햇빛에서 섞음
  const lightFrom = lightState(ctx, IN.from, IN.light, LC.months[IN.from].grass);
  const fogFrom = { fogNear: ctx.config.stage.fogNear, fogFar: ctx.config.stage.fogFar, ...(ctx.config.stages[IN.from]?.fog || {}) };
  // 땅 풀 무더기 층(stage_tufts_*)은 숨김 — 밭 전체 옛 이랑 위 옛 작물이 그 자리를 채움 (3월 "밭 새싹"과 같은 방식, _land.js 그대로)
  scene.traverse((o) => { if (o.name.startsWith('stage_tufts_')) o.visible = false; });
  land.mesh.raycast = () => {};            // 이동마다 하는 무대 레이캐스트에서 큰 땅 메시 제외 (클릭은 광선 ↔ 평면으로 직접)
  scene.traverse((o) => { if (o.isInstancedMesh) o.raycast = () => {}; });

  // ---------- 달 (분위기) ----------
  const MO = S.moon;
  const glowTex = glowTexture(THREE);
  const moonDir = new THREE.Vector3(...MO.dir).normalize();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: MO.color, fog: false, depthWrite: false, toneMapped: false }));
  moon.scale.setScalar(MO.size);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: MO.haloColor, fog: false, depthWrite: false, transparent: true, opacity: MO.haloOpacity, blending: THREE.AdditiveBlending,
  }));
  moonHalo.scale.setScalar(MO.halo);
  for (const s of [moonHalo, moon]) { s.position.copy(moonDir).multiplyScalar(MO.dist); s.raycast = () => {}; s.renderOrder = -0.5; scene.add(s); }
  moon.material.transparent = true;

  // ---------- 손으로 긋는 고랑 (배치 8 — 쟁기 폐기): 마우스가 지나간 길 그대로 (사용자 2026-12-11 — 직선 아님) ----------
  //   획이 칸을 빠져나갈 때마다 그 칸 = 들어온 변·나간 변을 잇는 고랑 (WFC, 커서 바로 뒤에서 솟음). DR.lines획을 다 그으면 나머지 칸이 번짐.
  //   모든 모습 = 타임라인 tau의 함수 — 획이 자랄 때마다 시각 attribute(칸·작물·흙먼지·서리)를 다시 씀
  const AX1 = AX0 + COLS * CELL, AZ1 = AZ0 + ROWS * CELL;
  let strokes = [];                                 // 그은 획 (newStroke) — 끌고 있는 획 포함
  let counted = 0;                                  // 줄로 센 획 (minDrag 이상)
  let plan = solvePlan(S, [], { final: false });
  let tDec = plan.tDec;
  let decSorted = Array.from(tDec).sort((a, b) => a - b);
  let WFC_END = NEVER;

  // ---------- 고랑 타일 = 입체 흙 둔덕 (메시 1개, 칸마다 그 타일 능선을 정점에 새겨 둠) ----------
  const tiles = furrowTiles(THREE, S, land, plan, N);
  st.tracker.track(tiles.customDepthMaterial);     // 그림자 깊이 재질 (장면 추적기가 못 봄)
  scene.add(tiles);
  const TL = S.tile;
  const TU = tiles.material.userData.u;

  // ---------- 옛 작물: 밭 전체 옛 이랑 꼭대기에 줄지어 (작물 하나 = 3D Voronoi 조각들, GPU에서 tau로 갈라져 가라앉음) ----------
  //   갈라짐 시각 = 가장 먼저 닿는 쟁기 줄에서 crackSpeed로 퍼짐 → 칸 밖 옛 작물도 모두 흙으로 (사용자 2026-12-10 ★ 1A)
  const rand = mulberry32(1111);
  const crops = [];
  const span = fieldR + LC.edgeSoft;
  // 착지 10월 작업대 자리 (10월과 같은 자리·배율) — 둘레 옛 작물은 비움 (작업대가 가라앉은 뒤엔 빈 자리, 피드백 3라운드 ★ 4A)
  const S10 = ctx.config.stages[IN.from], IB = IN.bench;
  const [BX, BZ] = S10.bench.at;
  const nearBench = (x, z) => Math.abs(x - BX) < IB.clear[0] && Math.abs(z - BZ) < IB.clear[1];
  const zStart = rowZ(0) - Math.ceil((rowZ(0) + span) / CR.rowGap) * CR.rowGap;
  const xStart = AX0 + CR.gap * 0.5 - Math.ceil((AX0 + span) / CR.gap) * CR.gap;
  for (let z = zStart; z <= span; z += CR.rowGap) {
    for (let x = xStart; x <= span; x += CR.gap) {
      const cx = x + (rand() * 2 - 1) * CR.jitter, cz = z + (rand() * 2 - 1) * CR.jitter;
      const k = fieldK(cx, cz);
      if (k < CR.edge || rand() > lerp(CR.edgeKeep, 1, smooth(CR.edge, 1, k))) continue;   // 밭 가장자리는 듬성듬성
      const crop = {
        x: cx, z: cz, y: land.heightAt(cx, cz) - 0.03,
        s: lerp(CR.scale[0], CR.scale[1], rand()), yaw: rand() * Math.PI * 2, lean: (rand() * 2 - 1) * CR.lean,
        jit: rand() * CR.jitterAt, at: NEVER, seed: rand(), left: rand() < CR.leftCrops ? 1 : 0,   // 갈라짐 시각 = 그을 때 정함
      };
      if (!nearBench(cx, cz)) crops.push(crop);       // 난수는 다 쓰고 거름 — 나머지 작물 배치는 그대로
    }
  }
  const SPK = S.sparkle;
  let FADE_AT = NEVER, TOTAL = Infinity;           // 다 그은 뒤 정함
  const U = {
    uTau: TU.uTau,
    uTime: { value: 0 },
    uBreak: { value: CR.breakDur },
    uLeftShare: { value: CR.leftShards },
    uFadeAt: { value: FADE_AT },
    uFadeDur: { value: SPK.fade },
    uGlowCol: { value: new THREE.Color(CR.glow) },
    uNightCol: { value: new THREE.Color(CR.night).multiplyScalar(CR.nightGlow) },
    uToss: { value: new THREE.Vector2(CR.toss, CR.tossOut) },
    uScale: { value: 1 },
    // 착지(10월 끝) → 이 달: 1 = 덜 시든 황금빛·꼿꼿 → 0 = 시든 옛 작물 그대로 (피드백 2라운드)
    uFresh: { value: 1 },
    uTall: { value: IN.crops.tall }, uUpright: { value: IN.crops.upright },
    uFrostK: { value: 0 },                  // 서리 반짝임 켜짐 0 → 1
  };
  const cropRoot = await ctx.loadGLB('models/m11_oldcrop.glb');
  const shardParts = shardGeometries(THREE, cropRoot, CR.shards, mulberry32(77));
  // 배치 7 b2: 카메라 가까운 작물(시선에서 shadowR m 안)만 그림자 (깊이 재질 = 같은 정점 코드) — 뒤 줄은 그림자 없이 (tri 예산)
  //   두 무리 = 부품마다 InstancedMesh 2개 (draw +부품 수). 작물 순서·난수는 그대로, 나누기만
  const CC = S.camera.target;
  const nearCrop = (c) => Math.hypot(c.x - CC[0], c.z - CC[2]) < CR.shadowR;
  const cropAt = [];                                // 그을 때마다 다시 쓰는 갈라짐 시각 attribute
  const groups = [{ list: crops.filter(nearCrop), shadow: true, tag: '' }, { list: crops.filter((c) => !nearCrop(c)), shadow: false, tag: '_far' }];
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    for (const part of shardParts) {
      const fresh = IN.crops.colors[part.material.name] ?? IN.crops.colors.m11_stalk;
      groups.forEach((gr, gi) => {
        if (!gr.list.length) return;
        const geo = gi === 0 ? part.geo : part.geo.clone();
        const atAttr = new THREE.InstancedBufferAttribute(Float32Array.from(gr.list, (c) => c.at), 1);
        atAttr.setUsage(THREE.DynamicDrawUsage);
        cropAt.push({ attr: atAttr, list: gr.list });
        geo.setAttribute('aAt', atAttr);
        geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from(gr.list, (c) => c.seed), 1));
        geo.setAttribute('aLeft', new THREE.InstancedBufferAttribute(Float32Array.from(gr.list, (c) => c.left), 1));
        const depth = gr.shadow ? st.tracker.track(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })) : null;
        const im = new THREE.InstancedMesh(geo, shardMaterial(part.material, U, new THREE.Color(fresh), IN.crops.amt, depth), gr.list.length);
        im.name = `m11_${part.name || 'oldcrop'}${gr.tag}`;
        if (depth) im.customDepthMaterial = depth;
        im.castShadow = gr.shadow;
        im.receiveShadow = true;
        im.frustumCulled = false;
        im.raycast = () => {};
        gr.list.forEach((c, i) => {
          e.set(0, c.yaw, c.lean, 'YXZ');
          im.setMatrixAt(i, m4.compose(p3.set(c.x, c.y, c.z), q.setFromEuler(e), s3.setScalar(c.s)));
        });
        im.instanceMatrix.needsUpdate = true;
        scene.add(im);
      });
    }
  }

  // 남은 조각 빛 (Points 하나): 조각이 내려앉은 뒤 반짝이다 FADE_AT에 다 같이 사라짐
  const left = crops.filter((c) => c.left);
  const spark = glowPoints(THREE, {
    pos: left.flatMap((c) => [c.x, c.y + 0.3, c.z]), a: left.map((c) => c.at), b: left.map((c) => c.seed * 40),
    size: SPK.size, color: SPK.color, opacity: SPK.opacity, U,
    body: /* glsl */`
      float settled = smoothstep(uBreak, uBreak + 0.8, uTau - aA);
      float fade = smoothstep(uFadeAt, uFadeAt + uFadeDur, uTau);
      vI = settled * (1.0 - fade) * (0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * 2.3 + aB), 2.0));`,
  });
  spark.name = 'm11_leftover_glow';
  const sparkAt = spark.geometry.getAttribute('aA');
  spark.renderOrder = 3;
  scene.add(spark);

  // ---------- 흙먼지: 날빛이 지나는 자리에서 튀어 흐려짐 (GPU) — 획 슬롯 SLOTS개를 돌려 쓰며 그을 때 조각마다 채움 ----------
  const DU = S.dust;
  const SLOTS = DR.lines + 2;                         // 짧은 획(줄로 안 셈)도 빛·먼지는 남음 → 여유 슬롯
  const DUST_PER = Math.ceil(DR.maxLen * DU.perM);
  let dustPts = null;
  {
    const n = DUST_PER * SLOTS;
    const dust = glowPoints(THREE, {
      pos: new Array(n * 3).fill(0), a: new Array(n).fill(NEVER), b: new Array(n).fill(1), extra: { aVel: [new Array(n * 3).fill(0), 3] },
      size: DU.size, color: DU.color, opacity: DU.opacity, U, additive: false,
      head: 'attribute vec3 aVel;',
      body: /* glsl */`
        float since = uTau - aA;
        float k = since / aB;
        vI = step(0.0, since) * step(k, 1.0) * smoothstep(0.0, 0.08, since) * (1.0 - smoothstep(0.3, 1.0, k));
        float s = max(since, 0.0);
        p += aVel * (1.0 - exp(-s * ${DU.drag.toFixed(3)})) / ${DU.drag.toFixed(3)} - vec3(0.0, ${DU.fall.toFixed(3)} * s * s, 0.0);
        sz *= 0.6 + 1.4 * clamp(k, 0.0, 1.0);`,
    });
    dust.name = 'm11_dust';
    dustPts = dust;
    dust.renderOrder = 2;
    scene.add(dust);
  }
  const dustRand = mulberry32(2211);
  const dustN = new Int32Array(SLOTS);                // 슬롯마다 채운 수
  function dustClear(k) {
    const AA = dustPts.geometry.getAttribute('aA');
    AA.array.fill(NEVER, k * DUST_PER, (k + 1) * DUST_PER);
    AA.needsUpdate = true;
    dustN[k] = 0;
  }
  /** 슬롯 k에 조각 (x0, z0) → (x1, z1)의 흙먼지, 시각 t부터 */
  function dustSeg(k, x0, z0, x1, z1, t) {
    const g = dustPts.geometry, P3 = g.getAttribute('position'), AA = g.getAttribute('aA'), BB = g.getAttribute('aB'), V = g.getAttribute('aVel');
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 1e-4) return;
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L, r = dustRand;
    let n = Math.round(L * DU.perM + r());
    while (n-- > 0 && dustN[k] < DUST_PER) {
      const q = k * DUST_PER + dustN[k]++;
      const u = r(), off = (r() * 2 - 1) * CELL * 0.45;
      const x = lerp(x0, x1, u) - uz * off, z = lerp(z0, z1, u) + ux * off;
      P3.setXYZ(q, x, land.heightAt(x, z) + DU.y, z);
      AA.array[q] = t + r() * DU.spread;
      BB.array[q] = DU.life * (0.7 + r() * 0.6);
      const side = (r() * 2 - 1) * DU.side, back = r() * DU.back;
      V.setXYZ(q, -uz * side - ux * back, DU.up * (0.5 + r()), ux * side - uz * back);
    }
    for (const at of [P3, AA, BB, V]) at.needsUpdate = true;
  }

  // ---------- MAY 서리 반짝임: 옛 밭 + 빈 흙 위 (그 칸이 정해지면 꺼짐) ----------
  const FR = S.frost;
  const frostCell = [];                               // 반짝임마다 칸 번호 (칸 밖 = −1)
  let frostPts = null;
  {
    const pos = [], a = [], b = [];
    const r = mulberry32(4411);
    for (let k = 0; k < FR.count; k++) {
      const ang = r() * Math.PI * 2, rr = Math.sqrt(r()) * (fieldR + 2);
      const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
      pos.push(x, land.heightAt(x, z) + 0.03, z);
      const i = Math.floor((x - AX0) / CELL), j = Math.floor((z - AZ0) / CELL);
      frostCell.push(i >= 0 && i < COLS && j >= 0 && j < ROWS ? j * COLS + i : -1);
      a.push(NEVER);
      b.push(r() * 60);
    }
    const frost = glowPoints(THREE, {
      pos, a, b, size: FR.size, color: FR.color, opacity: FR.opacity, U,
      head: 'uniform float uFrostK;',
      body: /* glsl */`
        float tw = pow(0.5 + 0.5 * sin(uTime * (${FR.speed.toFixed(3)} + fract(aB * 7.3) * 2.0) + aB), ${FR.sharp.toFixed(1)});
        vI = (0.08 + 0.92 * tw) * (1.0 - smoothstep(0.0, 0.25, uTau - aA)) * uFrostK;
        sz *= 0.5 + 1.0 * tw;`,
    });
    frost.name = 'm11_frost_glint';
    frost.renderOrder = 1;
    scene.add(frost);
    frostPts = frost;
  }

  // ---------- 날빛 (배치 8 — 쟁기 대신): 끄는 마우스 길 그대로 차가운 빛이 땅을 가름 + 날 끝 빛 (커서 자리) ----------
  const trails = Array.from({ length: SLOTS }, (_, k) => {
    const m = lightStrip(THREE, DR.maxPts, DR.cut);
    m.name = `m11_cut_${k}`;
    scene.add(m);
    return m;
  });
  const HD = DR.head;
  const head = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: HD.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  head.scale.setScalar(HD.size);
  head.raycast = () => {};
  head.visible = false;
  scene.add(head);
  // 점광은 늘 장면에 둠 (세기 0 = 꺼짐) — 빛 수가 바뀌면 모든 재질이 다시 컴파일됨
  const headLight = new THREE.PointLight(HD.light.color, 0, HD.light.distance, HD.light.decay);
  scene.add(headLight);
  /** 획 sk의 빛 띠 (땅 높이를 따라, 점마다 진행 방향에 수직으로 폭 w · aS = 그 점을 그은 시각) */
  function placeTrail(m, sk, w) {
    const g = m.geometry, P3 = g.getAttribute('position'), AS = g.getAttribute('aS');
    const n = Math.min(sk.pts.length / 2, DR.maxPts + 1);
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
      let dx = sk.pts[b * 2] - sk.pts[a * 2], dz = sk.pts[b * 2 + 1] - sk.pts[a * 2 + 1];
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl; dz /= dl;
      for (let e = 0; e < 2; e++) {
        const off = (e ? 0.5 : -0.5) * w;
        const x = sk.pts[k * 2] - dz * off, z = sk.pts[k * 2 + 1] + dx * off;
        P3.setXYZ(k * 2 + e, x, land.heightAt(x, z) + DR.lift, z);
        AS.array[k * 2 + e] = sk.ts[k];
      }
    }
    P3.needsUpdate = true;
    AS.needsUpdate = true;
    g.setDrawRange(0, Math.max(0, n - 1) * 6);
  }

  // =====================================================================================
  // 착지 = 10월 끝 모습 → 이 달 (피드백 2라운드 ★ 2A · 피드백 3라운드 ★ 3A·4A — 단계로 하나씩, IN.stages = raw 구간)
  // =====================================================================================
  const DUR = IN.dur;
  // ---------- 10월 작업대 대역 (10월 glb·자리·배율 그대로) + 작은 빛 → ① 툭 꺼짐 → ④ 서리에 덮임 → ⑤ 땅속으로 가라앉음 ----------
  const bench = await ctx.loadGLB('models/m10_workbench.glb');
  bench.name = 'm11_oct_workbench';
  const BU = {
    uFrost: { value: 0 }, uFrostCol: { value: new THREE.Color(IB.frost) }, uFrostAmt: { value: IB.frostAmt }, uFrostNoise: { value: IB.frostNoise },
  };
  const benchMeshes = [];
  bench.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.raycast = () => {};
    benchMeshes.push(o);
    o.material = [o.material].flat().map((m) => frostPatch(m.clone(), BU));   // 복제 — glb 캐시 재질은 그대로 (장면 추적기가 해제)
    if (o.material.length === 1) o.material = o.material[0];
  });
  bench.scale.setScalar(S10.bench.scale);
  const benchY = land.heightAt(BX, BZ);
  bench.position.set(BX, benchY, BZ);
  scene.add(bench);
  bench.updateMatrixWorld(true);
  const benchLightAt = new THREE.Vector3();
  (bench.getObjectByName('m10_light') ?? bench).getWorldPosition(benchLightAt);
  // 작업대 위 작은 빛 = 10월 끝과 같은 값 (발광 구 + 가산 스프라이트 + 점광 — 점광은 꺼진 뒤에도 세기 0으로 남김: 빛 수가 바뀌면 셰이더 재컴파일)
  const LT10 = S10.light;
  const benchCoreMat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color(LT10.color), emissiveIntensity: LT10.emissive });
  const benchCore = new THREE.Mesh(new THREE.SphereGeometry(LT10.core, 16, 10), benchCoreMat);
  const benchHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: LT10.color, transparent: true, opacity: LT10.glowOpacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  benchHalo.scale.setScalar(LT10.glow);
  const benchPoint = new THREE.PointLight(LT10.color, LT10.point, LT10.pointDist, 2);
  for (const o of [benchCore, benchHalo, benchPoint]) { o.position.copy(benchLightAt); o.raycast = () => {}; scene.add(o); }
  function benchLightK(raw) {                     // ① 한 번 깜빡였다가 툭 꺼짐 (단호하게)
    const [a, b] = ST.lightOff;
    if (raw <= a) return 1;
    if (raw >= b) return 0;
    const u = (raw - a) / (b - a);
    return u < 0.4 ? 1 - IB.flicker * Math.sin((u / 0.4) * Math.PI) : 1 - smooth(0.4, 1, u);
  }

  // ---------- 먼 앙상한 나무 위 10월 단풍 덮개 (MAY 대역 — 땅 나무 인스턴스 자리를 읽어 둥근 덮개 1개씩) ----------
  //   ② 나무마다 늦게 작아지며 잎이 떨어져 바람에 쓸려 감 (떨어지는 잎 = Points 1개, 덮개가 작아지는 만큼 그 자리에서 떨어짐)
  const IL = IN.leaves;
  const bare = land.group.getObjectByName('stage_tree_crowns');
  let leaves = null, leafPts = null;
  const leafBase = [];
  const LW = ST.leaves[1] - ST.leaves[0];
  const treeWin = (b) => { const a = ST.leaves[0] + b.at * IL.spread * LW; return [a, a + (1 - IL.spread) * LW]; };
  const LU = {
    uT: { value: 0 }, uScale: U.uScale, uLight: { value: IL.light }, uCover: { value: 0 }, uCoverCol: { value: new THREE.Color(IL.cover) },
    uFlutter: { value: IL.flutter }, uSize: { value: new THREE.Vector2(...IL.leaf) },
    uFogCol: { value: scene.fog.color }, uFogNear: { value: scene.fog.near }, uFogFar: { value: scene.fog.far },
  };
  if (bare && bare.count) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    g.scale(1, 0.85, 1);
    leaves = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), bare.count);
    leaves.name = 'm11_autumn_crowns';
    leaves.raycast = () => {};
    const m4 = new THREE.Matrix4(), p3 = new THREE.Vector3(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), c = new THREE.Color();
    const r = mulberry32(1031);
    const pos = [], aD = [], aV = [], aCol = [];
    for (let i = 0; i < bare.count; i++) {
      bare.getMatrixAt(i, m4);
      m4.decompose(p3, q, s3);
      const ht = s3.x * 2;                              // 앙상한 덮개 폭 = 나무 키 × 0.5 (_land.js buildTrees)
      const b = { x: p3.x, y: p3.y + IL.up * ht, z: p3.z, s: IL.size * ht, q: q.clone(), at: r() };
      leafBase.push(b);
      leaves.setColorAt(i, c.set(IL.colors[i % IL.colors.length]).offsetHSL(0, 0, (r() - 0.5) * 0.08));
      // 이 나무의 잎: 덮개가 작아지는 구간 안 고른 시각에 그때 덮개 겉에서 떨어짐 → 떨어지는 빠르기·바람으로 땅에 닿는 시각·자리를 미리 셈
      const [ta, tb] = treeWin(b);
      for (let n = 0; n < IL.perTree; n++) {
        const td = lerp(ta, tb, r());
        const f = 1 - smooth(ta, tb, td);
        const th = r() * Math.PI * 2, ph = Math.acos(r() * 2 - 1), rr = b.s * Math.max(f, 0.25) * 0.9;
        const x0 = b.x + Math.sin(ph) * Math.cos(th) * rr, z0 = b.z + Math.sin(ph) * Math.sin(th) * rr;
        const y0 = b.y - (1 - f) * b.s * 0.6 + Math.cos(ph) * rr * 0.85;
        const vy = IL.fall * (0.75 + 0.5 * r()), wk = 0.7 + 0.6 * r();
        const vx = IL.wind[0] * wk, vz = IL.wind[1] * wk;
        let T = 1;
        for (let it = 0; it < 4; it++) T = Math.max(0.2, (y0 - land.heightAt(x0 + vx * T, z0 + vz * T)) / vy);
        const gy = land.heightAt(x0 + vx * T, z0 + vz * T);
        pos.push(x0, y0, z0);
        aD.push(td * DUR, T, gy + 0.05, r());
        aV.push(vx, -(y0 - gy - 0.05) / T, vz);
        c.set(IL.colors[(i + n) % IL.colors.length]).offsetHSL(0, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
        aCol.push(c.r, c.g, c.b);
      }
    }
    leaves.instanceColor.needsUpdate = true;
    scene.add(leaves);
    leafPts = fallingLeaves(THREE, { pos, aD, aV, aCol }, LU);
    scene.add(leafPts);
  }
  const leafM = new THREE.Matrix4(), leafP = new THREE.Vector3(), leafS = new THREE.Vector3();
  function setLeaves(raw) {
    if (!leaves) return;
    let any = false;
    leafBase.forEach((b, i) => {
      const [ta, tb] = treeWin(b);
      const f = 1 - smooth(ta, tb, raw);
      any = any || f > 0;
      leaves.setMatrixAt(i, leafM.compose(leafP.set(b.x, b.y - (1 - f) * b.s * 0.6, b.z), b.q, leafS.setScalar(Math.max(b.s * f, 1e-4))));
    });
    leaves.instanceMatrix.needsUpdate = true;
    leaves.visible = any;
  }

  const MO0 = moon.position.clone();
  const sk = (w, raw) => smooth(w[0], w[1], raw);
  let introApplied = -1;
  function applyIntro() {
    const I = st.intro, raw = I.raw;
    if (raw === introApplied) return;
    introApplied = raw;
    // ① 작업대 빛 (10월 끝의 마지막 빛) → 툭 꺼짐
    const lk = benchLightK(raw);
    benchCoreMat.emissiveIntensity = LT10.emissive * lk;
    benchHalo.material.opacity = LT10.glowOpacity * lk;
    benchPoint.intensity = LT10.point * lk;
    benchCore.visible = benchHalo.visible = lk > 0;
    // ② 단풍이 떨어져 쓸려 감 (덮개 작아짐 + 떨어지는 잎)
    setLeaves(raw);
    LU.uT.value = raw * DUR;
    // ③ 해가 지고 밤: 하늘·안개 색(공용 값을 덮어씀)·빛·안개 거리, 달이 언덕 뒤에서 떠오름
    const nk = sk(ST.night, raw);
    skyMix(nk);
    lightsMix(st.lights, lightFrom, lightTo, nk);
    scene.fog.near = lerp(fogFrom.fogNear, S.fog.fogNear, nk);
    scene.fog.far = lerp(fogFrom.fogFar, S.fog.fogFar, nk);
    LU.uFogNear.value = scene.fog.near; LU.uFogFar.value = scene.fog.far;
    LU.uLight.value = lerp(IL.light, IL.night, nk);
    const mk = sk(ST.moon, raw);
    for (const s of [moon, moonHalo]) s.position.copy(MO0).setY(MO0.y - (1 - mk) * IN.moonRise * MO.dist);
    // ④ 서리: 땅색 10월 → 11월(서리 낀 옛 밭) · 작물 시듦 · 서리 반짝임 · 작업대 하얗게 · 땅에 앉은 잎 덮임
    const fk = sk(ST.frost, raw);
    land.setFrom(1 - fk);
    U.uFresh.value = 1 - fk;
    U.uFrostK.value = fk;
    BU.uFrost.value = fk;
    LU.uCover.value = fk;
    if (leafPts) leafPts.visible = raw < ST.frost[1];
    // ⑤ 작업대가 땅속으로 가라앉음 (걷어 냄)
    const dk = sk(ST.sink, raw);
    bench.position.y = benchY - dk * dk * IB.sink;
    bench.rotation.z = dk * IB.tilt;
    bench.visible = dk < 1;
    for (const o of benchMeshes) o.castShadow = dk < 0.6;
  }

  // ---------- 타임라인 (첫 획을 누른 뒤부터 흐름 — 획 사이에도 계속) ----------
  let tau = 0, running = false, started = false, applied = -1, alive = true, shownK = -1, shownPhase = '';
  let live = null;                                   // 끌고 있는 획 { sk, slot, m }
  let slotNext = 0;
  function apply(t) {
    TU.uTau.value = t;
    applied = t;
  }
  apply(0);
  applyIntro();                              // 착지 모습 (k 0 = 10월 끝) — DROP으로 내려오는 동안에도

  function decidedAt(t) {   // 결정된 칸 수 (이진 탐색)
    let lo = 0, hi = NCELL;
    while (lo < hi) { const m = (lo + hi) >> 1; if (decSorted[m] <= t) lo = m + 1; else hi = m; }
    return lo;
  }
  const final = () => counted >= DR.lines;
  function hint() {
    if (!started) return;
    const k = decidedAt(tau);
    const ph = !final() ? `draw${counted}` : tau >= TOTAL ? 'done' : k >= NCELL ? 'left' : 'run';
    if (k === shownK && ph === shownPhase) return;
    shownK = k; shownPhase = ph;
    if (!final()) ctx.ui.setHint(`고랑 ${counted} / ${DR.lines}줄을 그었습니다. 밭을 끌어 다음 줄을 그으세요.`);
    else if (ph === 'run') ctx.ui.setHint(`그은 고랑을 따라 남은 칸이 정해집니다. (${k} / ${NCELL})`);
    else if (ph === 'left') ctx.ui.setHint(`가져가지 못한 조각이 서리 위에서 반짝입니다. (${NCELL} / ${NCELL})`);
    else ctx.ui.setHint(`새 밭이 정해졌습니다. (${NCELL} / ${NCELL})`);
  }

  // 시각 attribute 다시 쓰기
  function writeCropAt() {
    for (const { attr, list } of cropAt) { list.forEach((c, i) => { attr.array[i] = c.at; }); attr.needsUpdate = true; }
    left.forEach((c, i) => { sparkAt.array[i] = c.at; });
    sparkAt.needsUpdate = true;
  }
  function writeFrost() {
    const AA = frostPts.geometry.getAttribute('aA');
    frostCell.forEach((c, i) => { AA.array[i] = c < 0 ? NEVER : tDec[c]; });
    AA.needsUpdate = true;
  }
  function replan(end) {
    const prev = plan;
    plan = solvePlan(S, strokes, { final: final(), end, tau, prev });
    tDec = plan.tDec;
    decSorted = Array.from(tDec).sort((a, b) => a - b);
    setTiles(tiles, S, prev, plan, N, tau);
    writeFrost();
  }
  writeFrost();

  // 배치 10: 다 끝난 뒤 다시 = 한 번에 지우지 않고 타임라인을 draw.rewind s 동안 거꾸로 돌림 (둔덕이 가라앉고 옛 작물이 다시 모임) → tau 0에서 reset
  //   (tau 0 모습 = reset 직후 모습이라 이어짐). 되감는 동안 누르고 있으면 끝난 뒤 그 자리에서 획 시작
  let rewind = null;
  function startRewind(x, z) {
    rewind = { from: tau, e: 0, R: DR.rewind, hold: [x, z] };
    running = false;
    shownK = -1; shownPhase = '';
    ctx.ui.setHint('밭을 처음으로 되돌립니다.');
  }
  function stepRewind(dt) {
    rewind.e = Math.min(rewind.R, rewind.e + dt);
    const u = rewind.e / rewind.R, f = u * u * (3 - 2 * u);
    apply(rewind.from * (1 - f));
    if (u < 1) return;
    const hold = rewind.hold;
    rewind = null;
    reset();
    if (hold) { begin(...hold); return; }
    ctx.ui.setHint('밭을 길게 끌어 고랑을 그으세요.');
  }
  function reset() {                                 // 다 끝난 뒤 다시 = 처음부터 (도장은 한 번)
    strokes = []; counted = 0; live = null; slotNext = 0;
    tau = 0; running = false;
    FADE_AT = NEVER; TOTAL = Infinity; WFC_END = NEVER;
    U.uFadeAt.value = NEVER;
    for (const c of crops) c.at = NEVER;
    writeCropAt();
    plan = solvePlan(S, [], { final: false });
    tDec = plan.tDec;
    decSorted = Array.from(tDec).sort((a, b) => a - b);
    setTiles(tiles, S, null, plan, N);
    writeFrost();
    for (let k = 0; k < SLOTS; k++) { dustClear(k); trails[k].visible = false; trails[k].userData.sk = null; }
    apply(0);
  }
  /** 누름 = 획 시작 */
  function begin(x, z) {
    const slot = slotNext;
    slotNext = (slotNext + 1) % SLOTS;
    const sk = newStroke(S, x, z, tau);
    strokes.push(sk);
    const m = trails[slot];
    m.userData.sk = sk;
    m.visible = true;
    placeTrail(m, sk, DR.cut.width);
    dustClear(slot);
    live = { sk, slot, m };
    running = true;
    started = true;
  }
  /** 끌기 = 획을 (x, z)까지 늘림: 지난 칸 결정 · 옛 작물 갈라짐 · 흙먼지 · 빛 띠 */
  function extend(x, z) {
    const { sk, slot, m } = live;
    const n = sk.pts.length;
    const px = sk.pts[n - 2], pz = sk.pts[n - 1];
    const L = Math.hypot(x - px, z - pz);
    if (L < DR.step || sk.len >= DR.maxLen || n / 2 > DR.maxPts) return;
    if (sk.len + L > DR.maxLen) { const k = (DR.maxLen - sk.len) / L; x = lerp(px, x, k); z = lerp(pz, z, k); }
    if (strokeTo(S, sk, x, z, tau)) replan();
    let hit = false;
    for (const c of crops) {
      if (c.at <= tau) continue;
      const d = segDist(px, pz, x, z, c.x, c.z);
      if (d <= DR.band) { const at = tau + d / CR.crackSpeed + c.jit; if (at < c.at) { c.at = at; hit = true; } }
    }
    if (hit) writeCropAt();
    dustSeg(slot, px, pz, x, z, tau);
    placeTrail(m, sk, DR.cut.width);
  }
  /** 놓음 = 획 끝 (마지막 칸 결정) → minDrag 이상이면 줄 하나 · DR.lines줄이면 남은 칸·옛 작물이 번짐 */
  function finish() {
    const { sk } = live;
    live = null;
    const ev = sk.ev.length;
    strokeEnd(S, sk, tau);
    const counts = sk.len >= DR.minDrag;
    if (counts) counted++;
    if (final()) {
      replan(tau + DR.finale);
      const tF = tau + DR.finale;
      for (const c of crops) {
        if (c.at < NEVER) continue;
        let d = Infinity;
        for (const s2 of strokes) d = Math.min(d, polyDist(s2, c.x, c.z));
        c.at = tF + d / CR.crackSpeed + c.jit;
      }
      WFC_END = decSorted[NCELL - 1];
      const CROPS_DONE = Math.max(...crops.map((c) => c.at)) + CR.breakDur;
      FADE_AT = Math.max(WFC_END + TL.rise, CROPS_DONE) + SPK.hold;
      TOTAL = FADE_AT + SPK.fade;
      U.uFadeAt.value = FADE_AT;
      lastPlan = { wfc: plan.wfc, tDec: plan.tDec };
      writeCropAt();
    } else if (sk.ev.length > ev) replan();
    shownK = -1; shownPhase = '';
    if (counts || counted) hint();
    else ctx.ui.setHint('밭을 길게 끌어 고랑을 그으세요.');
  }
  /** 날빛 띠: 방금 지난 자리가 밝고 cut.fade s 동안 식음 · 날 끝 빛 = 끄는 획의 커서 자리 */
  function updateCuts(t) {
    for (const m of trails) {
      const sk = m.userData.sk;
      if (!m.visible || !sk) continue;
      const M = m.material.uniforms;
      M.uHead.value = tau;
      if (sk !== live?.sk && tau > sk.t1 + DR.cut.fade * 5) m.visible = false;
    }
    if (live) {
      const p = live.sk.pts, n = p.length;
      const x = p[n - 2], z = p[n - 1], y = land.heightAt(x, z) + HD.light.y;
      head.position.set(x, y, z);
      headLight.position.set(x, y, z);
      const k = smooth(live.sk.t0, live.sk.t0 + 0.15, tau);
      head.material.opacity = HD.opacity * k * (0.85 + 0.15 * Math.sin(t * 31));
      headLight.intensity = HD.light.intensity * k;
    } else {
      head.material.opacity = Math.max(0, head.material.opacity - 0.05);
      headLight.intensity = Math.max(0, headLight.intensity - HD.light.intensity * 0.1);
    }
    head.visible = head.material.opacity > 0.001;
  }

  const dbs = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  const inGrid = (x, z) => x > AX0 - DR.margin && x < AX1 + DR.margin && z > AZ0 - DR.margin && z < AZ1 + DR.margin;
  const C = S.camera;
  return {
    scene,
    /** tools/shot 포스터·검증용 진행 상태 (읽기 전용) */
    get poster() { return { tau, TOTAL, running, lines: counted, need: DR.lines, strokes: strokes.length }; },
    camera: { pose: { position: [...C.position], target: [...C.target] }, orbit: { ...C.orbit } },
    intro: st.intro,
    update(dt, t) {
      const end = ctx.perf.time('m11');
      st.intro.update(dt);
      applyIntro();
      U.uTime.value = t;
      ctx.renderer.getDrawingBufferSize(dbs);
      U.uScale.value = dbs.y * 0.5 / Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2));
      if (rewind) stepRewind(dt);
      else if (running) {
        tau = Math.min(TOTAL, tau + dt);
        if (tau >= TOTAL) {
          running = false;
          hint();
          // 도장 = 'yof:stamp' → 공용 stampBeat. 이미 도장 있는 재방문이면 이벤트가 안 나가니 장면 보상만 직접
          if (alive && !ctx.ui.stamp()) st.post?.beat();
        } else hint();
      }
      if (!rewind && tau !== applied) apply(tau);
      updateCuts(t);
      dustPts.visible = running;
      end();
    },
    onEnter() {
      st.intro.start();                    // 착지 = 10월 끝 → 단계로 이 달 (변화 중 클릭 = skip, 안내는 변화 문구 → 카드 안내)
      ctx.ui.setHint(IN.hint);
      st.intro.onDone(() => { if (alive && !started) ctx.ui.setHint(ctx.info.hint); });
    },
    onExit() {
      alive = false;             // 이탈: 도장 무시 — 장면은 hide()에서 dispose, 다시 오면 처음부터
      if (live) ctx.orbit(true);
      live = null;
    },
    onPointer(ev) {
      if (ev.type === 'move') {
        if (live && ev.ray.intersectPlane(ground, hitP)) extend(hitP.x, hitP.z);
        else if (rewind?.hold && ev.ray.intersectPlane(ground, hitP)) rewind.hold = [hitP.x, hitP.z];
        return;
      }
      if (ev.button !== 0) return;
      if (ev.type === 'down') {
        if (!st.intro.done) { st.intro.skip(); return; } // 10월 → 11월 변화 중 클릭 (★ 3A): 남은 변화를 빨리 감기 (배치 10)
        if (live || rewind || !ev.ray.intersectPlane(ground, hitP) || !inGrid(hitP.x, hitP.z)) return;   // 칸 밖 끌기 = 궤도 카메라
        if (final() && running) return;              // 남은 칸이 번지는 중
        if (final()) { startRewind(hitP.x, hitP.z); ctx.orbit(false); return; }   // 다 끝난 뒤 다시 = 되감아 처음부터
        begin(hitP.x, hitP.z);
        ctx.orbit(false);                            // 끄는 동안 카메라가 돌지 않게
        return;
      }
      if (ev.type === 'up' && rewind?.hold) { rewind.hold = null; ctx.orbit(true); return; }
      if (ev.type !== 'up' || !live) return;
      if (ev.ray.intersectPlane(ground, hitP)) extend(hitP.x, hitP.z);
      ctx.orbit(true);
      finish();
    },
    render: (renderer, camera) => st.post.render(renderer, camera),
    resize: (w, h) => st.post.resize(w, h),
    dispose() {
      alive = false;
      st.dispose();
    },
  };
}

// =====================================================================================
// 손으로 긋는 획 (배치 8 — 마우스가 지나간 길 그대로). 획 sk = { pts [x, z, …], ts [그은 시각…], len m, t0, t1 (끄는 동안 Infinity),
//   ev [{ c 칸, need 그 칸이 가져야 할 고랑 변, t 빠져나간 시각 }], ci·cj 지금 칸, inBits 지금 칸에 들어온 변 }
// 변 비트: N = 1 (−Z), E = 2, S = 4 (+Z), W = 8 — TILE_EDGES와 같음
// =====================================================================================
const stepBit = (di, dj) => (dj < 0 ? 1 : di > 0 ? 2 : dj > 0 ? 4 : 8);
const OPP_BIT = [0, 4, 8, 0, 1, 0, 0, 0, 2];
function cellOf(A, x, z) { return [Math.floor((x - A.x0) / A.cell), Math.floor((z - A.z0) / A.cell)]; }
const inCells = (A, i, j) => i >= 0 && i < A.cols && j >= 0 && j < A.rows;
function newStroke(S, x, z, t) {
  const [ci, cj] = cellOf(S.area, x, z);
  return { pts: [x, z], ts: [t], len: 0, t0: t, t1: Infinity, ev: [], ci, cj, inBits: 0 };
}
/** 칸 한 칸 옆으로: 지금 칸(칸 안이면) = 들어온 변 + 나간 변 */
function strokeStep(A, sk, di, dj, t) {
  const bit = stepBit(di, dj);
  if (inCells(A, sk.ci, sk.cj)) sk.ev.push({ c: sk.cj * A.cols + sk.ci, need: sk.inBits | bit, t });
  sk.ci += di; sk.cj += dj;
  sk.inBits = OPP_BIT[bit];
}
/** 획을 (x, z)까지 늘림 (시각 t). 칸 경계를 넘을 때마다 사건 하나 (대각선 = 가로 먼저). 새 사건 수 반환 */
function strokeTo(S, sk, x, z, t) {
  const A = S.area, n = sk.pts.length;
  const px = sk.pts[n - 2], pz = sk.pts[n - 1];
  const L = Math.hypot(x - px, z - pz);
  const before = sk.ev.length;
  const steps = Math.max(1, Math.ceil(L / (A.cell * 0.2)));
  for (let s = 1; s <= steps; s++) {
    const [i, j] = cellOf(A, lerp(px, x, s / steps), lerp(pz, z, s / steps));
    while (i !== sk.ci || j !== sk.cj) {
      const di = Math.sign(i - sk.ci), dj = di ? 0 : Math.sign(j - sk.cj);
      strokeStep(A, sk, di, dj, t);
    }
  }
  sk.pts.push(x, z);
  sk.ts.push(t);
  sk.len += L;
  return sk.ev.length - before;
}
/** 놓음: 마지막 칸(들어온 변만) 결정 */
function strokeEnd(S, sk, t) {
  const A = S.area;
  if (sk.inBits && inCells(A, sk.ci, sk.cj)) sk.ev.push({ c: sk.cj * A.cols + sk.ci, need: sk.inBits, t });
  sk.t1 = t;
}
/** 점 (x, z) ↔ 선분 (ax, az)-(bx, bz) 거리 */
function segDist(ax, az, bx, bz, x, z) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const u = L2 > 0 ? clamp01(((x - ax) * dx + (z - az) * dz) / L2) : 0;
  return Math.hypot(x - ax - dx * u, z - az - dz * u);
}
/** 점 (x, z) ↔ 획 거리 */
function polyDist(sk, x, z) {
  const p = sk.pts;
  if (p.length < 4) return Math.hypot(x - p[0], z - p[1]);
  let d = Infinity;
  for (let k = 2; k < p.length; k += 2) d = Math.min(d, segDist(p[k - 2], p[k - 1], p[k], p[k + 1], x, z));
  return d;
}
/** 칸마다 획이 처음 지난 시각 · 마지막으로 지난 시각 · 가져야 할 고랑 변 (모든 획 OR) */
function strokeTouch(S, strokes) {
  const A = S.area, n = A.cols * A.rows;
  const touch = new Float64Array(n).fill(Infinity), need = new Uint8Array(n), last = new Float64Array(n).fill(Infinity);
  for (const sk of strokes) for (const e of sk.ev) {
    touch[e.c] = Math.min(touch[e.c], e.t);
    last[e.c] = e.t;
    need[e.c] |= e.need;
  }
  return { touch, need, last };
}
/**
 * WFC 풀이 (획이 칸을 지날 때마다). final = 다 그었음 → end(기본 tau)부터 나머지 칸이 엔트로피 낮은 순으로 번짐, 아니면 안 지난 칸 = NEVER.
 * prev가 있으면 tau까지 이미 정해진 칸(보이는 칸)은 그대로 고정하고 tau부터 풂
 */
function solvePlan(S, strokes, { final, end = null, tau = 0, prev = null }) {
  const A = S.area, n = A.cols * A.rows, W = S.wfc;
  const { touch, need, last } = strokeTouch(S, strokes);
  const spread = final ? Math.max(tau, end ?? tau) : NEVER;
  const fixed = [];
  if (prev) for (let c = 0; c < n; c++) {
    if (!(prev.tDec[c] <= tau)) continue;
    // 획이 이미 정해진 칸을 다른 변으로 다시 지남 (│ → ┼ 등): 고정하지 않고 지금 다시 정함 (가라앉았다 새 모양으로 솟음)
    if ((TILE_EDGES[prev.wfc.tile[c]] & need[c]) !== need[c]) { touch[c] = last[c]; continue; }
    fixed.push([c, prev.wfc.tile[c], prev.tDec[c]]);
  }
  const base = { cols: A.cols, rows: A.rows, weights: W.weights, touch, need, plowEnd: spread, stepDt: W.stepDt, spreadDur: W.spreadDur, seed: W.seed };
  // 고정 칸과 못 맞추면 (획이 같은 칸을 여러 번 지나 ┼가 빽빽할 때 잦음): 변 많은 타일 먼저(greedy) → 방금 지난 칸 둘레 r칸 고정 풀기 (r = 1 → 2 → 3)
  //   → 고정 없이 greedy → 처음 방식 (드묾). 시도 수를 적게: 막힌 고정은 오래 시도해도 거의 안 풀림
  const focus = [];
  for (const sk of strokes) for (const e of sk.ev) if (e.t >= tau - 1e-6) focus.push(e.c);
  const ring = (r) => {
    const fx = [];
    for (const f of fixed) {
      const i = f[0] % A.cols, j = (f[0] / A.cols) | 0;
      if (focus.some((c) => Math.max(Math.abs(c % A.cols - i), Math.abs(((c / A.cols) | 0) - j)) <= r)) touch[f[0]] = Math.min(touch[f[0]], tau);
      else fx.push(f);
    }
    return fx;
  };
  const tries = [
    () => ({ fixed, maxTries: 8 }),
    () => ({ fixed, maxTries: 1, greedy: true }),
    ...[1, 2, 3].map((r) => () => (focus.length ? { fixed: ring(r), maxTries: 8 } : null)),
    () => ({ maxTries: 1, greedy: true }),
    () => ({}),
  ];
  let wfc = null;
  for (const tr of tries) {
    const o = tr();
    if (!o) continue;
    try { wfc = solveWFC({ ...base, start: tau, ...o }); break; } catch { /* 다음 방법 */ }
  }
  if (!wfc) wfc = solveWFC({ ...base, start: tau, need: null, maxTries: 1, greedy: true });   // 늘 풀림 (전부 ┼)
  const tDec = Float32Array.from(wfc.tDecide, (t) => (t >= NEVER ? NEVER : Math.max(t, 0.02)));
  return { wfc, tDec, end: spread };
}
/** 12월 착지용 곧은 획 ([axis 'c' 열 | 'r' 줄, idx, dir ±1], t0부터 draw.speed m/s로 끝에서 끝까지 + over) */
function presetStroke(S, [axis, idx, dir], t0) {
  const A = S.area, D = S.draw, col = axis === 'c';
  const fixed = (col ? A.x0 : A.z0) + (idx + 0.5) * A.cell;
  const lo = (col ? A.z0 : A.x0) - D.over, hi = (col ? A.z0 + A.rows * A.cell : A.x0 + A.cols * A.cell) + D.over;
  const a = dir > 0 ? lo : hi, b = dir > 0 ? hi : lo;
  const P = (u) => (col ? [fixed, u] : [u, fixed]);
  const sk = newStroke(S, ...P(a), t0);
  const K = Math.ceil(Math.abs(b - a) / (A.cell * 0.5));
  for (let k = 1; k <= K; k++) { const u = lerp(a, b, k / K); strokeTo(S, sk, ...P(u), t0 + Math.abs(u - a) / D.speed); }
  strokeEnd(S, sk, sk.ts[sk.ts.length - 1]);
  return sk;
}

/** 12월 착지용 11월 끝 무늬: 11월을 끝까지 그었으면 그 무늬, 아니면 draw.preset 곧은 획을 차례로 그은 무늬 (시드 고정 = 늘 같음) */
export function furrowPlan(S) {
  if (lastPlan) return lastPlan;
  const strokes = [];
  let t = 0;
  for (const L of S.draw.preset) { const sk = presetStroke(S, L, t); strokes.push(sk); t = sk.t1; }
  return solvePlan(S, strokes, { final: true, end: t });
}

/**
 * 고랑 타일을 새 풀이로 고침 (칸이 정해질 때마다 — 메시·재질·지오메트리는 그대로).
 * 바뀐 칸(타일·결정 시각)과 그 이웃(aNb)만 정점 attribute를 다시 쓰고 그 범위만 올림 — 칸 300개 × 169 정점을 매번 다시 만들지 않게. prev null = 전부
 */
function setTiles(tiles, S, prev, plan, N, tau = 0) {
  const A = S.area, n = A.cols * A.rows, nv = (S.tile.seg + 1) ** 2, MT = S.tile.morph;
  // 배치 10 (사용자 2026-12-12 "한번에 바꾸지 말고 서서히"): 보이는 칸(vis ≤ tau)은 다시 정해져도 사라지지 않음 —
  //   보이는 시각을 그대로 두고 능선·흙덩이만 옛 모양 → 새 모양으로 morph s 동안 바뀜 (aMorph = 옛 능선 · 옛 흙덩이 · 바뀌기 시작한 시각)
  const vis = tiles.userData.vis, was = Float32Array.from(vis);
  for (let c = 0; c < n; c++) vis[c] = prev && was[c] <= tau ? was[c] : plan.tDec[c];
  const geo = tiles.geometry, o = { ...tileOpts(S, null, plan, N), tDec: vis };
  const arr = { pos: geo.getAttribute('position').array };
  const attrs = ['aRidge', 'aClod', 'aCell', 'aNb', 'aMorph'].map((k) => geo.getAttribute(k));
  [arr.aRidge, arr.aClod, arr.aCell, arr.aNb, arr.aMorph] = attrs.map((at) => at.array);
  if (!prev) arr.aMorph.fill(-NEVER);
  const dirty = new Uint8Array(n), morph = new Uint8Array(n);
  for (let c = 0; c < n; c++) {
    if (prev && prev.wfc.tile[c] === plan.wfc.tile[c] && was[c] === vis[c]) continue;
    dirty[c] = 1;
    if (prev && was[c] <= tau && prev.wfc.tile[c] !== plan.wfc.tile[c]) morph[c] = 1;
    for (let di = 0; di < 4; di++) { const q = plan.wfc.nb(c, di); if (q >= 0) dirty[q] = 1; }
  }
  for (const at of attrs) at.clearUpdateRanges();
  for (let c = 0; c < n; c++) {
    if (!dirty[c]) continue;
    let e = c;
    while (e + 1 < n && dirty[e + 1]) e++;
    for (let q = c; q <= e; q++) {
      if (!morph[q]) { fillTileCell(o, arr, q); continue; }
      const p0 = q * nv, oldR = new Float32Array(nv), oldC = new Float32Array(nv);
      for (let v = 0; v < nv; v++) {          // 지금 보이는 모양 (morph 중이면 그 중간)
        const p = p0 + v, k = smooth(arr.aMorph[p * 3 + 2], arr.aMorph[p * 3 + 2] + MT, tau);
        oldR[v] = lerp(arr.aMorph[p * 3], arr.aRidge[p], k); oldC[v] = lerp(arr.aMorph[p * 3 + 1], arr.aClod[p], k);
      }
      fillTileCell(o, arr, q);
      for (let v = 0; v < nv; v++) { const p = p0 + v; arr.aMorph[p * 3] = oldR[v]; arr.aMorph[p * 3 + 1] = oldC[v]; arr.aMorph[p * 3 + 2] = tau; }
    }
    for (const at of attrs) at.addUpdateRange(c * nv * at.itemSize, (e - c + 1) * nv * at.itemSize);
    c = e;
  }
  for (const at of attrs) at.needsUpdate = true;
}

/** 땅 위 빛 띠 (획 하나, 정점 2 × (seg + 1)): aS = 그 점을 그은 시각, uHead = 지금 → 방금 지난 자리가 밝고 uFade s 동안 식음. 위치는 무대가 placeTrail로 */
function lightStrip(THREE, seg, o) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((seg + 1) * 2 * 3), aS = new Float32Array((seg + 1) * 2).fill(-1e6), aX = new Float32Array((seg + 1) * 2), idx = [];
  for (let k = 0; k <= seg; k++) {
    for (let e = 0; e < 2; e++) { aS[k * 2 + e] = k / seg; aX[k * 2 + e] = e ? 1 : -1; }
    if (k < seg) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aX', new THREE.BufferAttribute(aX, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: o.opacity }, uHead: { value: 0 }, uTip: { value: o.tip ?? 0 }, uFade: { value: o.fade ?? 1 } },
    vertexShader: /* glsl */`
      attribute float aS; attribute float aX; varying float vS; varying float vX;
      void main() { vS = aS; vX = aX; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity, uHead, uTip, uFade; varying float vS; varying float vX;
      void main() {
        float age = max(uHead - vS, 0.0);
        float a = uOpacity * (1.0 - smoothstep(0.35, 1.0, abs(vX)));
        a *= exp(-age / uFade) * (1.0 + uTip * exp(-age * 10.0));   // 방금 지난 자리 = 날 끝처럼 밝게 → 식음
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(geo, mat);
  m.visible = false;
  m.frustumCulled = false;
  m.raycast = () => {};
  m.renderOrder = 2;
  return m;
}

/** 고랑 타일 메시 (입체 흙 둔덕 1개). 재질 유니폼 = mesh.material.userData.u (uTau = 타임라인, uSnow = 12월 착지 눈 덮임 0 → 1) */
export function furrowTiles(THREE, S, land, plan, N = createNoise(1101)) {
  const tiles = new THREE.Mesh(tileGeometry(THREE, tileOpts(S, land, plan, N)), tileMaterial(THREE, S.tile));
  tiles.name = 'm11_furrow_tiles';
  tiles.userData.vis = Float32Array.from(plan.tDec);   // 칸이 보이기 시작한 시각 (setTiles — 다시 정해져도 보이는 칸은 그대로)
  tiles.receiveShadow = true;
  // 배치 7 b2: 그림자 = 같은 정점 코드의 깊이 재질 (솟는 능선이 달빛 그림자를 드리움). 장면 추적기가 못 봄 → 무대가 st.tracker.track
  tiles.customDepthMaterial = tiles.material.userData.depth;
  tiles.castShadow = true;
  tiles.frustumCulled = false;
  tiles.raycast = () => {};
  return tiles;
}

/** 시든 옛 밭 땅색 (land tint 고리 — 짚·흙·서리, 옛 이랑 결): (x, z, color, 밭 마스크 k) — 12월 착지 땅색도 이걸로 */
export function oldFieldTint(THREE, S, N = createNoise(1101)) {
  const O = S.old, z0 = S.area.z0 + S.area.cell * 0.5;
  const cSoil = new THREE.Color(O.soil), cStraw = new THREE.Color(O.straw), cFrost = new THREE.Color(O.frost), cTmp = new THREE.Color();
  return (x, z, c, k) => {
    if (k <= 0.001) return;
    const ridge = 0.5 + 0.5 * Math.cos((2 * Math.PI * (z - z0)) / O.ridgeSpacing);
    cTmp.copy(cSoil).lerp(cStraw, 0.25 + 0.5 * ridge * (0.6 + 0.4 * N.noise2(x * 0.4 + 9, z * 0.4)));
    cTmp.lerp(cFrost, O.frostAmt * smooth(-0.3, 0.7, N.noise2(x * 1.7 - 3, z * 1.7 + 5) + 0.3 * ridge));
    c.lerp(cTmp, k * O.mix);
  };
}

// ---------- 빛 섞기 (이전 달 빛 → 이 달 — buildStage intro는 하늘·안개 색·땅색만 섞음) ----------
/** 그 달 무대 빛 값 = stages/_stage.js createLights와 같은 식 (o = createLights opts, ground = 반구 아래색 원본) */
export function lightState(ctx, month, o = {}, ground = '#6A5A44') {
  const { THREE } = ctx;
  const p = skyPalette(month);
  const L = { ...ctx.config.stage.light, ...(o.light || {}) };
  const elev = THREE.MathUtils.degToRad(Math.max(o.sunElev ?? p.sunElev, ctx.config.sky.lightMinElev));
  const az = o.sunAzimuth ?? L.keyAz ?? -0.7;
  const rimAz = o.rimAzimuth ?? (o.sunAzimuth != null ? o.sunAzimuth : (L.rimAz ?? -0.7));
  const inten = Math.max(o.intensity ?? p.sunIntensity, 0.08);
  const white = new THREE.Color(0xffffff), horC = new THREE.Color(p.horizon);
  const topC = new THREE.Color(p.top).lerp(new THREE.Color(p.mid), 0.5);
  return {
    hemiColor: topC.lerp(white, 0.25), hemiGround: new THREE.Color(ground).multiplyScalar(0.5), hemi: L.hemi,
    keyColor: white.clone().lerp(horC, 0.3), key: L.key * inten,
    keyDir: new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).normalize(),
    rimColor: horC.clone().lerp(white, 0.3), rim: L.rim,
    rimDir: new THREE.Vector3(-Math.sin(rimAz), 0.4, -Math.cos(rimAz)).normalize(),
  };
}
/** 지금 무대 빛 값 (lightState와 같은 모양) */
export function lightsNow({ hemi, key, rim }) {
  return {
    hemiColor: hemi.color.clone(), hemiGround: hemi.groundColor.clone(), hemi: hemi.intensity,
    keyColor: key.color.clone(), key: key.intensity, keyDir: key.position.clone().normalize(),
    rimColor: rim.color.clone(), rim: rim.intensity, rimDir: rim.position.clone().normalize(),
  };
}
/** a → b를 k로 섞어 무대 빛에 씀 (빛 거리 = 지금 그대로) */
export function lightsMix({ hemi, key, rim }, a, b, k) {
  const kd = key.position.length(), rd = rim.position.length();
  hemi.color.copy(a.hemiColor).lerp(b.hemiColor, k);
  hemi.groundColor.copy(a.hemiGround).lerp(b.hemiGround, k);
  hemi.intensity = lerp(a.hemi, b.hemi, k);
  key.color.copy(a.keyColor).lerp(b.keyColor, k);
  key.intensity = lerp(a.key, b.key, k);
  key.position.copy(a.keyDir).lerp(b.keyDir, k).normalize().multiplyScalar(kd);
  rim.color.copy(a.rimColor).lerp(b.rimColor, k);
  rim.intensity = lerp(a.rim, b.rim, k);
  rim.position.copy(a.rimDir).lerp(b.rimDir, k).normalize().multiplyScalar(rd);
}

/**
 * 하늘 돔 3색·안개 색·배경: 이전 달 → 이 달을 무대의 단계 곡선 k로 (피드백 3라운드 — 공용 intro가 intro.k 하나로 섞은 값을 같은 프레임에 덮어씀,
 * 공용 파일 수정 없음). 이전 달 색 = 만들 때 돔에 있는 색(공용 intro가 k 0으로 칠해 둠), 이 달 = skyColors(sky, pastel) — 공용 createIntro와 같은 식.
 * buildStage 바로 뒤에 부를 것. 12월이 import해서 씀
 */
export function skyMixer(ctx, scene, sky, pastel) {
  const U = scene.getObjectByName('stage_sky')?.material.uniforms;
  if (!U) return () => {};
  const C0 = { top: U.uTop.value.clone(), mid: U.uMid.value.clone(), horizon: U.uHor.value.clone() };
  const C1 = skyColors(ctx, sky, pastel);
  return (k) => {
    U.uTop.value.copy(C0.top).lerp(C1.top, k);
    U.uMid.value.copy(C0.mid).lerp(C1.mid, k);
    U.uHor.value.copy(C0.horizon).lerp(C1.horizon, k);
    U.uBelow.value.copy(U.uHor.value);
    scene.fog?.color.copy(U.uHor.value);
    if (scene.background?.isColor) scene.background.copy(U.uHor.value);
  };
}

/** 10월 작업대 서리 덮임 (복제 재질에 덧붙임): U.uFrost 0 → 1 = 윗면부터 월드 좌표 값 노이즈 조각으로 서리색이 번짐 */
function frostPatch(mat, U) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vFrW;\nvarying float vFrUp;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFrUp = normalize(mat3(modelMatrix) * objectNormal).y;')
      .replace('#include <project_vertex>', 'vFrW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
    sh.fragmentShader = /* glsl */`
      uniform float uFrost, uFrostAmt, uFrostNoise; uniform vec3 uFrostCol;
      varying vec3 vFrW; varying float vFrUp;
      float m11fh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float m11fn(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(m11fh(i), m11fh(i + vec3(1, 0, 0)), f.x), mix(m11fh(i + vec3(0, 1, 0)), m11fh(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(m11fh(i + vec3(0, 0, 1)), m11fh(i + vec3(1, 0, 1)), f.x), mix(m11fh(i + vec3(0, 1, 1)), m11fh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
    ` + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`
      #include <color_fragment>
      float m11fr = uFrost * 1.25 * (0.55 + 0.45 * smoothstep(-0.3, 0.8, vFrUp));     // 윗면이 먼저
      float m11fv = 0.65 * m11fn(vFrW * uFrostNoise) + 0.35 * m11fn(vFrW * uFrostNoise * 3.3 + 7.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, uFrostCol, uFrostAmt * smoothstep(m11fv - 0.12, m11fv + 0.12, m11fr));`);
  };
  mat.customProgramCacheKey = () => 'm11-bench-frost';
  return mat;
}

/**
 * 떨어지는 단풍 잎 (Points 1개, GPU): 잎마다 떨어지는 시각 aD.x(s) · 땅에 닿기까지 aD.y(s) · 땅 높이 aD.z · 난수 aD.w, 속도 aV(바람 + 낙하).
 * uT(변화 시각 s)가 지나면 덮개에서 떨어져 나풀거리며 쓸려 가다 땅에 앉음(그 자리에서 멈춤) → uCover(서리)가 오르면 서리색으로 덮이며 납작해짐.
 * 빛을 받지 않는 재질이라 밝기 uLight(노을 → 밤)를 곱함, 안개는 손으로 (선형, scene.fog와 같은 값)
 */
function fallingLeaves(THREE, d, LU) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
  geo.setAttribute('aD', new THREE.Float32BufferAttribute(d.aD, 4));
  geo.setAttribute('aV', new THREE.Float32BufferAttribute(d.aV, 3));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(d.aCol, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: LU,
    vertexShader: /* glsl */`
      attribute vec4 aD; attribute vec3 aV; attribute vec3 aCol;
      uniform float uT, uScale, uLight, uCover, uFlutter, uFogNear, uFogFar;
      uniform vec2 uSize; uniform vec3 uCoverCol;
      varying vec3 vCol; varying float vRot; varying float vFog;
      void main() {
        float s = uT - aD.x;
        float sc = clamp(s, 0.0, aD.y);
        float ph = aD.w * 6.2831;
        float landed = step(aD.y, s);
        vec3 p = position + aV * sc + vec3(sin(sc * 2.7 + ph), 0.0, cos(sc * 2.1 + ph * 1.3) * 0.6) * uFlutter * min(sc, 1.0);
        p.y = max(p.y, aD.z);
        vRot = ph + sc * (2.0 + fract(aD.w * 13.0) * 3.0);
        vCol = mix(aCol, uCoverCol, uCover * landed) * uLight;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float depth = -mv.z;
        vFog = clamp((depth - uFogNear) / max(uFogFar - uFogNear, 1e-3), 0.0, 1.0);
        float sz = mix(uSize.x, uSize.y, fract(aD.w * 7.3)) * mix(1.0, 0.7 * (1.0 - uCover), landed);
        gl_PointSize = s < 0.0 || sz <= 0.001 ? 0.0 : min(sz * uScale / max(depth, 0.3), 40.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uFogCol;
      varying vec3 vCol; varying float vRot; varying float vFog;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot);
        q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        if ((q.x * q.x) / 0.25 + (q.y * q.y) / 0.0576 > 1.0) discard;       // 잎 = 납작한 타원 (돌며 떨어짐)
        gl_FragColor = vec4(mix(vCol, uFogCol, vFog), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'm11_falling_leaves';
  pts.frustumCulled = false;
  pts.raycast = () => {};
  return pts;
}

// =====================================================================================
// 주 알고리즘: Wave Function Collapse (#42) — works/m11.js solveWFC (이웃 = 직사각 칸, N = 먼 쪽 j − 1)
// =====================================================================================
/**
 * 칸마다 남은 타일 후보 = 8비트 마스크. 이웃 변 고랑 유무가 같아야 함(인접 제약) → 결정할 때마다 AC-3 전파.
 * 고르는 칸 = 가중치 Shannon 엔트로피가 가장 낮은 칸 — 쟁기가 끝나기 전에는 쟁기가 지나간 칸만 후보.
 * 모순이면 다음 시드로 다시(결정적). 결과 = 칸마다 타일·결정 시각·순서.
 */
function solveWFC({ cols, rows, weights, touch, plowEnd, stepDt, spreadDur, seed, need = null, fixed = [], start = 0, maxTries = 400, greedy = false }) {
  const n = cols * rows;
  const T = TILE_EDGES.length;
  const FULL = (1 << T) - 1;
  const DIRS = [1, 2, 4, 8];
  const OPP = [4, 8, 1, 2];
  const EDGE_N = TILE_EDGES.map((e) => DIRS.filter((d) => e & d).length);
  const allow = DIRS.map((d, di) => {
    const arr = new Uint16Array(1 << T);
    for (let m = 1; m < (1 << T); m++) {
      let out = 0;
      for (let a = 0; a < T; a++) {
        if (!(m & (1 << a))) continue;
        const ea = (TILE_EDGES[a] & d) ? 1 : 0;
        for (let b = 0; b < T; b++) if (((TILE_EDGES[b] & OPP[di]) ? 1 : 0) === ea) out |= 1 << b;
      }
      arr[m] = out;
    }
    return arr;
  });
  const H = new Float64Array(1 << T);
  for (let m = 1; m < (1 << T); m++) {
    let sw = 0, swl = 0;
    for (let a = 0; a < T; a++) if (m & (1 << a)) { sw += weights[a]; swl += weights[a] * Math.log(weights[a]); }
    H[m] = Math.log(sw) - swl / sw;
  }
  const nb = (c, di) => {
    const i = c % cols, j = (c / cols) | 0;
    if (di === 0) return j > 0 ? c - cols : -1;          // N 먼 쪽
    if (di === 1) return i + 1 < cols ? c + 1 : -1;      // E
    if (di === 2) return j + 1 < rows ? c + cols : -1;   // S 관람자 쪽
    return i > 0 ? c - 1 : -1;                           // W
  };
  const touchSorted = [...touch].filter((v) => v < Infinity).sort((a, b) => a - b);
  // 배치 8: 그은 줄 칸 = 그 줄 방향 고랑 변을 가진 타일만 (열 → 직선 N-S·교차, 줄 → 직선 E-W·교차)
  const needMask = new Uint16Array(n).fill(FULL);
  if (need) for (let c = 0; c < n; c++) {
    if (!need[c]) continue;
    let m = 0;
    for (let a = 0; a < T; a++) if ((TILE_EDGES[a] & need[c]) === need[c]) m |= 1 << a;
    needMask[c] = m;
  }
  for (let attempt = 0; attempt < maxTries; attempt++) {
    const rand = mulberry32(seed + attempt * 7919);
    const opt = Uint16Array.from(needMask);
    const tile = new Int8Array(n).fill(-1);
    const tDecide = new Float64Array(n).fill(NEVER);
    const order = new Int32Array(n).fill(-1);
    const noise = Float64Array.from({ length: n }, () => rand() * 1e-3);
    let t = start, k = 0, spreadDt = 0, ok = true;
    const propagate = (start) => {
      const stack = [start];
      while (stack.length) {
        const c = stack.pop();
        for (let di = 0; di < 4; di++) {
          const m = nb(c, di);
          if (m < 0 || tile[m] >= 0) continue;
          const nm = opt[m] & allow[di][opt[c]];
          if (nm === opt[m]) continue;
          if (nm === 0) return false;
          opt[m] = nm;
          stack.push(m);
        }
      }
      return true;
    };
    // 그은 줄 제약 · 이미 보이는 칸(fixed)을 먼저 놓고 퍼뜨림
    for (let c = 0; c < n && ok; c++) if (needMask[c] !== FULL && !propagate(c)) ok = false;
    for (const [c, tl, tt] of fixed) {
      if (!ok) break;
      if (!(opt[c] & (1 << tl))) { ok = false; break; }
      opt[c] = 1 << tl; tile[c] = tl; tDecide[c] = tt; order[c] = k++;
      if (!propagate(c)) ok = false;
    }
    if (!ok) break;                                    // 여기까지는 난수와 무관 → 다른 시도도 똑같이 막힘
    while (k < n) {
      const all = t >= plowEnd;
      if (all && spreadDt === 0) spreadDt = spreadDur / Math.max(1, n - k);
      let best = -1, bh = Infinity;
      for (let c = 0; c < n; c++) {
        if (tile[c] >= 0 || (!all && !(touch[c] <= t))) continue;
        const h = H[opt[c]] + noise[c];
        if (h < bh) { bh = h; best = c; }
      }
      if (best < 0) {
        const next = touchSorted.find((v) => v > t);
        if (next === undefined && plowEnd >= NEVER) break;   // 배치 8: 아직 다 안 그음 → 안 지난 칸은 정하지 않음 (칸이 많아 매번 다 풀면 느림 · 막힐 때 헛시도)
        t = next !== undefined && next < plowEnd ? next : plowEnd;
        continue;
      }
      const m = opt[best];
      let pick = 0;
      if (greedy) {   // 배치 8 마지막 수단: 고랑 변이 가장 많은 타일 (┼ 쪽) — 이웃에 변을 맞춰 줄 여지가 가장 커서 거의 안 막힘
        let be = -1;
        for (let a = 0; a < T; a++) {
          if (!(m & (1 << a))) continue;
          const e = EDGE_N[a] + weights[a] * 1e-3;
          if (e > be) { be = e; pick = a; }
        }
      } else {
        let sw = 0;
        for (let a = 0; a < T; a++) if (m & (1 << a)) sw += weights[a];
        let r = rand() * sw;
        for (let a = 0; a < T; a++) {
          if (!(m & (1 << a))) continue;
          pick = a;
          r -= weights[a];
          if (r <= 0) break;
        }
      }
      const snap = opt.slice();
      opt[best] = 1 << pick;
      tile[best] = pick;
      tDecide[best] = t;
      order[best] = k++;
      if (!propagate(best)) {
        // 배치 8: 막히면 처음부터 다시 대신 그 칸에서 그 타일만 빼고 다시 고름 (칸이 많아 처음부터 = 수백 번 헛시도)
        opt.set(snap);
        tile[best] = -1; tDecide[best] = NEVER; order[best] = -1; k--;
        opt[best] &= ~(1 << pick);
        if (!opt[best] || !propagate(best)) { ok = false; break; }
        continue;
      }
      t += all ? spreadDt : stepDt;
    }
    if (ok) { for (let c = 0; c < n; c++) if (tile[c] < 0) tile[c] = 0; return { tile, tDecide, order, end: t, attempt, nb }; }   // 안 정한 칸 = 빈 칸 · NEVER
  }
  throw new Error('m11 WFC: no solution');
}

// =====================================================================================
// 고랑 타일 둔덕: 칸마다 seg × seg 격자, 정점에 (옛 땅 높이 · 능선 높이 · 흙덩이 · 칸 안 uv · 결정 시각 · 이웃 4칸 결정 시각)
// =====================================================================================
/** 칸 안 uv(u: W 0 → E 1, v: S 0 → N 1)에서 고랑 가운데선까지 거리 (변 가운데를 지나는 직선·사분원 — 변에서는 모두 |u − 0.5|) */
function furrowDist(m, u, v) {
  const arc = (cx, cy) => Math.abs(Math.hypot(u - cx, v - cy) - 0.5);
  switch (m) {
    case 5: return Math.abs(u - 0.5);
    case 10: return Math.abs(v - 0.5);
    case 15: return Math.min(Math.abs(u - 0.5), Math.abs(v - 0.5));
    case 3: return arc(1, 1);
    case 6: return arc(1, 0);
    case 12: return arc(0, 0);
    case 9: return arc(0, 1);
    default: return 1e3;
  }
}

function tileOpts(S, land, plan, N) {
  const A = S.area;
  return { TL: S.tile, COLS: A.cols, ROWS: A.rows, CELL: A.cell, AX0: A.x0, AZ1: A.z0 + A.rows * A.cell, land, wfc: plan.wfc, tDec: plan.tDec, N };
}
/** 칸 c의 정점 (seg + 1)² 개: 타일 능선·흙덩이·결정 시각·이웃 결정 시각 (위치·땅 높이·uv는 그대로) */
function fillTileCell(o, arr, c) {
  const { TL, wfc, tDec, N } = o;
  const nv = (TL.seg + 1) ** 2, m = TILE_EDGES[wfc.tile[c]];
  const nbT = [0, 1, 2, 3].map((di) => { const q = wfc.nb(c, di); return q < 0 ? NEVER : tDec[q]; });
  const rnd = ((c * 9301 + 49297) % 233280) / 233280;
  for (let p = c * nv, b = 0; b <= TL.seg; b++) {
    for (let a = 0; a <= TL.seg; a++, p++) {
      const x = arr.pos[p * 3], z = arr.pos[p * 3 + 2];
      const d = furrowDist(m, a / TL.seg, b / TL.seg);
      const ridge = d < TL.halfW ? Math.pow(1 - (d / TL.halfW) ** 2, TL.sharp) : 0;
      arr.aRidge[p] = ridge * TL.height;
      arr.aClod[p] = TL.clod * (0.55 + 0.45 * N.noise2(x * TL.clodScale, z * TL.clodScale)) * (0.6 + 0.4 * ridge);
      arr.aCell[p * 2] = tDec[c]; arr.aCell[p * 2 + 1] = rnd;
      arr.aNb.set(nbT, p * 4);
    }
  }
}
function tileGeometry(THREE, o) {
  const { TL, COLS, ROWS, CELL, AX0, AZ1, land } = o;
  const g = TL.seg, nv = (g + 1) * (g + 1);
  const total = COLS * ROWS * nv;
  const arr = {
    pos: new Float32Array(total * 3), aRidge: new Float32Array(total), aClod: new Float32Array(total),
    aCell: new Float32Array(total * 2), aNb: new Float32Array(total * 4),
    aMorph: new Float32Array(total * 3).fill(-NEVER),   // 옛 능선 · 옛 흙덩이 · 바뀐 시각 (−NEVER = 안 바뀜) — setTiles
  };
  const aBase = new Float32Array(total), aUV = new Float32Array(total * 2);
  const idx = [];
  let p = 0;
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const c = j * COLS + i, base = p;
      for (let b = 0; b <= g; b++) {
        for (let a = 0; a <= g; a++) {
          const u = a / g, v = b / g;
          const x = AX0 + (i + u) * CELL, z = AZ1 - (ROWS - 1 - j + v) * CELL;   // v 1 = N(먼 쪽, −Z)
          arr.pos[p * 3] = x; arr.pos[p * 3 + 1] = 0; arr.pos[p * 3 + 2] = z;
          aBase[p] = land.heightAt(x, z);
          aUV[p * 2] = u; aUV[p * 2 + 1] = v;
          p++;
        }
      }
      fillTileCell(o, arr, c);
      for (let b = 0; b < g; b++) {
        for (let a = 0; a < g; a++) {
          const k0 = base + b * (g + 1) + a, k1 = k0 + 1, k2 = k0 + g + 1, k3 = k2 + 1;
          idx.push(k0, k1, k2, k1, k3, k2);   // v가 −Z로 늘어남 → 위(+Y)에서 반시계
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  const dyn = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);   // 칸이 정해질 때마다 setTiles가 고침
  geo.setAttribute('position', new THREE.BufferAttribute(arr.pos, 3));
  geo.setAttribute('aBase', new THREE.BufferAttribute(aBase, 1));
  geo.setAttribute('aRidge', dyn(arr.aRidge, 1));
  geo.setAttribute('aClod', dyn(arr.aClod, 1));
  geo.setAttribute('aUV', new THREE.BufferAttribute(aUV, 2));
  geo.setAttribute('aCell', dyn(arr.aCell, 2));
  geo.setAttribute('aNb', dyn(arr.aNb, 4));
  geo.setAttribute('aMorph', dyn(arr.aMorph, 3));
  geo.setIndex(total > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 40);
  return geo;
}

/** 둔덕 재질: Standard(평면 음영 = 흙덩이 면) + 정점 셰이더가 결정 시각부터 easeOutBack으로 솟게, 결정 순간 따뜻한 빛 */
function tileMaterial(THREE, TL) {
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.96, metalness: 0, flatShading: true });
  const u = {
    uTau: { value: 0 },
    uRise: { value: TL.rise }, uLift: { value: TL.lift }, uCap: { value: TL.cap }, uRag: { value: TL.ragged }, uHeight: { value: TL.height },
    uSoil: { value: new THREE.Color(TL.soil) }, uRidgeCol: { value: new THREE.Color(TL.ridge) },
    uEmis: { value: new THREE.Color(TL.emissive) }, uFlash: { value: new THREE.Color(TL.flash) },
    uFlashDur: { value: TL.flashDur }, uFlashAmt: { value: TL.flashAmt },
    uDip: { value: TL.dip }, uOpen: { value: TL.open }, uMorph: { value: TL.morph }, uFlashAtk: { value: TL.flashAttack },
    // 12월 착지(= 11월 끝 고랑)에서 눈이 덮음: 0 = 그대로(11월) → 골부터 하얗게, 능선이 낮아져 땅 아래로 (피드백 2라운드)
    uSnow: { value: 0 }, uSnowCol: { value: new THREE.Color('#FFFFFF') }, uSnowGlow: { value: new THREE.Color(0x000000) },
  };
  mat.userData.u = u;
  // 정점 코드 = 본 재질 + 그림자 깊이 재질(배치 7 b2 — 타일이 그림자를 드리움)이 같이 씀
  const vHead = /* glsl */`
      attribute float aBase; attribute float aRidge; attribute float aClod;
      attribute vec2 aUV; attribute vec2 aCell; attribute vec4 aNb; attribute vec3 aMorph;
      uniform float uTau, uRise, uLift, uCap, uSnow, uDip, uOpen, uMorph;
      varying vec2 vUV; varying vec2 vXZ; varying float vSince; varying float vRidgeK; varying vec4 vDEdge;
      flat varying vec4 vOpen;
    `;
  const vBody = /* glsl */`
        #include <begin_vertex>
        float since = uTau - aCell.x;
        float kr = clamp(since / uRise, 0.0, 1.0);
        float bk = kr - 1.0;
        float rise = since < 0.0 ? 0.0 : 1.0 + 2.70158 * bk * bk * bk + 1.70158 * bk * bk;   // easeOutBack
        vec4 open = smoothstep(aNb, aNb + vec4(uOpen), vec4(uTau));   // 1 = 그 변 이웃이 이미 정해짐 (배치 10: uOpen s 동안 서서히 이어짐)
        vec4 dEdge = vec4(1.0 - aUV.y, 1.0 - aUV.x, aUV.y, aUV.x);   // N E S W 변까지 (칸 비율)
        vec4 cap = mix(smoothstep(vec4(0.0), vec4(uCap), dEdge), vec4(1.0), open);
        float capK = cap.x * cap.y * cap.z * cap.w;
        float mk = smoothstep(aMorph.z, aMorph.z + uMorph, uTau);   // 다시 정해진 칸: 옛 모양 → 새 모양
        float ridge = mix(aMorph.x, aRidge, mk), clod = mix(aMorph.y, aClod, mk);
        float up = smoothstep(0.0, uRise * 0.5, since);              // 바닥도 땅 밑 uDip m에서 올라옴 (한 번에 생기지 않게)
        transformed.y = since < 0.0 ? aBase - 1.0 : aBase - uDip + (uLift + uDip) * up + (clod + ridge * capK) * rise;
        transformed.y = mix(transformed.y, aBase - 0.04, smoothstep(0.35, 1.0, uSnow));
        vUV = aUV; vXZ = position.xz; vSince = since; vRidgeK = ridge * capK * min(rise, 1.0); vDEdge = dEdge; vOpen = open;`;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = vHead + sh.vertexShader.replace('#include <begin_vertex>', vBody);
  };
  depth.customProgramCacheKey = () => 'm11-tiles-depth';
  mat.userData.depth = depth;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = vHead + sh.vertexShader.replace('#include <begin_vertex>', vBody);
    sh.fragmentShader = /* glsl */`
      uniform float uRag, uHeight, uFlashDur, uFlashAmt, uSnow, uFlashAtk;
      uniform vec3 uSoil, uRidgeCol, uEmis, uFlash, uSnowCol, uSnowGlow;
      varying vec2 vUV; varying vec2 vXZ; varying float vSince; varying float vRidgeK; varying vec4 vDEdge;
      flat varying vec4 vOpen;
      float m11h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float m11n(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(m11h(i), m11h(i + vec2(1, 0)), f.x), mix(m11h(i + vec2(0, 1)), m11h(i + vec2(1, 1)), f.x), f.y);
      }
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        if (vSince < 0.0) discard;
        // 아직 안 정해진 이웃 쪽 가장자리 = 들쭉날쭉 (흙이 그쪽으로 아직 덜 넘어감 — 격자 선이 생기지 않게)
        float rag = uRag * (0.25 + 0.75 * m11n(vXZ * 3.1));
        vec4 cut = (1.0 - vOpen) * step(vDEdge, vec4(rag) * (1.0 - vOpen));   // 이웃이 정해지면 들쭉날쭉이 서서히 메워짐
        if (cut.x + cut.y + cut.z + cut.w > 0.0) discard;
        float rk = clamp(vRidgeK / uHeight, 0.0, 1.0);
        vec3 soil = mix(uSoil, uRidgeCol, smoothstep(0.15, 0.95, rk));
        soil *= 0.85 + 0.3 * m11n(vXZ * 6.0);
        float m11sw = smoothstep(0.2, 0.6, uSnow * 1.4 - rk * 0.7 + 0.25 * (m11n(vXZ * 2.3) - 0.5));   // 골부터 눈
        diffuseColor.rgb = mix(soil, uSnowCol, m11sw);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += (uEmis + uFlash * uFlashAmt * exp(-max(vSince, 0.0) / uFlashDur) * clamp(vSince / uFlashAtk, 0.0, 1.0) * (0.4 + 0.6 * rk)) * (1.0 - m11sw) + uSnowGlow * m11sw;`);
  };
  mat.customProgramCacheKey = () => 'm11-tiles';
  return mat;
}

// =====================================================================================
// 보조 Voronoi (효과): 작물 하나의 3D Voronoi 조각 — works/m11.js shardGeometries · shardMaterial
// =====================================================================================
function shardGeometries(THREE, root, K, rand) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const parts = meshes.map((m) => {
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    return { name: m.name, material: m.material, geo };
  });
  const cents = [];
  for (const part of parts) {
    const p = part.geo.attributes.position;
    for (let t = 0; t < p.count / 3; t++) {
      cents.push([0, 1, 2].map((ax) => (p.getComponent(t * 3, ax) + p.getComponent(t * 3 + 1, ax) + p.getComponent(t * 3 + 2, ax)) / 3));
    }
  }
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const seeds = [cents[Math.floor(rand() * cents.length)]];
  const minD = cents.map((c) => d2(c, seeds[0]));
  while (seeds.length < K) {   // 가장 먼 점 고르기 (조각이 작물 전체에 고르게)
    let bi = 0;
    for (let i = 1; i < cents.length; i++) if (minD[i] > minD[bi]) bi = i;
    seeds.push(cents[bi]);
    for (let i = 0; i < cents.length; i++) minD[i] = Math.min(minD[i], d2(cents[i], cents[bi]));
  }
  const nearest = (c) => { let b = 0; for (let k = 1; k < seeds.length; k++) if (d2(c, seeds[k]) < d2(c, seeds[b])) b = k; return b; };
  const sum = seeds.map(() => [0, 0, 0, 0]);
  const ids = cents.map((c) => { const k = nearest(c); sum[k][0] += c[0]; sum[k][1] += c[1]; sum[k][2] += c[2]; sum[k][3] += 1; return k; });
  const center = sum.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [0, 0, 0]));
  let ti = 0;
  for (const part of parts) {
    const n = part.geo.attributes.position.count;
    const aShard = new Float32Array(n), aShardC = new Float32Array(n * 3);
    for (let t = 0; t < n / 3; t++, ti++) {
      const k = ids[ti];
      for (let v = 0; v < 3; v++) { aShard[t * 3 + v] = k; aShardC.set(center[k], (t * 3 + v) * 3); }
    }
    part.geo.setAttribute('aShard', new THREE.BufferAttribute(aShard, 1));
    part.geo.setAttribute('aShardC', new THREE.BufferAttribute(aShardC, 3));
  }
  return parts;
}

/** freshCol·freshAmt = 착지(10월 끝) 덜 시든 색과 섞는 양 — U.uFresh 1 → 0으로 시듦 (+ 조금 크고 꼿꼿 → 고개 숙임) */
function shardMaterial(src, U, freshCol, freshAmt, depth = null) {
  const mat = src.clone();
  const own = { uFreshCol: { value: freshCol }, uFreshAmt: { value: freshAmt } };
  // 정점 코드 = 본 재질 + 그림자 깊이 재질(배치 7 b2)이 같이 씀. 깊이 재질엔 beginnormal이 없어서 변수(sv)는 begin_vertex 앞에서
  const sHead = /* glsl */`
      attribute float aShard; attribute vec3 aShardC; attribute float aAt; attribute float aSeed; attribute float aLeft;
      uniform float uTau, uTime, uBreak, uLeftShare, uFadeAt, uFadeDur, uFresh, uTall, uUpright;
      uniform vec2 uToss;
      varying float vGlow;
      float m11h(float n) { return fract(sin(n) * 43758.5453123); }
      vec3 m11rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
    `;
  const sv = /* glsl */`
        float m11_sid = aSeed * 131.0 + aShard * 17.3;
        float m11_keep = aLeft * step(m11h(m11_sid + 0.7), uLeftShare);
        float m11_su = clamp((uTau - aAt - m11h(m11_sid + 5.3) * 0.18) / uBreak, 0.0, 1.0);
        float m11_se = m11_su * m11_su * (3.0 - 2.0 * m11_su);
        float m11_a1 = m11h(m11_sid + 1.7) * 6.28318;
        vec3 m11_sAxis = normalize(vec3(cos(m11_a1), (m11h(m11_sid + 2.9) - 0.5) * 0.6, sin(m11_a1)));
        vec2 m11_hz = aShardC.xz + vec2(cos(m11_a1 * 1.3), sin(m11_a1 * 1.3)) * 0.15;
        vec3 m11_outDir = vec3(m11_hz.x, 0.0, m11_hz.y) / max(length(m11_hz), 1e-4);
        float m11_sAng = m11_se * mix(0.9 + m11h(m11_sid + 4.1) * 1.8, 1.5, m11_keep);
        float m11_sink = smoothstep(0.3, 1.0, m11_su) * (1.0 - m11_keep);
        float m11_fade = m11_keep * smoothstep(uFadeAt, uFadeAt + uFadeDur, uTau);
        float m11_sScale = (1.0 - 0.55 * m11_sink) * (1.0 - m11_fade);
        vec3 m11_sOff = m11_outDir * m11_se * mix(0.25 * uToss.y, 0.6, m11_keep) + vec3(0.0, sin(m11_se * 3.14159) * uToss.x * (0.6 + 0.8 * m11h(m11_sid + 6.2)), 0.0)
                  - vec3(0.0, m11_sink * (aShardC.y + 0.6) + m11_keep * m11_se * max(aShardC.y - 0.06, 0.0) + m11_fade * 0.15, 0.0);
        float m11_settled = smoothstep(uBreak, uBreak + 0.6, uTau - aAt);
        float m11_sFlash = step(0.0001, m11_su) * (1.0 - smoothstep(0.0, 0.3, m11_su));
        float m11_tw = 0.5 + 0.5 * sin(uTime * (2.0 + m11h(m11_sid + 8.0) * 2.5) + m11_sid);
        vGlow = m11_sFlash * 0.6 + m11_keep * m11_settled * (0.1 + 0.35 * m11_tw) * (1.0 - m11_fade);`;
  const sp = /* glsl */`
        float m11_fh = clamp(transformed.y / 1.13, 0.0, 1.0);                 // 시들기 전 = 덜 숙이고 조금 큼
        transformed.x -= uFresh * uUpright * m11_fh * m11_fh;
        transformed.y *= 1.0 + uFresh * uTall;
        transformed = m11rot(transformed - aShardC, m11_sAxis, m11_sAng) * m11_sScale + aShardC + m11_sOff;`;
  if (depth) {
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, U);
      shader.vertexShader = sHead + shader.vertexShader.replace('#include <begin_vertex>', `${sv}
        #include <begin_vertex>${sp}`);
    };
    depth.customProgramCacheKey = () => 'm11-shard-depth';
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, own);
    shader.vertexShader = sHead + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>${sv}
        objectNormal = m11rot(objectNormal, m11_sAxis, m11_sAng);`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>${sp}`);
    shader.fragmentShader = /* glsl */`
      varying float vGlow;
      uniform vec3 uGlowCol;
      uniform vec3 uNightCol;
      uniform vec3 uFreshCol;
      uniform float uFresh, uFreshAmt;
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uFreshCol, uFresh * uFreshAmt);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        #include <emissivemap_fragment>
        totalEmissiveRadiance += uNightCol * (1.0 - uFresh) + uGlowCol * vGlow;`);
  };
  mat.customProgramCacheKey = () => 'm11-shard';
  return mat;
}

// =====================================================================================
// 작은 부품
// =====================================================================================
/**
 * 가산(또는 보통) 빛 점 Points — 정점 셰이더 body가 p(위치)·sz(크기 배율)·vI(세기)를 정함. aA·aB = 점마다 값 2개.
 * 크기 = size(m) × uScale / 깊이 (uScale = 화면 높이 / 2 / tan(fov/2), 무대가 매 프레임 넣음)
 */
function glowPoints(THREE, o) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(o.a, 1));
  geo.setAttribute('aB', new THREE.Float32BufferAttribute(o.b, 1));
  for (const [k, [arr, n]] of Object.entries(o.extra || {})) geo.setAttribute(k, new THREE.Float32BufferAttribute(arr, n));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...o.U, uSize: { value: o.size }, uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: o.opacity } },
    vertexShader: /* glsl */`
      attribute float aA; attribute float aB; ${o.head || ''}
      uniform float uTau, uTime, uBreak, uFadeAt, uFadeDur, uScale, uSize;
      varying float vI;
      void main() {
        vec3 p = position; float sz = 1.0; vI = 0.0;
        ${o.body}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = vI > 0.002 ? min(uSize * sz * uScale / max(-mv.z, 0.3), 48.0) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vI;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a *= a;
        gl_FragColor = vec4(uColor, a * vI * uOpacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: o.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.raycast = () => {};
  return pts;
}

function glowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
