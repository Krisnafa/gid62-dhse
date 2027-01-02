import { state, keys, runtime } from '../core/config.js';
import { initAudio } from '../core/audio.js';
import { canvas, renderer, scene, hemiLight, sunLight, rimFillLight, sceneFogColor } from '../core/scene.js';
import { updateViewportLayout } from '../core/viewport.js';
import { SKY_PRESETS, applyDomeTransform, applyPresetSkyAsset, domeFileInput, smokeVeilDome } from '../world/skyDome.js';
import { getTrackX, getTerrainHeight } from '../world/trackMath.js';
import { terrainMat } from '../world/terrain.js';
import { smokeGroup, smokeSprites, smokeMaterials } from '../world/smoke.js';
import { saveSettings, saveBestDistance } from '../core/storage.js';
import { resetRun } from './worldReset.js';

// ==========================================
// 12. KONTROL GESTURE: TAP KAYUH, GESER BELOK, SWIPE ATAS JUMP, SWIPE BAWAH REM
// ==========================================
const steerZone = document.getElementById('steerZone');
const steerHint = document.getElementById('steerHint');
const touchRing = document.getElementById('touchRing');

function triggerPedalPulse() {
  state.pedalPulseTimer = 0.36;
  state.speed = Math.min(31.5, state.speed + 0.6);
}

function triggerBrakePulse() {
  state.brakePulseTimer = 0.38;
  state.speed = Math.max(0, state.speed * 0.72);
}

function triggerLowJump() {
  if (!state.grounded) return;
  state.grounded = false;
  const speedFactor = Math.min(1, state.speed / 24);
  state.vy = 4.3 + speedFactor * 2.2;
  state.rampCooldown = 0.25;
}

let gestureTouchId = null;
let mouseGestureActive = false;
let gestureStartX = 0;
let gestureStartY = 0;
let gestureStartTime = 0;
let gestureMoved = false;
let gestureActionTriggered = false;

function openCrashModalOnTap() {
  if (!state.crashed || state.crashModalShown || state.crashTimer < 0.35) return false;
  state.crashModalShown = true;
  const ctp = document.getElementById('crashTapPrompt');
  if (ctp) ctp.style.display = 'none';
  const cm = document.getElementById('crashModal');
  if (cm) {
    document.getElementById('crashDesc').textContent = `Jarak tempuh: ${Math.max(0, Math.floor(-state.z))} m`;
    cm.style.display = 'flex';
  }
  return true;
}

const startTapPrompt = document.getElementById('startTapPrompt');
function releaseWaitingStart() {
  if (!state.waitingFirstTouch) return false;
  state.waitingFirstTouch = false;
  state.speed = 0;
  if (startTapPrompt) startTapPrompt.classList.remove('show');
  return true;
}

steerZone.addEventListener('mousedown', (e) => {
  if (releaseWaitingStart()) return;
  if (e.button !== 0) return;
  if (state.crashed) {
    e.preventDefault();
    openCrashModalOnTap();
    return;
  }
  if (!state.started || state.paused) return;
  e.preventDefault();
  initAudio();
  mouseGestureActive = true;
  gestureStartX = e.clientX;
  gestureStartY = e.clientY;
  gestureStartTime = performance.now();
  gestureMoved = false;
  gestureActionTriggered = false;
  steerHint.classList.add('hidden');
  touchRing.style.display = 'block';
  touchRing.style.left = e.clientX + 'px';
  touchRing.style.top = e.clientY + 'px';
});

window.addEventListener('mousemove', (e) => {
  if (!mouseGestureActive) return;
  if (!state.started || state.paused || state.crashed) {
    mouseGestureActive = false;
    state.steerInput = 0;
    state.braking = false;
    touchRing.style.display = 'none';
    return;
  }
  const deltaX = e.clientX - gestureStartX;
  const deltaY = e.clientY - gestureStartY;
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (absX > 14 || absY > 14) gestureMoved = true;

  const maxDrag = 68;
  state.steerInput = Math.max(-1, Math.min(1, deltaX / maxDrag));

  if (!gestureActionTriggered && absY > 42 && absY > absX * 1.15) {
    if (deltaY < 0) {
      triggerLowJump();
    } else {
      triggerBrakePulse();
      state.braking = true;
    }
    gestureActionTriggered = true;
  }

  touchRing.style.left = e.clientX + 'px';
  touchRing.style.top = e.clientY + 'px';
});

