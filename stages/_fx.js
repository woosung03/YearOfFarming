// 1학기 무대 공용 빛 부품 (배치 7 a2 — stages/m03/fx.js에서 옮김: 3·4·6월이 씀). 만든 것은 무대 scene 안에 들어가 buildStage dispose가 해제한다.
//   glowTexture(THREE)                 → CanvasTexture (가운데 밝은 원, 무대마다 새로 — 공유 캐시 없음)
//   createGlowPoints(THREE, opts)      → { points, pos, alpha, uniforms, setCount(n), commit() }  가산 빛 점 (뿌리 끝·물기·불티)

export function glowTexture(THREE) {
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

/** 가산 빛 점 (크기 = m, 거리 감쇠). alpha 속성 0이면 안 그림 */
export function createGlowPoints(THREE, { capacity, color, size, opacity, map }) {
  const pos = new Float32Array(capacity * 3);
  const alpha = new Float32Array(capacity);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const uniforms = {
    uAlpha: { value: opacity }, uSize: { value: size }, uScale: { value: 800 },
    uColor: { value: new THREE.Color(color) }, uMap: { value: map },
  };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aAlpha; uniform float uSize, uScale; varying float vA;
      void main() {
        vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.5, uSize * uScale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uAlpha; uniform vec3 uColor; uniform sampler2D uMap; varying float vA;
      void main() {
        if (vA <= 0.01) discard;
        gl_FragColor = vec4(uColor, uAlpha * vA * texture2D(uMap, gl_PointCoord).a);
      }`,
  }));
  points.frustumCulled = false;
  points.raycast = () => {};
  return {
    points, pos, alpha, uniforms,
    setCount(n) { geo.setDrawRange(0, Math.min(n, capacity)); },
    commit() {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    },
  };
}
