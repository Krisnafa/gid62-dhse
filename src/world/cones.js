import { TRACK_HALF_WIDTH, state } from '../core/config.js';
import { scene } from '../core/scene.js';
import { getTrackX, getTerrainHeight, isInBridgeZone } from './trackMath.js';

// ==========================================
// RINTANGAN CONE ORANYE-PUTIH (TIAP 100-150M RANDOM)
// ==========================================
const CONE_POOL = 6;
const cones = [];

const baseGeo = new THREE.BoxGeometry(0.46, 0.055, 0.46);
const baseMat = new THREE.MeshLambertMaterial({ color: 0x1e2226 });
const bodyGeo = new THREE.CylinderGeometry(0.055, 0.19, 0.66, 12);
const orangeMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
const stripeLowGeo = new THREE.CylinderGeometry(0.118, 0.145, 0.11, 12);
const stripeHighGeo = new THREE.CylinderGeometry(0.078, 0.104, 0.095, 12);
const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

function createConeMesh() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.0275;
  base.castShadow = true;
  base.receiveShadow = true;

  const body = new THREE.Mesh(bodyGeo, orangeMat);
  body.position.y = 0.36;
  body.castShadow = true;

  const stripeLow = new THREE.Mesh(stripeLowGeo, whiteMat);
  stripeLow.position.y = 0.25;

  const stripeHigh = new THREE.Mesh(stripeHighGeo, whiteMat);
  stripeHigh.position.y = 0.47;

  g.add(base, body, stripeLow, stripeHigh);
  return g;
}

for (let i = 0; i < CONE_POOL; i++) {
  const mesh = createConeMesh();
  scene.add(mesh);
  cones.push({
    mesh,
    x: 0,
    y: 0,
    z: 0,
    knocked: false,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    rz: 0,
    hitCooldown: 0
  });
}

let _furthestConeZ = -120;

function pickSafeConeZ(afterZ) {
  let z = afterZ - (100 + Math.random() * 50);
  // Hindari menaruh cone di dalam zona jembatan sempit
  let tries = 0;
  while (isInBridgeZone(z, 16) && tries < 6) {
    z -= 45 + Math.random() * 35;
    tries++;
  }
  return z;
}

function placeCone(c, targetZ) {
  const laneMax = Math.max(0.9, TRACK_HALF_WIDTH - 0.95);
  const laneOffset = (Math.random() - 0.5) * 2 * laneMax;
  const cx = getTrackX(targetZ) + laneOffset;
  const cy = getTerrainHeight(cx, targetZ);

  c.z = targetZ;
  c.x = cx;
  c.y = cy;
  c.knocked = false;
  c.vx = 0;
  c.vy = 0;
  c.vz = 0;
  c.rx = 0;
  c.rz = 0;
  c.hitCooldown = 0;

  c.mesh.position.set(cx, cy, targetZ);
  c.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
}

export function resetCones() {
  _furthestConeZ = -40;
  for (let i = 0; i < cones.length; i++) {
    const nextZ = pickSafeConeZ(_furthestConeZ);
    placeCone(cones[i], nextZ);
    _furthestConeZ = nextZ;
  }
}

export function updateCones(dt) {
  for (let i = 0; i < cones.length; i++) {
    const c = cones[i];
    if (c.hitCooldown > 0) c.hitCooldown -= dt;

    // Recycle cone yang sudah terlewati di belakang pemain
    if (c.z > state.z + 24) {
      let minZ = state.z - 80;
      for (let j = 0; j < cones.length; j++) {
        if (cones[j].z < minZ) minZ = cones[j].z;
      }
      placeCone(c, pickSafeConeZ(minZ));
      continue;
    }

    if (c.knocked) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.vy -= 14.5 * dt;
      const floorY = getTerrainHeight(c.x, c.z);
      if (c.y < floorY) {
        c.y = floorY;
        c.vy *= -0.25;
        c.vx *= 0.72;
        c.vz *= 0.72;
      }
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.z += c.rz * dt;
      continue;
    }

    // Tabrakan ringan: cone terpental & kecepatan sedikit berkurang
    if (
      state.started &&
      !state.paused &&
      !state.crashed &&
      state.grounded &&
      c.hitCooldown <= 0 &&
      Math.abs(state.x - c.x) < 0.68 &&
      Math.abs(state.z - c.z) < 0.85
    ) {
      c.knocked = true;
      c.hitCooldown = 0.6;
      const side = Math.sign(c.x - state.x) || (Math.random() > 0.5 ? 1 : -1);
      c.vx = side * (3.2 + Math.random() * 2.2);
      c.vy = 3.8 + Math.random() * 1.4;
      c.vz = -Math.max(4.0, state.speed * 0.55);
      c.rx = -6.5 - Math.random() * 3.5;
      c.rz = -side * (5.5 + Math.random() * 3.5);
      state.speed = Math.max(4.5, state.speed * 0.78);
    }
  }
}