function releaseMouseGesture() {
  if (!mouseGestureActive) return;
  const dtMs = performance.now() - gestureStartTime;
  if (!gestureMoved && !gestureActionTriggered && dtMs < 320 && state.started && !state.paused && !state.crashed) {
    triggerPedalPulse();
  }
  mouseGestureActive = false;
  state.steerInput = 0;
  state.braking = false;
  touchRing.style.display = 'none';
}
window.addEventListener('mouseup', releaseMouseGesture);

steerZone.addEventListener('touchstart', (e) => {
  if (releaseWaitingStart()) return;
  if (state.crashed) {
    e.preventDefault();
    openCrashModalOnTap();
    return;
  }
  if (!state.started || state.paused) return;
  e.preventDefault();
  initAudio();
  if (gestureTouchId === null && e.changedTouches.length > 0) {
    const t = e.changedTouches[0];
    gestureTouchId = t.identifier;
    gestureStartX = t.clientX;
    gestureStartY = t.clientY;
    gestureStartTime = performance.now();
    gestureMoved = false;
    gestureActionTriggered = false;
    steerHint.classList.add('hidden');
    touchRing.style.display = 'block';
    touchRing.style.left = t.clientX + 'px';
    touchRing.style.top = t.clientY + 'px';
  }
}, { passive: false });

steerZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (gestureTouchId === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier === gestureTouchId) {
      const deltaX = t.clientX - gestureStartX;
      const deltaY = t.clientY - gestureStartY;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);

      if (absX > 14 || absY > 14) gestureMoved = true;

      const maxDrag = 68;
      state.steerInput = Math.max(-1, Math.min(1, deltaX / maxDrag));

      if (!gestureActionTriggered && absY > 42 && absY > absX * 1.15) {
        if (deltaY < 0) {
          triggerLowJump();
        } else {
          triggerBrakePulse();
          state.braking = true;
        }
        gestureActionTriggered = true;
      }

      touchRing.style.left = t.clientX + 'px';
      touchRing.style.top = t.clientY + 'px';
      break;
    }
  }
}, { passive: false });

function releaseGesture(e) {
  if (e && e.cancelable) e.preventDefault();
  if (gestureTouchId === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === gestureTouchId) {
      const dtMs = performance.now() - gestureStartTime;
      if (!gestureMoved && !gestureActionTriggered && dtMs < 320) {
        triggerPedalPulse();
      }
      gestureTouchId = null;
      state.steerInput = 0;
      state.braking = false;
      touchRing.style.display = 'none';
      break;
    }
  }
}
steerZone.addEventListener('touchend', releaseGesture);
steerZone.addEventListener('touchcancel', releaseGesture);

window.addEventListener('keydown', (e) => {
  if (state.waitingFirstTouch && !state.paused && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)) releaseWaitingStart();
  if (e.code === 'Escape') {
    if (settingsModal.classList.contains('show')) {
      settingsModal.classList.remove('show');
      return;
    }
    if (aboutModal.classList.contains('show')) {
      aboutModal.classList.remove('show');
      return;
    }
    if (!e.repeat && state.started && !state.crashed) {
      togglePause();
    }
    return;
  }
  if (e.code === 'KeyP' && !e.repeat) {
    if (!settingsModal.classList.contains('show') && !aboutModal.classList.contains('show') && state.started && !state.crashed) {
      togglePause();
    }
    return;
  }
  if (!state.started || state.paused || state.crashed) return;
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Space') {
    e.preventDefault();
  }
  initAudio();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    if (!keys.up) triggerLowJump();
    keys.up = true;
  }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    if (!keys.down) triggerBrakePulse();
    keys.down = true;
  }
  if (e.code === 'Space') {
    triggerPedalPulse();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
});

const titleScreen = document.getElementById('titleScreen');
const settingsModal = document.getElementById('settingsModal');
const aboutModal = document.getElementById('aboutModal');
const toggleAudioModal = document.getElementById('toggleAudioModal');
const toggleDomeModal = document.getElementById('toggleDomeModal');
const skyPresetSelect = document.getElementById('skyPresetSelect');
export const skyPresetLabel = document.getElementById('skyPresetLabel');
const toggleFogCheckbox = document.getElementById('toggleFogCheckbox');
const fovSlider = document.getElementById('fovSlider');
const fovVal = document.getElementById('fovVal');
const domePitchSlider = document.getElementById('domePitchSlider');
const domeYawSlider = document.getElementById('domeYawSlider');
const gameSharpnessSlider = document.getElementById('gameSharpnessSlider');
const gameSharpnessVal = document.getElementById('gameSharpnessVal');
const gameBrightnessSlider = document.getElementById('gameBrightnessSlider');
const gameBrightnessVal = document.getElementById('gameBrightnessVal');
const sunAngleSlider = document.getElementById('sunAngleSlider');
const sunAngleVal = document.getElementById('sunAngleVal');

