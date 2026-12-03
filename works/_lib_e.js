// wt-e 작품(9·10·11·12월) 공용 헬퍼. 계약 밖 전역 상태를 건드리지 않는다 — 전부 순수 함수/팩토리.
import * as THREE from 'three';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { const x = clamp01(k); return x * x * (3 - 2 * x); };
/** 프레임 독립 지수 감쇠: a → b, lambda = 1/s */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** 결정적 난수 (mulberry32) — 새로고침해도 같은 배치 */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 작품 로컬 z에서 부채꼴 반폭 (원점에서 뻗는 두 경계선 사이, 중심선 기준 직선 거리).
 * 로컬 +Z = 마당 쪽이므로 원점(마당 중심)은 로컬 (0, 0, R), R = 밭 중심 반지름.
 */
export function wedgeHalfWidth(sector, z, margin = 0) {
  const R = sector.center.length();
  return (R - z) * Math.tan(sector.span / 2) - margin;
}

/** 클릭 판정: down 위치를 기억해 두고 up에서 이동 거리가 px 이하이면 클릭 */
export function clickTracker(px) {
  let down = null;
  return {
    down(ev) { down = { x: ev.native.clientX, y: ev.native.clientY }; },
    /** up 이벤트 → 클릭이면 true */
    up(ev) {
      if (!down) return false;
      const d = Math.hypot(ev.native.clientX - down.x, ev.native.clientY - down.y);
      down = null;
      return d <= px;
    },
    reset() { down = null; },
  };
}

let glowTex = null;
/** 부드러운 원형 빛 텍스처 (스프라이트용, 공유 — dispose 하지 않는다) */
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** glb 안의 Mesh 목록 */
export function meshesOf(root) {
  const out = [];
  root.traverse((o) => { if (o.isMesh) out.push(o); });
  return out;
}

/**
 * glb(여러 재질 = 여러 Mesh)를 InstancedMesh 묶음으로. 각 Mesh의 로컬 변환을 유지한다.
 * returns { group, count, setMatrixAt(i, m), commit() }
 */
export function instancedFromGLB(root, count) {
  root.updateMatrixWorld(true);
  const group = new THREE.Group();
  const parts = meshesOf(root).map((m) => {
    const im = new THREE.InstancedMesh(m.geometry, m.material, count);
    im.castShadow = m.castShadow;
    im.receiveShadow = m.receiveShadow;
    im.name = m.name;
    im.frustumCulled = false;   // 인스턴스가 넓게 퍼짐
    group.add(im);
    return { im, local: m.matrixWorld.clone() };
  });
  const tmp = new THREE.Matrix4();
  return {
    group,
    count,
    setMatrixAt(i, m) {
      for (const p of parts) p.im.setMatrixAt(i, tmp.multiplyMatrices(m, p.local));
    },
    commit() { for (const p of parts) p.im.instanceMatrix.needsUpdate = true; },
  };
}

/** group 아래 geometry·material(+map) 해제. 공유 glow 텍스처는 남긴다 */
export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of mats) {
      if (m.map && m.map !== glowTex) m.map.dispose();
      m.dispose();
    }
  });
}
