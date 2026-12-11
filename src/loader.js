// glb 로더 (캐시). 같은 파일을 여러 번 부르면 한 번만 내려받고 매번 clone을 돌려준다.
import { BufferAttribute } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

/** @param {string} path  사이트 루트 기준 (예: 'models/calibration.glb') */
export function loadGLB(path) {
  if (!cache.has(path)) {
    cache.set(path, loader.loadAsync(path).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        rgbVertexColor(o.geometry);
      });
      return gltf;
    }).catch((e) => { cache.delete(path); throw e; }));   // 배치 7 A11: 실패한 Promise를 캐시에 남기지 않음 (다음에 다시 받음)
  }
  return cache.get(path).then((gltf) => gltf.scene.clone(true));
}

/**
 * 배치 7 c1: glb 정점색 = 굽힌 AO (tools/Blender/common/shading.py "Col" → COLOR_0, 회색).
 * GLTFLoader는 COLOR_0이 있는 메시의 재질에 vertexColors를 켠다 (재질 이름은 그대로).
 * Blender는 VEC4(정규화 ushort)로 내보냄 → 여기서 한 번 Float32 VEC3로 바꿈:
 * alpha는 늘 1이라 쓸모없고, VEC4면 셰이더가 vertexAlphas 변형이 되며, 무대가 만든 itemSize 3 색과
 * mergeGeometries로 합칠 때 크기가 어긋남. 캐시된 원본에서 한 번만 (clone은 지오메트리를 공유).
 * 주의: 정점색 glb의 재질(vertexColors true)을 color 속성 없는 새 지오메트리에 쓰면 검게 그려짐 →
 * 그런 무대가 쓰는 m03_seed.glb는 정점색 없이 굽는다 (생성기 ao=False).
 */
function rgbVertexColor(geo) {
  const col = geo.attributes.color;
  if (!col || col.itemSize !== 4) return;
  const out = new Float32Array(col.count * 3);
  for (let i = 0; i < col.count; i++) {
    out[i * 3] = col.getX(i);
    out[i * 3 + 1] = col.getY(i);
    out[i * 3 + 2] = col.getZ(i);
  }
  geo.setAttribute('color', new BufferAttribute(out, 3));
}