const _sharpSyncColor = new THREE.Color();
const _baseHslTmp = { h: 0, s: 0, l: 0 };
const _visitedMats = new Set();
let lastSharpnessApplied = null;
const DEFAULT_T = (100 - 50) / 130;

export function applyColorSharpness(force = false) {
  const gmPct = state.gameSharpness || 100;
  const brPct = state.gameBrightness || 100;
  if (gameSharpnessVal) gameSharpnessVal.textContent = `${gmPct}%`;
  if (gameBrightnessVal) gameBrightnessVal.textContent = `${brPct}%`;
  if (sunAngleVal) sunAngleVal.textContent = `${Math.round(state.sunAngleDeg ?? 36)}°`;
  const cacheKey = `${gmPct}:${brPct}`;
  if (!force && lastSharpnessApplied === cacheKey) return;
  lastSharpnessApplied = cacheKey;

  const t = Math.max(0, Math.min(1, (gmPct - 50) / 130));
  // Kalibrasi filmis natural (di default 100%/100%: sat~0.92, con~1.00, exposure~0.95, bayangan tegas)
  const sat = 0.58 + t * 0.88;
  const con = 0.92 + t * 0.20;
  const bri = brPct / 100;
  const briMul = Math.max(0.35, Math.min(1.85, 0.50 + 0.50 * bri));
  const satRel = sat / (0.58 + DEFAULT_T * 0.88);
  const conLightShift = (t - DEFAULT_T) * 0.10;

  // 1. Efek global piksel kanvas (berlaku ke seluruh hasil render termasuk langit, sungai, sepeda, dll.)
  canvas.style.filter = `brightness(${bri.toFixed(2)}) saturate(${sat.toFixed(2)}) contrast(${con.toFixed(2)})`;

  // 2. Efek global exposure & semua cahaya utama (menjaga bayangan tegas dan tidak neon)
  renderer.toneMappingExposure = (0.86 + t * 0.24) * (0.55 + 0.45 * bri);
  sunLight.intensity = (1.20 + t * 0.42) * briMul;
  hemiLight.intensity = (0.62 - t * 0.14) * briMul;
  rimFillLight.intensity = (0.24 + t * 0.14) * briMul;

  // 3. Sinkronisasi warna vegetasi & terrain v9 + kecerahan
  const wr = window.__worldRecycle;
  const handledMats = new Set();
  if (wr && wr.treeMesh && wr.treeSeeds) {
    if (wr.treeMat) {
      wr.treeMat.color.setHSL(0.26, Math.min(0.65, 0.08 + t * 0.18), Math.min(1.0, (0.62 + t * 0.16) * briMul));
      handledMats.add(wr.treeMat);
    }
    if (wr.grassMat) {
      wr.grassMat.color.setHSL(0.25, Math.min(0.60, 0.06 + t * 0.14), Math.min(1.0, (0.56 + t * 0.14) * briMul));
      handledMats.add(wr.grassMat);
    }
    if (wr.fernMat) {
      wr.fernMat.color.setHSL(0.25, Math.min(0.60, 0.06 + t * 0.14), Math.min(1.0, (0.56 + t * 0.14) * briMul));
      handledMats.add(wr.fernMat);
    }
    if (wr.terrainMat) {
      wr.terrainMat.color.setHSL(0.22, Math.min(0.45, 0.02 + t * 0.08), Math.min(1.0, (0.66 + t * 0.12) * briMul));
      handledMats.add(wr.terrainMat);
    }

    const satBoost = 0.55 + t * 0.90;
    const lightShift = -0.04 + t * 0.10 + (briMul - 1.0) * 0.22;
    for (let i = 0; i < wr.treeCount; i++) {
      const sd = wr.treeSeeds[i];
      const s = Math.max(0.06, Math.min(0.72, sd.sBase * satBoost));
      const l = Math.max(0.28, Math.min(0.95, sd.lBase + lightShift));
      _sharpSyncColor.setHSL(sd.h, s, l);
      wr.treeMesh.setColorAt(i, _sharpSyncColor);
    }
    if (wr.treeMesh.instanceColor) {
      wr.treeMesh.instanceColor.needsUpdate = true;
    }
  }

  // 4. Efek menyeluruh ke semua material lain di scene (sky dome, asap, jembatan, sungai, sepeda, pendaki, pagar, basecamp, dll.)
  _visitedMats.clear();
  scene.traverse((obj) => {
    const rawMat = obj.material;
    if (!rawMat) return;
    const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat || _visitedMats.has(mat) || handledMats.has(mat)) continue;
      _visitedMats.add(mat);

      if (mat.color && typeof mat.color.getHSL === 'function') {
        if (!mat.userData.__baseColor) {
          mat.userData.__baseColor = mat.color.clone();
        }
        mat.userData.__baseColor.getHSL(_baseHslTmp);
        const s = Math.max(0, Math.min(1, _baseHslTmp.s * satRel));
        const l = Math.max(0, Math.min(1, _baseHslTmp.l * briMul + conLightShift * 0.35));
        mat.color.setHSL(_baseHslTmp.h, s, l);
      }

      if (mat.emissive && typeof mat.emissive.getHSL === 'function' && mat.emissiveIntensity !== undefined) {
        if (mat.userData.__baseEmissiveIntensity === undefined) {
          mat.userData.__baseEmissiveIntensity = mat.emissiveIntensity;
        }
        mat.emissiveIntensity = mat.userData.__baseEmissiveIntensity * briMul;
      }
    }
  });
}

