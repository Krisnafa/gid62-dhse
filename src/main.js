import { state, runtime } from './core/config.js';
import { loadSettings, loadBestDistance } from './core/storage.js';
import { applyGraphicsQuality } from './core/scene.js';
import { SKY_PRESETS, applyPresetSkyAsset } from './world/skyDome.js';
import { populateWorld } from './world/vegetation.js';
import { initBridge } from './world/bridge.js';
import { registerUiHooks } from './systems/uiHooks.js';
import { resetWorldPositions, resetRun } from './systems/worldReset.js';
import {
  skyPresetLabel,
  syncMenuToggles,
  applyFogState,
  applyColorSharpness,
  clearGestureState,
} from './systems/controlsAndUI.js';
import { updateViewportLayout } from './core/viewport.js';
import { startGameLoop } from './systems/gameLoop.js';

// Pulihkan preferensi pemain & jarak terbaik dari localStorage
const saved = loadSettings();
runtime.bestDistance = loadBestDistance();
if (saved.skyPreset && SKY_PRESETS[saved.skyPreset]) {
  runtime.currentSkyPreset = saved.skyPreset;
}
if (typeof saved.fogEnabled === 'boolean') {
  state.fogEnabled = saved.fogEnabled;
}
if (Number.isFinite(saved.fovDeg)) {
  state.fovDeg = Math.min(115, Math.max(60, saved.fovDeg));
}
if (Number.isFinite(saved.gameSharpness)) {
  state.gameSharpness = Math.min(200, Math.max(50, saved.gameSharpness));
}
if (Number.isFinite(saved.gameBrightness)) {
  state.gameBrightness = Math.min(160, Math.max(60, saved.gameBrightness));
}
if (Number.isFinite(saved.sunAngleDeg)) {
  state.sunAngleDeg = Math.min(180, Math.max(-180, saved.sunAngleDeg));
}
if (saved.graphicsQuality === 'high' || saved.graphicsQuality === 'low') {
  runtime.graphicsQuality = saved.graphicsQuality;
}

// Daftarkan hook UI agar modul world tidak punya ketergantungan siklik
registerUiHooks({
  skyPresetLabel,
  syncMenuToggles,
  resetWorldPositions,
  applyFogState,
  applyColorSharpness,
  clearGestureState,
});

// Terapkan tier grafis & inisialisasi dunia
applyGraphicsQuality(runtime.graphicsQuality);
populateWorld();
initBridge();
resetRun();
state.started = false;
state.speed = 0;
applyPresetSkyAsset(runtime.currentSkyPreset);
applyFogState();
applyColorSharpness(true);
syncMenuToggles();
updateViewportLayout();

// Mulai game loop 60 FPS
startGameLoop();
