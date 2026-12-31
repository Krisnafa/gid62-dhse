import { state, runtime } from '../core/config.js';
import { renderer, scene, defaultFogHex, sceneFogColor } from '../core/scene.js';
import { getUiHooks } from '../systems/uiHooks.js';

// ==========================================
// 5. 360° EQUIRECTANGULAR EARTH/SKY DOME + AUTO-SYNC LIGHTING & FOG
// ==========================================
function createSlamet360PanoramaTexture(topHex = '#7f9fc2', midHex = '#d9c6aa', horizonHex = '#c9b495', groundHex = '#5f6753') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0.00, topHex);
  grad.addColorStop(0.38, midHex);
  grad.addColorStop(0.50, horizonHex);
  grad.addColorStop(0.60, groundHex);
  grad.addColorStop(1.00, groundHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.UVMapping;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.encoding = THREE.sRGBEncoding;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

export const SKY_PRESETS = {
  'assets/sky_slamet_golden.webp': {
    name: 'Pagi Emas',
    fogHex: 0xc9b495,
    grad: ['#6e8cb0', '#dfbe8f', '#c9b495', '#585f4b'],
    defaults: {
      fogEnabled: false,
      fovDeg: 125,
      gameSharpness: 120,
      gameBrightness: 110,
      sunAngleDeg: -110,
      domePitchDeg: 0,
      domeYawDeg: 125
    }
  },
  'assets/sky_slamet_cerah.webp': {
    name: 'Langit Cerah',
    fogHex: 0xb6cad4,
    grad: ['#4e86c4', '#9ec5e3', '#c8dbe4', '#56644f'],
    defaults: {
      fogEnabled: false,
      fovDeg: 125,
      gameSharpness: 120,
      gameBrightness: 130,
      sunAngleDeg: 180,
      domePitchDeg: 0,
      domeYawDeg: 85
    }
  },
  'assets/sky_slamet_senja.webp': {
    name: 'Senja Merona',
    fogHex: 0xc98b63,
    grad: ['#3a486e', '#c97d5d', '#e0a273', '#49453e'],
    defaults: {
      fogEnabled: false,
      fovDeg: 125,
      gameSharpness: 120,
      gameBrightness: 90,
      sunAngleDeg: 20,
      domePitchDeg: 0,
      domeYawDeg: 350
    }
  },
  'assets/sky_slamet_kabut.webp': {
    name: 'Kabut Gunung',
    fogHex: 0xb9bfb4,
    grad: ['#8f9a97', '#b6bdb6', '#c5cbc0', '#5e665c'],
    defaults: {
      fogEnabled: true,
      fovDeg: 65,
      gameSharpness: 50,
      gameBrightness: 60,
      sunAngleDeg: -180,
      domePitchDeg: -20,
      domeYawDeg: 250
    }
  }
};
// runtime.currentSkyPreset is managed in runtime (src/core/config.js)
const fallbackTexCache = {};
function getPresetFallbackTex(assetPath) {
  if (!fallbackTexCache[assetPath]) {
    const info = SKY_PRESETS[assetPath];
    const g = (info && info.grad) ? info.grad : ['#7f9fc2', '#d9c6aa', '#c9b495', '#5f6753'];
    fallbackTexCache[assetPath] = createSlamet360PanoramaTexture(g[0], g[1], g[2], g[3]);
  }
  return fallbackTexCache[assetPath];
}

const fallbackProceduralTex = getPresetFallbackTex(runtime.currentSkyPreset);
let defaultEnvRT = null;
try {
  defaultEnvRT = pmremGenerator.fromEquirectangular(fallbackProceduralTex);
  if (defaultEnvRT) scene.environment = defaultEnvRT.texture;
} catch (err) {
  console.warn('PMREM fallback:', err);
}

let activeCustomTex = null;
let activeCustomEnvRT = null;

function disposeActiveCustomSky() {
  if (activeCustomTex) {
    activeCustomTex.dispose();
    activeCustomTex = null;
  }
  if (activeCustomEnvRT) {
    activeCustomEnvRT.dispose();
    activeCustomEnvRT = null;
  }
}

// Skala -1 di sumbu X membalik normal ke dalam agar panorama tidak ter-mirror & tengah foto (u=0.5) tepat di depan (-Z) saat yaw 270°
const skyGeo = new THREE.SphereGeometry(1350, 64, 40);
skyGeo.scale(-1, 1, 1);
const skyMat = new THREE.MeshBasicMaterial({
  map: fallbackProceduralTex,
  side: THREE.FrontSide,
  fog: false,
  toneMapped: false
});
export const skyDome = new THREE.Mesh(skyGeo, skyMat);
skyDome.rotation.order = 'XYZ';
skyDome.rotation.y = THREE.MathUtils.degToRad(270);
scene.add(skyDome);

export function applyDomeTransform() {
  if (!skyDome) return;
  // Urutan XYZ: rotasi yaw (Y) dulu, baru pitch (X) agar horizon naik/turun lurus di depan, bukan miring (roll)
  skyDome.rotation.order = 'XYZ';
  skyDome.rotation.y = THREE.MathUtils.degToRad(state.domeYawDeg ?? 270);
  skyDome.rotation.x = THREE.MathUtils.degToRad(state.domePitchDeg || 0);
  const pEl = document.getElementById('domePitchVal');
  const yEl = document.getElementById('domeYawVal');
  if (pEl) pEl.textContent = `${state.domePitchDeg}°`;
  if (yEl) yEl.textContent = `${state.domeYawDeg}°`;
}

const textureLoader = new THREE.TextureLoader();
let skyLoadSeq = 0;
// runtime.skyLoadFailed is managed in runtime (src/core/config.js)
export function applyPresetSkyAsset(assetPath) {
  const info = SKY_PRESETS[assetPath];
  if (!info) return;
  const seq = ++skyLoadSeq;
  const presetFallbackTex = getPresetFallbackTex(assetPath);
  runtime.currentSkyPreset = assetPath;
  state.customDomeActive = false;
  runtime.skyLoadFailed = false;
  state.domePitchDeg = 0;
  state.domeYawDeg = 270;
  applyDomeTransform();
  sceneFogColor.setHex(info.fogHex);
  if (scene.fog) scene.fog.color.setHex(info.fogHex);

  textureLoader.load(
    assetPath,
    (loadedTex) => {
      if (seq !== skyLoadSeq) {
        loadedTex.dispose();
        return;
      }
      loadedTex.mapping = THREE.UVMapping;
      loadedTex.wrapS = THREE.RepeatWrapping;
      loadedTex.wrapT = THREE.ClampToEdgeWrapping;
      loadedTex.encoding = THREE.sRGBEncoding;
      loadedTex.minFilter = THREE.LinearFilter;
      loadedTex.magFilter = THREE.LinearFilter;
      loadedTex.needsUpdate = true;

      const prevTex = activeCustomTex;
      const prevEnvRT = activeCustomEnvRT;
      activeCustomTex = loadedTex;
      activeCustomEnvRT = null;
      skyMat.map = loadedTex;
      skyMat.needsUpdate = true;
      runtime.skyLoadFailed = false;

      try {
        activeCustomEnvRT = pmremGenerator.fromEquirectangular(loadedTex);
        if (activeCustomEnvRT) scene.environment = activeCustomEnvRT.texture;
      } catch (e) {
        activeCustomEnvRT = null;
        if (defaultEnvRT) scene.environment = defaultEnvRT.texture;
      }
      if (prevTex && prevTex !== loadedTex) prevTex.dispose();
      if (prevEnvRT) prevEnvRT.dispose();

      const lbl = document.getElementById('skyPresetLabel');
      if (lbl && !state.customDomeActive && runtime.currentSkyPreset === assetPath) {
        lbl.textContent = info.name;
      }
    },
    undefined,
    () => {
      if (seq !== skyLoadSeq) return;
      runtime.skyLoadFailed = true;
      skyMat.map = presetFallbackTex;
      skyMat.needsUpdate = true;
      if (defaultEnvRT) scene.environment = defaultEnvRT.texture;
      disposeActiveCustomSky();
      const lbl = document.getElementById('skyPresetLabel');
      if (lbl && !state.customDomeActive && runtime.currentSkyPreset === assetPath) {
        lbl.textContent = `${info.name} (Gradasi)`;
      }
    }
  );
}
// Initial sky preset load triggered from src/main.js

function createSmokeVeilTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  const bandGrad = ctx.createLinearGradient(0, 88, 0, 172);
  bandGrad.addColorStop(0.0, 'rgba(214, 220, 206, 0.0)');
  bandGrad.addColorStop(0.45, 'rgba(214, 220, 206, 0.34)');
  bandGrad.addColorStop(0.78, 'rgba(195, 202, 188, 0.22)');
  bandGrad.addColorStop(1.0, 'rgba(195, 202, 188, 0.0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 88, 512, 85);

  for (let i = 0; i < 28; i++) {
    const cx = Math.random() * 512;
    const cy = 108 + (Math.random() - 0.5) * 39;
    const rx = 28 + Math.random() * 60;
    const ry = 7 + Math.random() * 13;
    for (const offset of [-512, 0, 512]) {
      const ex = cx + offset;
      if (ex + rx < 0 || ex - rx > 512) continue;
      const g = ctx.createRadialGradient(ex, cy, 2, ex, cy, rx);
      g.addColorStop(0, 'rgba(226, 230, 220, 0.24)');
      g.addColorStop(1, 'rgba(226, 230, 220, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

const smokeVeilTex = createSmokeVeilTexture();
const smokeVeilMat = new THREE.MeshBasicMaterial({
  map: smokeVeilTex,
  side: THREE.BackSide,
  transparent: true,
  opacity: 0.56,
  depthWrite: false,
  fog: false,
  toneMapped: false
});
export const smokeVeilDome = new THREE.Mesh(new THREE.SphereGeometry(1120, 20, 12), smokeVeilMat);
scene.add(smokeVeilDome);

function sampleHorizonFogColor(ctx, width, height) {
  const yStart = Math.floor(height * 0.49);
  const yEnd = Math.floor(height * 0.58);
  const xStart = Math.floor(width * 0.25);
  const xEnd = Math.floor(width * 0.75);
  const imgData = ctx.getImageData(xStart, yStart, xEnd - xStart, yEnd - yStart).data;

  let rSum = 0, gSum = 0, bSum = 0, count = 0;
  for (let i = 0; i < imgData.length; i += 16) {
    rSum += imgData[i];
    gSum += imgData[i + 1];
    bSum += imgData[i + 2];
    count++;
  }
  if (count === 0) return new THREE.Color(defaultFogHex);
  const col = new THREE.Color(
    (rSum / count) / 255,
    (gSum / count) / 255,
    (bSum / count) / 255
  );
  // Lembutkan saturasi ringan mengikuti luminansi asli agar warna senja/malam tidak tertarik ke abu-hijau
  const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
  col.lerp(new THREE.Color(lum, lum, Math.min(1, lum * 1.02)), 0.22);
  return col;
}

function reportDomeUploadError(msg) {
  const lbl = document.getElementById('skyPresetLabel');
  if (lbl) lbl.textContent = msg;
}

export const domeFileInput = document.getElementById('domeFileInput');
domeFileInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) {
    reportDomeUploadError('File bukan gambar');
    domeFileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => {
    reportDomeUploadError('Gagal membaca file');
  };
  reader.onload = (ev) => {
    const img = new Image();
    img.onerror = () => {
      reportDomeUploadError('Gagal memuat foto');
    };
    img.onload = () => {
      if (!img.width || !img.height) {
        reportDomeUploadError('Foto tidak valid');
        return;
      }
      const wrapCanvas = document.createElement('canvas');
      wrapCanvas.width = 2048;
      wrapCanvas.height = 1024;
      const wCtx = wrapCanvas.getContext('2d');

      const imgAspect = img.width / Math.max(1, img.height);
      const isFullEquirectangular = imgAspect >= 1.85;

      if (isFullEquirectangular) {
        wCtx.drawImage(img, 0, 0, 2048, 1024);
      } else {
        const mainW = 1480;
        const mainH = 1024;
        const targetAspect = mainW / mainH;
        let srcX = 0, srcY = 0, srcW = img.width, srcH = img.height;
        if (imgAspect > targetAspect) {
          srcW = img.height * targetAspect;
          srcX = (img.width - srcW) * 0.5;
        } else {
          srcH = img.width / targetAspect;
          srcY = (img.height - srcH) * 0.5;
        }

        const startX = Math.floor((2048 - mainW) / 2);
        const sideW = 2048 - startX - mainW;
        const leftSliceSrcW = Math.max(1, Math.min(srcW, srcW * (startX / mainW)));
        const rightSliceSrcW = Math.max(1, Math.min(srcW, srcW * (sideW / mainW)));

        wCtx.save();
        wCtx.translate(startX, 0);
        wCtx.scale(-1, 1);
        wCtx.drawImage(img, srcX, srcY, leftSliceSrcW, srcH, 0, 0, startX, mainH);
        wCtx.restore();

        wCtx.save();
        wCtx.translate(2048, 0);
        wCtx.scale(-1, 1);
        wCtx.drawImage(img, srcX + srcW - rightSliceSrcW, srcY, rightSliceSrcW, srcH, 0, 0, sideW, mainH);
        wCtx.restore();

        wCtx.drawImage(img, srcX, srcY, srcW, srcH, startX, 0, mainW, mainH);
      }

      skyLoadSeq++;
      runtime.skyLoadFailed = false;

      const prevTex = activeCustomTex;
      const prevEnvRT = activeCustomEnvRT;

      const customTex = new THREE.CanvasTexture(wrapCanvas);
      customTex.mapping = THREE.UVMapping;
      customTex.wrapS = THREE.RepeatWrapping;
      customTex.wrapT = THREE.ClampToEdgeWrapping;
      customTex.encoding = THREE.sRGBEncoding;
      customTex.minFilter = THREE.LinearFilter;
      customTex.magFilter = THREE.LinearFilter;
      customTex.needsUpdate = true;
      activeCustomTex = customTex;
      activeCustomEnvRT = null;

      skyMat.map = customTex;
      skyMat.needsUpdate = true;

      state.domeYawDeg = 270;
      state.domePitchDeg = isFullEquirectangular ? -3 : -4;
      applyDomeTransform();

      const syncedFog = sampleHorizonFogColor(wCtx, 2048, 1024);
      sceneFogColor.copy(syncedFog);
      if (scene.fog) scene.fog.color.copy(syncedFog);

      try {
        const customEnvRT = pmremGenerator.fromEquirectangular(customTex);
        activeCustomEnvRT = customEnvRT;
        scene.environment = customEnvRT.texture;
      } catch (err) {
        activeCustomEnvRT = null;
        if (defaultEnvRT) scene.environment = defaultEnvRT.texture;
        console.warn('PMREM custom dome fallback:', err);
      }
      if (prevTex) prevTex.dispose();
      if (prevEnvRT) prevEnvRT.dispose();

      state.customDomeActive = true;
      runtime.currentSkyPreset = 'custom';
      getUiHooks().syncMenuToggles?.();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  domeFileInput.value = '';
});