const sharedSceneFog = new THREE.FogExp2(sceneFogColor.getHex(), 0.0056);
let _smokeClock = 0;

export function updateSmokeSprites(dt, advanceAnim) {
  if (advanceAnim) _smokeClock += dt;
  for (let i = 0; i < smokeSprites.length; i++) {
    const sp = smokeSprites[i];
    const u = sp.userData;
    if (advanceAnim) u.phase += dt * u.driftSpeed;
    const worldZ = state.z + u.zOff + Math.sin(u.phase * 0.5) * 3.0;
    if (advanceAnim && worldZ > state.z - 6) {
      u.zOff = -95 - Math.random() * 25;
      u.xOff = (Math.random() - 0.5) * 32;
    }
    const centerX = getTrackX(worldZ);
    const groundAtZ = getTerrainHeight(centerX + u.xOff, worldZ);
    const swayX = Math.sin(u.phase) * 2.0;
    const riseY = Math.cos(u.phase * 0.7) * 0.6;

    sp.position.set(
      centerX + u.xOff + swayX,
      groundAtZ + u.yOff + riseY,
      worldZ
    );
  }
  // Animasikan 3 material bersama saja (jauh lebih ringan di mobile GPU)
  if (advanceAnim) {
    for (let m = 0; m < smokeMaterials.length; m++) {
      const mat = smokeMaterials[m];
      mat.opacity = 0.16 + 0.06 * Math.sin(_smokeClock * 0.9 + m * 2.1);
    }
  }
  smokeVeilDome.position.set(state.x, state.y - 16, state.z);
  if (advanceAnim) smokeVeilDome.rotation.y += dt * 0.012;
}

export function applyFogState() {
  if (state.fogEnabled) {
    sharedSceneFog.color.copy(sceneFogColor);
    scene.fog = sharedSceneFog;
    smokeVeilDome.visible = true;
    smokeGroup.visible = true;
    updateSmokeSprites(0, false);
  } else {
    scene.fog = null;
    smokeVeilDome.visible = false;
    smokeGroup.visible = false;
  }
  for (let m = 0; m < smokeMaterials.length; m++) {
    smokeMaterials[m].fog = state.fogEnabled;
  }
}

