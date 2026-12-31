import { state } from '../core/config.js';
import { scene } from '../core/scene.js';
import { getTerrainHeight, isInBridgeZone } from './trackMath.js';

// ==========================================
// EFEK DEBU TANAH RINGAN (1 DRAW CALL POINTS)
// ==========================================
function createDustPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(225, 200, 168, 0.85)');
  g.addColorStop(0.45, 'rgba(186, 152, 114, 0.48)');
  g.addColorStop(1.0, 'rgba(155, 122, 86, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

const DUST_COUNT = 24;
const positions = new Float32Array(DUST_COUNT * 3);
const velocities = new Float32Array(DUST_COUNT * 3);
const life = new Float32Array(DUST_COUNT);

for (let i = 0; i < DUST_COUNT; i++) {
  positions[i * 3 + 1] = -9999;
  life[i] = 0;
}

const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

export const dustMat = new THREE.PointsMaterial({
  map: createDustPuffTexture(),
  color: 0xc9ab84,
  size: 0.78,
  transparent: true,
  opacity: 0.42,
  depthWrite: false,
  sizeAttenuation: true
});

export const dustPoints = new THREE.Points(dustGeo, dustMat);
dustPoints.frustumCulled = false;
scene.add(dustPoints);

let _nextDust = 0;
let _emitAccum = 0;

export function updateDirtDust(dt, isBraking, steerStrength = 0) {
  const onGround = state.grounded && !state.crashed && state.started && !state.paused;
  const onBridge = isInBridgeZone(state.z);
  const speed = state.speed || 0;

  if (onGround && !onBridge && speed > 5) {
    const intensity = (isBraking ? 1.8 : 0.45) + Math.min(1.4, Math.abs(steerStrength) * 1.1) + Math.min(0.8, speed / 34);
    const emitRate = Math.min(28, 7 * intensity);
    _emitAccum += dt * emitRate;

    while (_emitAccum >= 1) {
      _emitAccum -= 1;
      const i = _nextDust;
      _nextDust = (_nextDust + 1) % DUST_COUNT;
      const i3 = i * 3;
      const sideSpread = (Math.random() - 0.5) * 0.55;
      const spawnX = state.x + sideSpread;
      const spawnZ = state.z - 0.65 - Math.random() * 0.45;
      const groundY = getTerrainHeight(spawnX, spawnZ);

      positions[i3] = spawnX;
      positions[i3 + 1] = groundY + 0.14 + Math.random() * 0.16;
      positions[i3 + 2] = spawnZ;

      velocities[i3] = -steerStrength * 1.4 + (Math.random() - 0.5) * 1.3;
      velocities[i3 + 1] = 0.65 + Math.random() * 0.95;
      velocities[i3 + 2] = 2.2 + Math.random() * 2.5 + (isBraking ? 1.2 : 0);
      life[i] = 0.42 + Math.random() * 0.36;
    }
  } else {
    _emitAccum = 0;
  }

  for (let i = 0; i < DUST_COUNT; i++) {
    if (life[i] <= 0) continue;
    const i3 = i * 3;
    life[i] -= dt;
    if (life[i] <= 0) {
      positions[i3 + 1] = -9999;
    } else {
      positions[i3] += velocities[i3] * dt;
      positions[i3 + 1] += velocities[i3 + 1] * dt;
      positions[i3 + 2] += velocities[i3 + 2] * dt;
      velocities[i3] *= 0.94;
      velocities[i3 + 1] *= 0.96;
      velocities[i3 + 2] *= 0.92;
    }
  }

  dustGeo.attributes.position.needsUpdate = true;
}
