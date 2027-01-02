// ==========================================
// 1. KONFIGURASI & STATE GAME
// ==========================================
export const TRACK_HALF_WIDTH = 2.85;

export const state = {
  x: 0,
  y: 0,
  z: 0,
  vy: 0,
  speed: 13,
  heading: 0,
  steerInput: 0,
  steerSmooth: 0,
  pedaling: false,
  pedalPulseTimer: 0,
  braking: false,
  brakePulseTimer: 0,
  grounded: true,
  landingCompress: 0,
  rampCooldown: 0,
  started: false,
  waitingFirstTouch: false,
  menuCamYaw: 0,
  menuDragging: false,
  menuCamPitch: 0,
  paused: false,
  crashed: false,
  crashType: 'BARRIER',
  crashSide: 1,
  crashTimer: 0,
  crashModalShown: false,
  camThrowActive: false,
  camThrowProgress: 0,
  camThrowDuration: 0.65,
  camThrowStartX: 0,
  camThrowStartY: 0,
  camThrowStartZ: 0,
  camThrowTargetX: 0,
  camThrowTargetY: 0,
  camThrowTargetZ: 0,
  camThrowArc: 0.65,
  audioEnabled: true,
  customDomeActive: false,
  fogEnabled: false,
  gameSharpness: 120,
  gameBrightness: 110,
  sunAngleDeg: -110,
  fovDeg: 125,
  domePitchDeg: 0,
  domeYawDeg: 125
};

export const keys = { left: false, right: false, up: false, down: false };


/**
 * Shared mutable runtime flags across ES modules
 * (avoids read-only live-binding errors on cross-module reassignment).
 */
export const runtime = {
  detachedActive: false,
  worldAnimTime: 0,
  lastTime: performance.now(),
  currentSkyPreset: 'assets/sky_slamet_golden.webp',
  skyLoadFailed: false,
  bestDistance: 0,
  graphicsQuality: 'low',
};