export function syncMenuToggles() {
  toggleAudioModal.textContent = state.audioEnabled ? 'AKTIF' : 'MATI';
  toggleAudioModal.classList.toggle('active', state.audioEnabled);
  toggleDomeModal.classList.toggle('active', state.customDomeActive);
  if (skyPresetSelect) skyPresetSelect.value = state.customDomeActive ? 'custom' : runtime.currentSkyPreset;
  if (skyPresetLabel) {
    if (state.customDomeActive) {
      skyPresetLabel.textContent = 'Kustom';
    } else {
      const baseName = SKY_PRESETS[runtime.currentSkyPreset] ? SKY_PRESETS[runtime.currentSkyPreset].name : 'Pagi Emas';
      skyPresetLabel.textContent = runtime.skyLoadFailed ? `${baseName} (Gradasi)` : baseName;
    }
  }
  if (toggleFogCheckbox) toggleFogCheckbox.checked = !!state.fogEnabled;
  if (fovSlider) fovSlider.value = String(state.fovDeg);
  if (fovVal) fovVal.textContent = `${state.fovDeg}°`;
  if (domePitchSlider) domePitchSlider.value = String(state.domePitchDeg);
  if (domeYawSlider) domeYawSlider.value = String(state.domeYawDeg);
  if (gameSharpnessSlider) gameSharpnessSlider.value = String(state.gameSharpness);
  if (gameBrightnessSlider) gameBrightnessSlider.value = String(state.gameBrightness ?? 100);
  if (sunAngleSlider) sunAngleSlider.value = String(state.sunAngleDeg ?? 36);
  applyDomeTransform();
  const menuBestDist = document.getElementById('menuBestDist');
  const menuBestDistTop = document.getElementById('menuBestDistTop');
  const bestText = `${Math.floor(runtime.bestDistance || 0).toLocaleString('id-ID')} m`;
  if (menuBestDist) menuBestDist.textContent = bestText;
  if (menuBestDistTop) menuBestDistTop.textContent = bestText;

  const activeSkyName = state.customDomeActive
    ? 'Kustom'
    : (SKY_PRESETS[runtime.currentSkyPreset] ? SKY_PRESETS[runtime.currentSkyPreset].name : 'Pagi Emas');
  const menuSkyName = document.getElementById('menuSkyName');
  const menuSkyLabel = document.getElementById('menuSkyLabel');
  if (menuSkyName) menuSkyName.textContent = activeSkyName;
  if (menuSkyLabel) menuSkyLabel.textContent = activeSkyName;

  const audioOnIcon = document.getElementById('menuAudioOnIcon');
  const audioOffIcon = document.getElementById('menuAudioOffIcon');
  if (audioOnIcon) audioOnIcon.style.display = state.audioEnabled ? 'block' : 'none';
  if (audioOffIcon) audioOffIcon.style.display = state.audioEnabled ? 'none' : 'block';

  document.querySelectorAll('.ts-sky-card').forEach((card) => {
    const isAct = !state.customDomeActive && card.dataset.sky === runtime.currentSkyPreset;
    card.classList.toggle('active', isAct);
  });

  applyColorSharpness();
}

document.getElementById('btnRide').addEventListener('click', (e) => {
  e.stopPropagation();
  initAudio();
  resetRun();
  state.started = true;
  state.waitingFirstTouch = true;
  state.speed = 0;
  state.menuCamYaw = 0;
  state.menuCamPitch = 0;
  if (startTapPrompt) startTapPrompt.classList.add('show');
  titleScreen.classList.add('hidden');
  document.getElementById('hud').style.opacity = '1';
  document.getElementById('pauseBtnGroup').style.visibility = 'visible';
  runtime.lastTime = performance.now();
});

document.getElementById('btnOpenSettings').addEventListener('click', (e) => {
  e.stopPropagation();
  syncMenuToggles();
  settingsModal.classList.add('show');
});

document.getElementById('btnOpenAbout').addEventListener('click', (e) => {
  e.stopPropagation();
  aboutModal.classList.add('show');
});

document.getElementById('btnCloseSettings').addEventListener('click', (e) => {
  e.stopPropagation();
  settingsModal.classList.remove('show');
});

document.getElementById('btnCloseAbout').addEventListener('click', (e) => {
  e.stopPropagation();
  aboutModal.classList.remove('show');
});

toggleAudioModal.addEventListener('click', (e) => {
  e.stopPropagation();
  initAudio();
  state.audioEnabled = !state.audioEnabled;
  syncMenuToggles();
});

if (skyPresetSelect) {
  skyPresetSelect.addEventListener('change', (e) => {
    e.stopPropagation();
    const val = e.target.value;
    if (val === 'custom') {
      skyPresetSelect.value = state.customDomeActive ? 'custom' : runtime.currentSkyPreset;
      domeFileInput.click();
    } else {
      applyPresetSkyAsset(val);
      const preset = SKY_PRESETS[val];
      if (preset && preset.defaults) {
        const d = preset.defaults;
        state.fogEnabled = !!d.fogEnabled;
        state.fovDeg = d.fovDeg;
        state.gameSharpness = d.gameSharpness;
        state.gameBrightness = d.gameBrightness;
        state.sunAngleDeg = d.sunAngleDeg;
        state.domePitchDeg = d.domePitchDeg;
        state.domeYawDeg = d.domeYawDeg;
        applyFogState();
        updateViewportLayout();
        applyDomeTransform();
        applyColorSharpness(true);
        saveSettings({ skyPreset: val, ...d });
      } else {
        saveSettings({ skyPreset: val });
      }
      syncMenuToggles();
    }
  });
}

