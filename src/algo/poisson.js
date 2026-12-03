// 공용 Poisson Disk Sampling (배치 2 계약, design-works/algorithms.md #20 — Bridson) — 순수 함수, Three.js 의존 없음.
// 쓰는 곳: 풀·소품 배치(world) · m06 해바라기 무리 · m09 띄엄띄엄 심는 씨 · 그 밖 자유.
// 좌표는 2D (x, z). 영역 = 사각 bounds ∩ contains(x, z) (예: ctx.sector.contains).
import { mulberry32 } from './noise.js';

export class PoissonSampler {
  /**
   * @param {{ minDist: number, bounds: { minX: number, maxX: number, minZ: number, maxZ: number },
   *           contains?: (x: number, z: number) => boolean, seed?: number }} opts
   */
  constructor({ minDist, bounds, contains = () => true, seed = 1 }) {
    this.r = minDist;
    this.b = bounds;
    this.contains = contains;
    this.rand = mulberry32(seed);
    this.cell = minDist / Math.SQRT2;
    this.cols = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / this.cell));
    this.rows = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / this.cell));
    this.grid = new Int32Array(this.cols * this.rows).fill(-1);
    /** @type {number[]} 납작한 [x0, z0, x1, z1, …] */
    this.points = [];
  }

  get count() { return this.points.length / 2; }

  /** 이 자리가 영역 안이고 기존 점과 minDist 이상 떨어졌나 */
  fits(x, z) {
    const { b } = this;
    if (x < b.minX || x >= b.maxX || z < b.minZ || z >= b.maxZ || !this.contains(x, z)) return false;
    const cx = Math.floor((x - b.minX) / this.cell), cz = Math.floor((z - b.minZ) / this.cell);
    const r2 = this.r * this.r;
    for (let j = Math.max(0, cz - 2); j <= Math.min(this.rows - 1, cz + 2); j++) {
      for (let i = Math.max(0, cx - 2); i <= Math.min(this.cols - 1, cx + 2); i++) {
        const k = this.grid[j * this.cols + i];
        if (k < 0) continue;
        const dx = this.points[k * 2] - x, dz = this.points[k * 2 + 1] - z;
        if (dx * dx + dz * dz < r2) return false;
      }
    }
    return true;
  }

  /** 검사 없이 점 추가. 반환 = 점 번호 */
  add(x, z) {
    const n = this.count;
    this.points.push(x, z);
    const cx = Math.floor((x - this.b.minX) / this.cell), cz = Math.floor((z - this.b.minZ) / this.cell);
    if (cx >= 0 && cx < this.cols && cz >= 0 && cz < this.rows) this.grid[cz * this.cols + cx] = n;
    return n;
  }

  /** (x, z) 둘레 고리 [r, 2r]에서 k번 시도해 첫 자리를 추가. 반환 = [x, z] 또는 null (m09 클릭마다 씨 한 알) */
  addNear(x, z, k = 30) {
    for (let t = 0; t < k; t++) {
      const a = this.rand() * Math.PI * 2;
      const d = this.r * (1 + this.rand());
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (this.fits(px, pz)) { this.add(px, pz); return [px, pz]; }
    }
    return null;
  }

  /** Bridson으로 영역을 채움. start 없으면 영역 안 무작위 점. 반환 = this.points */
  fill({ k = 30, maxPoints = Infinity, start } = {}) {
    const { b } = this;
    const active = [];
    if (this.count === 0) {
      let s = start;
      for (let t = 0; !s && t < 1000; t++) {
        const x = b.minX + this.rand() * (b.maxX - b.minX), z = b.minZ + this.rand() * (b.maxZ - b.minZ);
        if (this.contains(x, z)) s = [x, z];
      }
      if (!s) return this.points;
      active.push(this.add(s[0], s[1]));
    } else {
      for (let i = 0; i < this.count; i++) active.push(i);
    }
    while (active.length && this.count < maxPoints) {
      const ai = Math.floor(this.rand() * active.length);
      const p = active[ai];
      if (this.addNear(this.points[p * 2], this.points[p * 2 + 1], k)) active.push(this.count - 1);
      else { active[ai] = active[active.length - 1]; active.pop(); }
    }
    return this.points;
  }
}

/** 한 번에 채우기. 반환 = 납작한 [x0, z0, …] */
export function poissonDisk(opts) {
  return new PoissonSampler(opts).fill(opts);
}
