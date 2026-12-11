// 툰 밴딩 (배치 7 A4 — 계획서 §3, §12-1 stage.toon). 재질을 MeshToon으로 갈아끼우지 않고
// three 조명 청크의 직사광 dotNL만 #ifdef YOF_TOON으로 계단지게 한다 → 무대 재질의 onBeforeCompile 패치 체인이 그대로 산다.
// 허브 재질은 define이 없으니 영향 없음. MeshBasic·ShaderMaterial은 조명 청크가 없어 대상 아님.
import * as THREE from 'three';

const LINE = 'vec3 irradiance = dotNL * directLight.color;';
const FN = /* glsl */`
#ifdef YOF_TOON
float yofToon( const in float x ) {
	float y = x * YOF_TOON_BANDS;
	float f = floor( y );
	float q = ( f + smoothstep( 0.5 - YOF_TOON_SOFT, 0.5 + YOF_TOON_SOFT, y - f ) ) / YOF_TOON_BANDS;
	return mix( q, x, YOF_TOON_KEEP );
}
#endif
`;

let patched = false;
/** ShaderChunk 한 번 고침 (물리·램버트·퐁 직사광). 이미 고쳤거나 three 청크 문구가 바뀌었으면 건너뜀 */
export function patchToonChunks() {
  if (patched) return true;
  const SC = THREE.ShaderChunk;
  const names = ['lights_physical_pars_fragment', 'lights_lambert_pars_fragment', 'lights_phong_pars_fragment'];
  let n = 0;
  for (const k of names) {
    if (!SC[k]?.includes(LINE)) continue;
    SC[k] = SC[k].replace(LINE, `#ifdef YOF_TOON\n\tdotNL = yofToon( dotNL );\n\t#endif\n\t${LINE}`);
    n++;
  }
  if (!n) { console.warn('[toon] three 조명 청크에서 dotNL 줄을 못 찾음 — 툰 끔'); return false; }
  SC.lights_pars_begin = FN + SC.lights_pars_begin;
  patched = true;
  return true;
}

const LIT = new Set(['MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial']);
const fmt = (v) => (Number.isInteger(v) ? `${v}.0` : String(v));

/** scene 안 조명 재질에 YOF_TOON define. opts = CONFIG.stage.toon { bands, soft, keep } · 이미 붙은 재질은 건너뜀 */
export function applyToon(scene, opts) {
  if (!opts || !patchToonChunks()) return 0;
  const D = { YOF_TOON: '', YOF_TOON_BANDS: fmt(opts.bands ?? 3), YOF_TOON_SOFT: fmt(opts.soft ?? 0.06), YOF_TOON_KEEP: fmt(opts.keep ?? 0.15) };
  let n = 0;
  const seen = new Set();
  scene.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(m) || !LIT.has(m.type) || m.userData.noToon) continue;
      seen.add(m);
      if (m.defines?.YOF_TOON !== undefined) continue;
      m.defines = { ...(m.defines || {}), ...D };
      m.needsUpdate = true;
      n++;
    }
  });
  return n;
}