toggleDomeModal.addEventListener('click', (e) => {
  e.stopPropagation();
  domeFileInput.click();
});

if (toggleFogCheckbox) {
  toggleFogCheckbox.addEventListener('change', (e) => {
    e.stopPropagation();
    state.fogEnabled = !!e.target.checked;
    applyFogState();
    syncMenuToggles();
  });
}

if (fovSlider) {
  fovSlider.addEventListener('input', (e) => {
    e.stopPropagation();
    state.fovDeg = Number(e.target.value) || 94;
    if (fovVal) fovVal.textContent = `${state.fovDeg}°`;
    updateViewportLayout();
  });
}

if (domePitchSlider) {
  domePitchSlider.addEventListener('input', (e) => {
    e.stopPropagation();
    state.domePitchDeg = Number(e.target.value) || 0;
    applyDomeTransform();
  });
}

if (domeYawSlider) {
  domeYawSlider.addEventListener('input', (e) => {
    e.stopPropagation();
    state.domeYawDeg = Number(e.target.value);
    applyDomeTransform();
  });
}

if (gameBrightnessSlider) {
  gameBrightnessSlider.addEventListener('input', (e) => {
    state.gameBrightness = Number(e.target.value) || 100;
    applyColorSharpness(true);
    saveSettings({ gameBrightness: state.gameBrightness });
  });
}
if (sunAngleSlider) {
  sunAngleSlider.addEventListener('input', (e) => {
    state.sunAngleDeg = Number(e.target.value) || 0;
    if (sunAngleVal) sunAngleVal.textContent = `${Math.round(state.sunAngleDeg)}°`;
    saveSettings({ sunAngleDeg: state.sunAngleDeg });
  });
}
if (gameSharpnessSlider) {
  gameSharpnessSlider.addEventListener('input', (e) => {
    e.stopPropagation();
    state.gameSharpness = Number(e.target.value) || 100;
    applyColorSharpness(true);
  });
}

document.getElementById('btnRestartCrash').addEventListener('click', (e) => {
  e.stopPropagation();
  initAudio();
  state.started = true;
  resetRun();
  state.waitingFirstTouch = true;
  state.speed = 0;
  if (startTapPrompt) startTapPrompt.classList.add('show');
  document.getElementById('pauseBtnGroup').style.visibility = 'visible';
});

const fsBtns = [
  document.getElementById('btnFullscreen'),
  document.getElementById('btnFullscreenPause')
].filter(Boolean);
if (fsBtns.length) {
  const syncFullscreenBtn = () => {
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    fsBtns.forEach(btn => {
      btn.classList.toggle('active', isFs);
      btn.title = isFs ? 'Keluar Layar Penuh' : 'Layar Penuh';
    });
    document.querySelectorAll('.fs-icon-expand').forEach(el => { el.style.display = isFs ? 'none' : ''; });
    document.querySelectorAll('.fs-icon-compress').forEach(el => { el.style.display = isFs ? '' : 'none'; });
    updateViewportLayout();
    setTimeout(updateViewportLayout, 80);
    setTimeout(updateViewportLayout, 260);
  };
  const onToggleFullscreen = (e) => {
    e.stopPropagation();
    const docEl = document.documentElement;
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs) {
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
          docEl.requestFullscreen().catch(() => {});
        });
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  };
  fsBtns.forEach(btn => btn.addEventListener('click', onToggleFullscreen));
  document.addEventListener('fullscreenchange', syncFullscreenBtn);
  document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);
}

