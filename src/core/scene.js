// ==========================================
// 3. SETUP THREE.JS SCENE, SHADOWS & NATURAL GOLDEN-HOUR LIGHTING
// ==========================================
export const canvas = document.getElementById('gameCanvas');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
export const defaultFogHex = 0xb2b9a8;
export const sceneFogColor = new THREE.Color(defaultFogHex);

export const camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.08, 1600);

export const hemiLight = new THREE.HemisphereLight(0x8faac8, 0x26331e, 0.58);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(0xffdfb0, 1.42);
sunLight.position.set(62, 155, -85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 320;
const shadowSize = 62;
sunLight.shadow.camera.left = -shadowSize;
sunLight.shadow.camera.right = shadowSize;
sunLight.shadow.camera.top = shadowSize;
sunLight.shadow.camera.bottom = -shadowSize;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.03;
sunLight.shadow.radius = 2.5;
scene.add(sunLight);
scene.add(sunLight.target);

export const rimFillLight = new THREE.DirectionalLight(0xffcf87, 0.30);
rimFillLight.position.set(-75, 42, -110);
scene.add(rimFillLight);


/**
 * Mengatur tier kualitas grafis ('low' untuk HP hemat daya, 'high' untuk bayangan halus).
 */
export function applyGraphicsQuality(mode = 'low') {
  const isHigh = mode === 'high';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (sunLight.shadow) sunLight.shadow.radius = isHigh ? 3.5 : 2.5;
  if (sunLight.shadow) {
    const targetSize = isHigh ? 2048 : 1024;
    if (sunLight.shadow.mapSize.width !== targetSize) {
      sunLight.shadow.mapSize.set(targetSize, targetSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  }
  renderer.shadowMap.needsUpdate = true;
}
