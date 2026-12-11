// 3월 무대 효과 부품 (stages/m03.js 전용 — 배치 6). 만든 것은 전부 무대 scene 안에 들어가 buildStage dispose가 해제한다.
//   strataColor(THREE, F, d, out)      → 깊이 d(m)의 흙 층 색 (구덩이 옆 벽·바닥 tint = 벽 단면 셰이더와 같은 층 경계)
//   soilFaceMaterial(THREE, F, ghostN, wetN) → 벽 단면 ShaderMaterial (조명 없는 가짜 빛: 층·알갱이·습기·돌·씨앗 빛 번짐·빛 고리 · 배치 7 유령 뿌리 선분 ghostN개
//                                        · 배치 8 물기 번짐 점 wetN개 ≤ 16 — 뿌리 끝 둘레 젖은 색)
//   createRain(THREE, R)               → { mesh, uniforms }  봄비 = GPU 선분 (정점 셰이더가 떨어뜨림, CPU 0)
//   (glowTexture · createGlowPoints = stages/_fx.js — 4·6월도 씀, 배치 7 a2)
import * as THREE_NS from 'three';

const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const _c = new THREE_NS.Color();

/** 깊이 d(m) → 흙 층 색 (F = config face: strata[4]·bands[3]·soft) */
export function strataColor(THREE, F, d, out) {
  const [b1, b2, b3] = F.bands;
  out.set(F.strata[0]);
  out.lerp(_c.set(F.strata[1]), smooth(b1 - F.soft, b1 + F.soft, d));
  out.lerp(_c.set(F.strata[2]), smooth(b2 - F.soft, b2 + F.soft, d));
  out.lerp(_c.set(F.strata[3]), smooth(b3 - F.soft, b3 + F.soft, d));
  return out;
}

/**
 * 벽 단면: 무대 좌표 세로 판(앞면 +Z). 정점 속성 aTop = 그 열의 지면 높이 → 깊이 = aTop − y.
 * 조명을 받지 않는 가짜 빛(위가 조금 밝음) — 단면이 키 빛(왼쪽 뒤)의 그늘 쪽이라 조명을 받으면 검어짐.
 */