const rotateBtns = [
  document.getElementById('btnRotate'),
  document.getElementById('btnRotatePause')
].filter(Boolean);
if (rotateBtns.length) {
  const syncRotateBtn = () => {
    const isLandscape = window.innerWidth > window.innerHeight;
    rotateBtns.forEach(btn => {
      btn.classList.toggle('active', isLandscape);
      btn.title = isLandscape ? 'Ubah ke Mode Potret' : 'Ubah ke Mode Landscape';
    });
  };
  syncRotateBtn();
  window.addEventListener('resize', syncRotateBtn);
  window.addEventListener('orientationchange', () => {
    syncRotateBtn();
    setTimeout(updateViewportLayout, 120);
  });

  const onToggleRotate = async (e) => {
    e.stopPropagation();
    const currentlyLandscape = window.innerWidth > window.innerHeight;
    const targetOrientation = currentlyLandscape ? 'portrait' : 'landscape';

    // Dukungan Android WebView Bridge jika tersedia
    if (window.AndroidBridge) {
      if (targetOrientation === 'landscape' && typeof window.AndroidBridge.setLandscape === 'function') {
        window.AndroidBridge.setLandscape();
      } else if (targetOrientation === 'portrait' && typeof window.AndroidBridge.setPortrait === 'function') {
        window.AndroidBridge.setPortrait();
      }
    }

    // Coba Screen Orientation API (otomatis masuk fullscreen jika diwajibkan browser)
    const docEl = document.documentElement;
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    try {
      if (!isFs && targetOrientation === 'landscape' && docEl.requestFullscreen) {
        await docEl.requestFullscreen({ navigationUI: 'hide' }).catch(() => docEl.requestFullscreen().catch(() => {}));
      }
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock(targetOrientation);
      }
    } catch (err) {
      // Fallback jika device/browser mengunci rotasi sistem
    }

    setTimeout(() => {
      syncRotateBtn();
      updateViewportLayout();
    }, 140);
  };
  rotateBtns.forEach(btn => btn.addEventListener('click', onToggleRotate));
}

const pauseModal = document.getElementById('pauseModal');
const btnPauseEl = document.getElementById('btnPause');
function togglePause() {
  if (!state.started || state.crashed) return;
  if (state.paused) {
    state.paused = false;
    pauseModal.classList.remove('show');
    runtime.lastTime = performance.now();
  } else {
    state.paused = true;
    mouseGestureActive = false;
    gestureTouchId = null;
    state.steerInput = 0;
    state.braking = false;
    touchRing.style.display = 'none';
    const distNow = Math.max(0, Math.floor(-state.z));
    if (distNow > (runtime.bestDistance || 0)) runtime.bestDistance = distNow;
    saveBestDistance(runtime.bestDistance);
    const pDist = document.getElementById('pauseDistVal');
    const pBest = document.getElementById('pauseBestVal');
    if (pDist) pDist.textContent = `${distNow.toLocaleString('id-ID')} m`;
    if (pBest) pBest.textContent = `${Math.floor(runtime.bestDistance || 0).toLocaleString('id-ID')} m`;
    pauseModal.classList.add('show');
  }
}
btnPauseEl.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePause();
});
document.getElementById('btnResumePause').addEventListener('click', (e) => {
  e.stopPropagation();
  state.paused = false;
  pauseModal.classList.remove('show');
  runtime.lastTime = performance.now();
});
document.getElementById('btnRestartPause').addEventListener('click', (e) => {
  e.stopPropagation();
  state.paused = false;
  state.started = true;
  pauseModal.classList.remove('show');
  resetRun();
  state.waitingFirstTouch = true;
  state.speed = 0;
  if (startTapPrompt) startTapPrompt.classList.add('show');
  document.getElementById('pauseBtnGroup').style.visibility = 'visible';
});
document.getElementById('btnSettingsPause').addEventListener('click', (e) => {
  e.stopPropagation();
  syncMenuToggles();
  settingsModal.classList.add('show');
});
document.getElementById('btnAboutPause').addEventListener('click', (e) => {
  e.stopPropagation();
  aboutModal.classList.add('show');
});

window.addEventListener('resize', updateViewportLayout);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', updateViewportLayout);
}


export function clearGestureState() {
  gestureTouchId = null;
  mouseGestureActive = false;
  if (touchRing) touchRing.style.display = 'none';
}


const btnMenuAudio = document.getElementById('btnMenuAudio');
if (btnMenuAudio) {
  btnMenuAudio.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    state.audioEnabled = !state.audioEnabled;
    syncMenuToggles();
  });
}

