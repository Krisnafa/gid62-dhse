import { scene } from '../core/scene.js';
import { createWoodPlankTexture } from './textures.js';
import {
  BRIDGE_INTERVAL,
  BRIDGE_LENGTH,
  BRIDGE_HALF_WIDTH,
  RAVINE_DEPTH,
  getActiveBridgeIndex,
  getTrackX,
  getTrackY,
} from './trackMath.js';

// ==========================================
// 8C. JEMBATAN KAYU SEMPIT, JURANG V, KABUT & ALIRAN SUNGAI
// ==========================================
const PLANK_STEP = 0.86;
const PLANK_COUNT = Math.ceil((BRIDGE_LENGTH + 4) / PLANK_STEP);
const BEAM_STEP = 6.0;
const BEAM_COUNT = Math.ceil((BRIDGE_LENGTH + 4) / BEAM_STEP);
const PIER_STEP = 12.5;
const PIER_COUNT = Math.ceil((BRIDGE_LENGTH + 2) / PIER_STEP);
const FOG_COUNT = 26;
const RIVER_SEGMENTS = 64;
const RIVER_HALF_WIDTH = 5.4;

const bridgeGroup = new THREE.Group();
scene.add(bridgeGroup);

let plankMesh = null;
let beamMesh = null;
let pierMesh = null;
let warnPostMesh = null;
let riverMesh = null;
let riverTex = null;
let fogSprites = [];
let builtBridgeIndex = -1;

const _dummy = new THREE.Object3D();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _zAxis = new THREE.Vector3(0, 0, 1);

function createRavineMistTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0, 'rgba(218, 228, 232, 0.72)');
  g.addColorStop(0.45, 'rgba(186, 202, 210, 0.44)');
  g.addColorStop(0.8, 'rgba(148, 166, 176, 0.16)');
  g.addColorStop(1, 'rgba(120, 138, 148, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function createRiverWaterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Gradasi dasar air sungai pegunungan
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#1e3a42');
  g.addColorStop(0.18, '#0f5c6e');
  g.addColorStop(0.5, '#19788e');
  g.addColorStop(0.82, '#0f5c6e');
  g.addColorStop(1.0, '#1e3a42');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Riak & buih putih aliran air
  for (let i = 0; i < 90; i++) {
    const x = 16 + Math.random() * 224;
    const y = Math.random() * 512;
    const w = 3 + Math.random() * 10;
    const h = 18 + Math.random() * 58;
    const alpha = 0.08 + Math.random() * 0.22;
    ctx.fillStyle = i % 3 === 0
      ? `rgba(232, 246, 252, ${alpha})`
      : `rgba(125, 211, 232, ${alpha * 0.7})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

export function initBridge() {
  if (plankMesh) return;
  const woodTex = createWoodPlankTexture();

  // Papan kayu sempit (lebar total ~1.24m)
  const plankGeo = new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + 0.08, 0.12, 0.64);
  const plankMat = new THREE.MeshLambertMaterial({ map: woodTex });
  const bridgeTexLoader = new THREE.TextureLoader();
  plankMesh = new THREE.InstancedMesh(plankGeo, plankMat, PLANK_COUNT);
  plankMesh.castShadow = true;
  plankMesh.receiveShadow = true;
  bridgeGroup.add(plankMesh);

  // Balok penyangga memanjang kiri & kanan (di bawah dek, tanpa pagar!)
  const beamGeo = new THREE.BoxGeometry(0.16, 0.24, 1.0);
  const beamMat = new THREE.MeshLambertMaterial({ color: 0x3b2615 });
  beamMesh = new THREE.InstancedMesh(beamGeo, beamMat, BEAM_COUNT * 2);
  beamMesh.castShadow = true;
  beamMesh.receiveShadow = true;
  bridgeGroup.add(beamMesh);

  // Tiang penyangga tinggi masuk ke dasar jurang V
  const pierGeo = new THREE.BoxGeometry(0.28, 44, 0.28);
  const pierMat = new THREE.MeshLambertMaterial({ color: 0x2e1e12 });
  pierMesh = new THREE.InstancedMesh(pierGeo, pierMat, PIER_COUNT * 2);
  bridgeGroup.add(pierMesh);

  // Patok penanda peringatan kuning/amber di mulut jembatan (tanpa pagar sepanjang jembatan)
  const warnGeo = new THREE.BoxGeometry(0.16, 0.92, 0.16);
  const warnMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });
  warnPostMesh = new THREE.InstancedMesh(warnGeo, warnMat, 4);
  bridgeGroup.add(warnPostMesh);

  // Aliran sungai di dasar huruf V jurang
  riverTex = createRiverWaterTexture();
  const riverGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array((RIVER_SEGMENTS + 1) * 2 * 3);
  const rUv = new Float32Array((RIVER_SEGMENTS + 1) * 2 * 2);
  const rIdx = [];
  for (let i = 0; i < RIVER_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    rIdx.push(a, b, c, b, d, c);
  }
  riverGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  riverGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
  riverGeo.setIndex(rIdx);
  const riverMat = new THREE.MeshLambertMaterial({
    map: riverTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  riverMesh = new THREE.Mesh(riverGeo, riverMat);
  bridgeTexLoader.load('assets/textures/river_water.webp', (waterPhoto) => {
    waterPhoto.wrapS = THREE.RepeatWrapping;
    waterPhoto.wrapT = THREE.RepeatWrapping;
    waterPhoto.repeat.set(1, 10);
    waterPhoto.encoding = THREE.sRGBEncoding;
    riverTex = waterPhoto;
    riverMat.map = waterPhoto;
    riverMat.needsUpdate = true;
  });
  bridgeGroup.add(riverMesh);

  // Lapisan kabut tebal di dalam jurang V
  const mistTex = createRavineMistTexture();
  fogSprites = [];
  for (let i = 0; i < FOG_COUNT; i++) {
    const mat = new THREE.SpriteMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      fog: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.userData = {
      t: i / Math.max(1, FOG_COUNT - 1),
      lat: ((i % 5) - 2) * 5.8 + (Math.sin(i * 2.1) * 2.2),
      depth: 8.5 + (i % 4) * 4.2,
      size: 26 + (i % 3) * 10,
      phase: i * 1.17,
    };
    fogSprites.push(sp);
    bridgeGroup.add(sp);
  }

  rebuildBridgeAt(1);
}

function rebuildBridgeAt(k) {
  builtBridgeIndex = k;
  const startDist = k * BRIDGE_INTERVAL - 2;
  const color = new THREE.Color();

  // 1. Susun papan kayu mengikuti tikungan dan kemiringan jalur
  for (let i = 0; i < PLANK_COUNT; i++) {
    const z = -(startDist + i * PLANK_STEP);
    const zNext = z - 0.8;
    const x = getTrackX(z);
    const xNext = getTrackX(zNext);
    const y = getTrackY(z);
    const yNext = getTrackY(zNext);

    const yaw = Math.atan2(xNext - x, zNext - z);
    const pitch = -Math.atan2(yNext - y, Math.hypot(xNext - x, zNext - z));
    const jitter = Math.sin(i * 3.7 + k) * 0.025;

    _dummy.position.set(x + jitter, y - 0.02, z);
    _dummy.rotation.order = 'YXZ';
    _dummy.rotation.set(pitch, yaw, Math.sin(i * 1.9) * 0.014);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    plankMesh.setMatrixAt(i, _dummy.matrix);

    const shade = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(i * 5.3 + k * 2));
    color.setRGB(shade, shade * 0.94, shade * 0.86);
    plankMesh.setColorAt(i, color);
  }
  plankMesh.instanceMatrix.needsUpdate = true;
  if (plankMesh.instanceColor) plankMesh.instanceColor.needsUpdate = true;

  // 2. Balok memanjang kiri-kanan di bawah papan
  let bIdx = 0;
  for (let i = 0; i < BEAM_COUNT; i++) {
    const z0 = -(startDist + i * BEAM_STEP);
    const z1 = z0 - BEAM_STEP;
    const x0 = getTrackX(z0);
    const y0 = getTrackY(z0) - 0.2;
    const x1 = getTrackX(z1);
    const y1 = getTrackY(z1) - 0.2;
    const yaw0 = Math.atan2(x1 - x0, z1 - z0);
    const rightX = Math.cos(yaw0);
    const rightZ = -Math.sin(yaw0);

    for (let s = -1; s <= 1; s += 2) {
      const off = s * (BRIDGE_HALF_WIDTH - 0.16);
      _a.set(x0 + rightX * off, y0, z0 + rightZ * off);
      _b.set(x1 + rightX * off, y1, z1 + rightZ * off);
      _dir.subVectors(_b, _a);
      const len = _dir.length() || BEAM_STEP;
      _dir.divideScalar(len);
      _mid.addVectors(_a, _b).multiplyScalar(0.5);
      _quat.setFromUnitVectors(_zAxis, _dir);
      _scl.set(1, 1, len + 0.12);
      _mat.compose(_mid, _quat, _scl);
      beamMesh.setMatrixAt(bIdx++, _mat);
    }
  }
  beamMesh.instanceMatrix.needsUpdate = true;

  // 3. Tiang penyangga jurang V
  let pIdx = 0;
  for (let i = 0; i < PIER_COUNT; i++) {
    const z = -(startDist + 4 + i * PIER_STEP);
    const x = getTrackX(z);
    const y = getTrackY(z);
    const yaw = Math.atan2(getTrackX(z - 1) - x, -1);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    for (let s = -1; s <= 1; s += 2) {
      const off = s * (BRIDGE_HALF_WIDTH - 0.16);
      _dummy.position.set(x + rightX * off, y - 22.0, z + rightZ * off);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pierMesh.setMatrixAt(pIdx++, _dummy.matrix);
    }
  }
  pierMesh.instanceMatrix.needsUpdate = true;

  // 4. Patok peringatan kuning/amber di pintu masuk jembatan
  const warnDists = [startDist - 3.5, startDist + BRIDGE_LENGTH + 4.5];
  let wIdx = 0;
  for (let d = 0; d < warnDists.length; d++) {
    const z = -warnDists[d];
    const x = getTrackX(z);
    const y = getTrackY(z);
    for (let s = -1; s <= 1; s += 2) {
      _dummy.position.set(x + s * (BRIDGE_HALF_WIDTH + 0.52), y + 0.42, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      warnPostMesh.setMatrixAt(wIdx++, _dummy.matrix);
    }
  }
  warnPostMesh.instanceMatrix.needsUpdate = true;

  // 5. Bangun permukaan aliran sungai di dasar jurang V
  if (riverMesh) {
    const rPosAttr = riverMesh.geometry.attributes.position;
    const rUvAttr = riverMesh.geometry.attributes.uv;
    const riverStart = k * BRIDGE_INTERVAL + 18;
    const riverLen = BRIDGE_LENGTH - 36;
    for (let i = 0; i <= RIVER_SEGMENTS; i++) {
      const t = i / RIVER_SEGMENTS;
      const z = -(riverStart + t * riverLen);
      const cx = getTrackX(z);
      const cy = getTrackY(z) - RAVINE_DEPTH + 10.5;
      const vIdx = i * 2;
      rPosAttr.setXYZ(vIdx, cx - RIVER_HALF_WIDTH, cy, z);
      rPosAttr.setXYZ(vIdx + 1, cx + RIVER_HALF_WIDTH, cy, z);
      rUvAttr.setXY(vIdx, 0, t);
      rUvAttr.setXY(vIdx + 1, 1, t);
    }
    rPosAttr.needsUpdate = true;
    rUvAttr.needsUpdate = true;
    riverMesh.geometry.computeVertexNormals();
  }

  // 6. Posisikan kabut tebal di dalam jurang V
  for (let i = 0; i < fogSprites.length; i++) {
    const sp = fogSprites[i];
    const ud = sp.userData;
    const z = -(k * BRIDGE_INTERVAL + ud.t * BRIDGE_LENGTH);
    const x = getTrackX(z) + ud.lat;
    const y = getTrackY(z) - ud.depth;
    sp.position.set(x, y, z);
    sp.scale.set(ud.size, ud.size * 0.62, 1);
  }
}

export function updateBridge(playerZ, animTime = 0) {
  if (!plankMesh) return;
  const targetK = getActiveBridgeIndex(playerZ);
  if (targetK !== builtBridgeIndex) {
    rebuildBridgeAt(targetK);
  }
  // Animasi aliran air sungai
  if (riverTex) {
    riverTex.offset.y = -(animTime * 0.48) % 1;
  }
  // Kabut jurang bergulung pelan
  const k = builtBridgeIndex;
  for (let i = 0; i < fogSprites.length; i++) {
    const sp = fogSprites[i];
    const ud = sp.userData;
    const z = -(k * BRIDGE_INTERVAL + ud.t * BRIDGE_LENGTH);
    const driftX = Math.sin(animTime * 0.25 + ud.phase) * 3.2;
    const driftY = Math.cos(animTime * 0.35 + ud.phase) * 0.8;
    sp.position.x = getTrackX(z) + ud.lat + driftX;
    sp.position.y = getTrackY(z) - ud.depth + driftY;
  }
}