export function soilFaceMaterial(THREE, F, ghostN = 0, wetN = 1) {
  const col = (c) => new THREE.Color(c);
  const n = Math.max(1, ghostN);
  const wn = Math.min(16, Math.max(1, wetN));
  return new THREE.ShaderMaterial({
    name: 'm03_face',
    defines: { GHOST_N: n, WET_N: wn },
    uniforms: {
      // (배치 7 a1) 유령 뿌리: 심기 전 벽 안 희미한 빛 줄 — 선분 GHOST_N개 (xy a, xy b · 무대 좌표), 세기(≤ 0.25)·반폭(m)·흐름 시간
      uGhostSeg: { value: Array.from({ length: n }, () => new THREE.Vector4(1e3, 1e3, 1e3, 1e3)) },
      uGhost: { value: 0 }, uGhostW: { value: 0.04 }, uGhostT: { value: 0 }, uGhostWave: { value: 6 },
      uGhostColor: { value: col(F.glowColor) },
      // (배치 8) 물기 번짐: 점 WET_N개 (x, y 무대 좌표 · 반지름 m · 세기 0..1) + 씨앗 둘레 젖은 자국 (반지름 · 세기) — 흙이 어둡고 살짝 푸르게
      uWetPts: { value: Array.from({ length: wn }, () => new THREE.Vector4(1e3, 1e3, 0.1, 0)) },
      uWetSeed: { value: new THREE.Vector2(0, 0) }, uWetDark: { value: 0.6 }, uWetTint: { value: new THREE.Vector3(0.92, 0.97, 1.08) },
      uWetNoise: { value: 0.3 }, uWetEdge: { value: 0.5 }, uWetRim: { value: 0.15 },
      uS0: { value: col(F.strata[0]) }, uS1: { value: col(F.strata[1]) },
      uS2: { value: col(F.strata[2]) }, uS3: { value: col(F.strata[3]) },
      uBands: { value: new THREE.Vector4(F.bands[0], F.bands[1], F.bands[2], F.soft) },
      uStone: { value: col(F.stone) }, uStoneCell: { value: F.stoneCell }, uWet: { value: F.wet },
      uLight: { value: F.light }, uTopLight: { value: F.topLight },
      uSeed: { value: new THREE.Vector2(0, -0.5) },
      uGlowColor: { value: col(F.glowColor) }, uGlow: { value: 0 }, uGlowR: { value: F.glowR },
      uPulse: { value: 0 }, uPulseA: { value: 0 }, uPulseW: { value: F.pulseW },
    },
    vertexShader: /* glsl */`
      attribute float aTop;
      varying vec2 vP; varying float vTop;
      void main() {
        vP = position.xy; vTop = aTop;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uS0, uS1, uS2, uS3, uStone, uGlowColor;
      uniform vec4 uBands;
      uniform float uStoneCell, uWet, uLight, uTopLight, uGlow, uGlowR, uPulse, uPulseA, uPulseW;
      uniform vec2 uSeed;
      uniform vec4 uGhostSeg[GHOST_N];
      uniform float uGhost, uGhostW, uGhostT, uGhostWave; uniform vec3 uGhostColor;
      uniform vec4 uWetPts[WET_N]; uniform vec2 uWetSeed; uniform float uWetDark, uWetNoise, uWetEdge, uWetRim; uniform vec3 uWetTint;
      varying vec2 vP; varying float vTop;
      float segDist(vec2 p, vec4 s) {
        vec2 ba = s.zw - s.xy;
        float h = clamp(dot(p - s.xy, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
        return length(p - s.xy - ba * h);
      }
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 17.1)); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.15 * vnoise(p * 4.3 - 1.9); }
      void main() {
        float dTop = vTop - vP.y;                                // 그 열 지면(이랑 굴곡)에서 깊이 — 겉흙만 이랑을 따름
        float d = -vP.y;                                         // 매끈한 지면(y 0)에서 깊이 — 아래 층은 이랑과 무관
        float s = uBands.w;
        float b1 = uBands.x + 0.16 * (fbm(vec2(vP.x * 0.9, 1.0)) - 0.5);
        float b2 = uBands.y + 0.40 * (fbm(vec2(vP.x * 0.45, 5.0)) - 0.5);
        float b3 = uBands.z + 0.50 * (fbm(vec2(vP.x * 0.35, 9.0)) - 0.5);
        vec3 c = mix(uS0, uS1, smoothstep(b1 - s, b1 + s, dTop));
        c = mix(c, uS2, smoothstep(b2 - s, b2 + s, d));
        c = mix(c, uS3, smoothstep(b3 - s, b3 + s, d));
        // 흙 알갱이 · 가는 결(삽으로 깎은 자국 — 세로로 살짝)
        c *= 0.9 + 0.2 * vnoise(vP * vec2(40.0, 52.0)) + 0.08 * (h21(floor(vP * 140.0)) - 0.5);
        c *= 0.94 + 0.06 * vnoise(vec2(vP.x * 9.0, vP.y * 1.2));
        // 습기 얼룩 (어둡고 살짝 푸름)
        float wet = smoothstep(0.55, 0.8, fbm(vP * vec2(0.7, 1.1) + 11.0));
        c = mix(c, c * uWet * vec3(0.92, 0.97, 1.08), wet);
        // 돌: 보로노이 칸마다 하나, 깊을수록 많음
        vec2 g = vP / uStoneCell; vec2 gi = floor(g), gf = fract(g);
        float best = 9.0; vec2 bestId = vec2(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 o = vec2(float(x), float(y));
          vec2 pt = o + 0.2 + 0.6 * h22(gi + o) - gf;
          float dd = dot(pt * vec2(1.0, 1.5), pt * vec2(1.0, 1.5));
          if (dd < best) { best = dd; bestId = gi + o; }
        }
        float rs = 0.06 + 0.2 * h21(bestId + 3.3);
        float keep = step(h21(bestId + 7.7), 0.03 + 0.22 * smoothstep(0.5, 3.0, d));
        float stone = keep * (1.0 - smoothstep(rs * rs * 0.7, rs * rs, best));
        vec3 sc = uStone * (0.75 + 0.35 * h21(bestId)) * (1.0 - 0.35 * smoothstep(0.0, rs * rs, best));
        c = mix(c, sc, stone);
        // (배치 8) 물기 번짐: 뿌리 끝 둘레 + 씨앗 둘레가 젖어 어둡고 살짝 푸름. 가장자리는 노이즈로 들쭉날쭉, 젖은 앞머리는 조금 더 짙음
        {
          float nz = fbm(vP * 3.1 + 21.0) - 0.5;
          float wet = 0.0;
          for (int i = 0; i < WET_N; i++) {
            vec4 w = uWetPts[i];
            if (w.w < 0.002) continue;
            float dd = length(vP - w.xy) / max(w.z, 1e-3) + nz * uWetNoise;
            wet = max(wet, w.w * (1.0 - smoothstep(uWetEdge, 1.0, dd)));
          }
          if (uWetSeed.y > 0.002) {
            float dd = length((vP - uSeed) * vec2(0.85, 1.0)) / max(uWetSeed.x, 1e-3) + nz * uWetNoise;
            wet = max(wet, uWetSeed.y * (1.0 - smoothstep(uWetEdge, 1.0, dd)));
          }
          float front = wet * (1.0 - wet) * 4.0;                // 젖은 경계 (번지는 앞머리)
          c = mix(c, c * uWetDark * uWetTint, wet);
          c *= 1.0 - uWetRim * front;
        }
        // 지면 선: 맨 위 몇 cm는 부슬부슬 어두운 겉흙
        c *= 1.0 - 0.4 * smoothstep(0.07, 0.0, dTop - 0.03 * vnoise(vec2(vP.x * 11.0, 0.0)));
        // 가짜 빛: 위가 조금 밝음
        c *= uLight * (1.0 + uTopLight * exp(-max(dTop, 0.0) * 0.9));
        // 씨앗 빛 번짐 + 묻히는 순간 퍼지는 빛 고리
        float r = length(vP - uSeed);
        c += c * uGlowColor * uGlow * exp(-(r * r) / (uGlowR * uGlowR)) * 2.2;
        c += uGlowColor * uGlow * 0.12 * exp(-(r * r) / (uGlowR * uGlowR * 0.08));
        float ring = exp(-pow((r - uPulse) / uPulseW, 2.0));
        c += uGlowColor * ring * uPulseA * 0.3;
        // 유령 뿌리 (심기 전): 가는 빛 줄 + 넓은 번짐, 아래로 흐르는 물결
        if (uGhost > 0.001) {
          float dm = 1e3;
          for (int i = 0; i < GHOST_N; i++) dm = min(dm, segDist(vP, uGhostSeg[i]));
          float w2 = uGhostW * uGhostW;
          float g = max(exp(-dm * dm / w2), 0.35 * exp(-dm * dm / (w2 * 9.0)));
          g *= 0.6 + 0.4 * sin(vP.y * uGhostWave + uGhostT);
          c = mix(c, uGhostColor, uGhost * g);                     // 불투명도 = uGhost × g ≤ uGhost (config ≤ 0.25)
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** 봄비: 선분 count개, 상자 안에서 정점 셰이더가 떨어뜨리고 위로 감음 (CPU 0) */
export function createRain(THREE, R) {
  const pos = new Float32Array(R.count * 6);
  const end = new Float32Array(R.count * 2);
  let seed = 9173;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < R.count; i++) {
    const x = R.center[0] + (rnd() - 0.5) * R.box[0];
    const y = rnd() * R.box[1];
    const z = R.center[2] + (rnd() - 0.5) * R.box[2];
    pos.set([x, y, z, x, y, z], i * 6);
    end[i * 2] = 0; end[i * 2 + 1] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const uniforms = {
    uTime: { value: 0 }, uSpeed: { value: R.speed }, uH: { value: R.box[1] }, uY0: { value: R.center[1] - R.box[1] / 2 },
    uLen: { value: R.len }, uSlant: { value: new THREE.Vector2(R.slant[0], R.slant[1]) },
    uColor: { value: new THREE.Color(R.color) }, uAlpha: { value: R.opacity },
  };
  const mesh = new THREE.LineSegments(geo, new THREE.ShaderMaterial({
    name: 'm03_rain', uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float aEnd;
      uniform float uTime, uSpeed, uH, uY0, uLen; uniform vec2 uSlant;
      varying float vEnd;
      void main() {
        vec3 p = position;
        float y = mod(p.y - uTime * uSpeed, uH);
        p.y = uY0 + y + aEnd * uLen;
        p.xz += uSlant * aEnd * uLen;
        vEnd = aEnd;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uAlpha; varying float vEnd;
      void main() {
        gl_FragColor = vec4(uColor, uAlpha * (0.25 + 0.75 * vEnd));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'm03_rain';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}