document.querySelectorAll('.ts-sky-card').forEach((card) => {
  card.addEventListener('click', (e) => {
    e.stopPropagation();
    const val = card.dataset.sky;
    if (!val || !SKY_PRESETS[val]) return;
    applyPresetSkyAsset(val);
    const d = SKY_PRESETS[val].defaults;
    if (d) {
      state.fogEnabled = !!d.fogEnabled;
      state.fovDeg = d.fovDeg;
      state.gameSharpness = d.gameSharpness;
      state.gameBrightness = d.gameBrightness;
      state.sunAngleDeg = d.sunAngleDeg;
      state.domePitchDeg = d.domePitchDeg;
      state.domeYawDeg = d.domeYawDeg;
      applyFogState();
      updateViewportLayout();
      applyDomeTransform();
      applyColorSharpness(true);
      saveSettings({ skyPreset: val, ...d });
    } else {
      saveSettings({ skyPreset: val });
    }
    syncMenuToggles();
  });
});


function goToMainMenu() {
  const distNow = Math.max(0, Math.floor(-state.z));
  if (distNow > (runtime.bestDistance || 0)) runtime.bestDistance = distNow;
  saveBestDistance(runtime.bestDistance);
  state.paused = false;
  state.started = false;
  state.waitingFirstTouch = false;
  state.crashed = false;
  state.speed = 0;
  pauseModal.classList.remove('show');
  const cm = document.getElementById('crashModal');
  if (cm) cm.style.display = 'none';
  if (startTapPrompt) startTapPrompt.classList.remove('show');
  document.getElementById('hud').style.opacity = '0';
  document.getElementById('pauseBtnGroup').style.visibility = 'hidden';
  resetRun();
  state.started = false;
  state.speed = 0;
  state.menuCamYaw = 0;
  state.menuCamPitch = 0;
  syncMenuToggles();
  titleScreen.classList.remove('hidden');
}

const btnHomePause = document.getElementById('btnHomePause');
if (btnHomePause) {
  btnHomePause.addEventListener('click', (e) => {
    e.stopPropagation();
    goToMainMenu();
  });
}

const btnHomeCrash = document.getElementById('btnHomeCrash');
if (btnHomeCrash) {
  btnHomeCrash.addEventListener('click', (e) => {
    e.stopPropagation();
    goToMainMenu();
  });
}


// Drag kamera 360° horizontal (vertikal terbatas) HANYA saat di menu awal
let _menuDragActive = false; state.menuDragging = false;
let _menuDragLastX = 0;
let _menuDragLastY = 0;
function isMenuControlTarget(el) {
  return !!(el && el.closest && el.closest('.dh-dock, .dh-top, button, a, input, select, .sub-modal'));
}
titleScreen.addEventListener('touchstart', (e) => {
  if (state.started || isMenuControlTarget(e.target) || !e.touches.length) return;
  _menuDragActive = true; state.menuDragging = true;
  _menuDragLastX = e.touches[0].clientX;
  _menuDragLastY = e.touches[0].clientY;
}, { passive: true });
titleScreen.addEventListener('touchmove', (e) => {
  if (!_menuDragActive || state.started || !e.touches.length) return;
  const dx = e.touches[0].clientX - _menuDragLastX;
  const dy = e.touches[0].clientY - _menuDragLastY;
  _menuDragLastX = e.touches[0].clientX;
  _menuDragLastY = e.touches[0].clientY;
  state.menuCamYaw = (state.menuCamYaw || 0) + dx * 0.0055;
  state.menuCamPitch = Math.max(-0.38, Math.min(0.45, (state.menuCamPitch || 0) + dy * 0.0038));
}, { passive: true });
titleScreen.addEventListener('touchend', () => { _menuDragActive = false; state.menuDragging = false; });
titleScreen.addEventListener('touchcancel', () => { _menuDragActive = false; state.menuDragging = false; });

titleScreen.addEventListener('mousedown', (e) => {
  if (state.started || isMenuControlTarget(e.target)) return;
  _menuDragActive = true; state.menuDragging = true;
  _menuDragLastX = e.clientX;
  _menuDragLastY = e.clientY;
});
window.addEventListener('mousemove', (e) => {
  if (!_menuDragActive || state.started) return;
  const dx = e.clientX - _menuDragLastX;
  const dy = e.clientY - _menuDragLastY;
  _menuDragLastX = e.clientX;
  _menuDragLastY = e.clientY;
  state.menuCamYaw = (state.menuCamYaw || 0) + dx * 0.0055;
  state.menuCamPitch = Math.max(-0.38, Math.min(0.45, (state.menuCamPitch || 0) + dy * 0.0038));
});
window.addEventListener('mouseup', () => { _menuDragActive = false; state.menuDragging = false; });
