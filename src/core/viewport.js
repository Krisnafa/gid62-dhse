import { state } from './config.js';
import { camera, renderer } from './scene.js';
import { bikeRig } from '../entities/bikeRig.js';

// ==========================================
// 11. KALKULASI HORIZONTAL FOV
// ==========================================
export function updateViewportLayout() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : window.innerWidth);
  const h = Math.round(vv ? vv.height : window.innerHeight);
  const aspect = w / h;
  const isPortrait = h > w;

  camera.aspect = aspect;

  const targetHFovRad = THREE.MathUtils.degToRad(state.fovDeg);
  const vFovRad = 2 * Math.atan(Math.tan(targetHFovRad / 2) / aspect);
  camera.fov = Math.min(126, THREE.MathUtils.radToDeg(vFovRad));
  camera.updateProjectionMatrix();

  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const refTanV = Math.tan(THREE.MathUtils.degToRad(74) / 2);

  if (isPortrait) {
    const s = 0.65;
    const bz = -0.37;
    const targetStemNdcY = -0.48;
    bikeRig.scale.set(s, s, s);
    bikeRig.position.set(0, targetStemNdcY * (-bz) * tanHalfV, bz);
  } else {
    const bz = -0.54;
    const s = Math.min(1.45, 0.96 * (tanHalfV / refTanV));
    const targetStemNdcY = -0.58;
    bikeRig.scale.set(s, s, s);
    bikeRig.position.set(0, targetStemNdcY * (-bz) * tanHalfV, bz);
  }

  renderer.setSize(w, h);
}

