// glb 로더 (캐시). 같은 파일을 여러 번 부르면 한 번만 내려받고 매번 clone을 돌려준다.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();

/** @param {string} path  사이트 루트 기준 (예: 'models/calibration.glb') */
export function loadGLB(path) {
  if (!cache.has(path)) {
    cache.set(path, loader.loadAsync(path).then((gltf) => {
      gltf.scene.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      return gltf;
    }).catch((e) => { cache.delete(path); throw e; }));   // 배치 7 A11: 실패한 Promise를 캐시에 남기지 않음 (다음에 다시 받음)
  }
  return cache.get(path).then((gltf) => gltf.scene.clone(true));
}
