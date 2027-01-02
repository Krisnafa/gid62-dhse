import { TRACK_HALF_WIDTH } from '../core/config.js';
import { scene } from '../core/scene.js';
import { createSoilAndGrassTextures } from './textures.js';
import { getTrackX, getTerrainHeight, getBridgeZoneFactor, RAVINE_HALF_WIDTH } from './trackMath.js';

// ==========================================
// 7. GENERATE MESH TERRAIN TANAH VULKANIK & LUMUT HUTAN
// ==========================================
export const CHUNK_LEN = 140;
const CHUNK_COUNT = 3;
export const terrainChunks = [];
const groundTex = createSoilAndGrassTextures();
export const terrainMat = new THREE.MeshLambertMaterial({
  vertexColors: true,
  map: groundTex,
  side: THREE.DoubleSide
});

const xOffsets = [];
for (let x = -135; x < -12; x += 3.0) xOffsets.push(x);
for (let x = -12; x <= 12; x += 0.65) xOffsets.push(x);
for (let x = 15; x <= 135; x += 3.0) xOffsets.push(x);
const xCount = xOffsets.length;

const colDirtCenter = new THREE.Color(0x6b4528);
const colDirtRut = new THREE.Color(0x422815);
const colDirtEdge = new THREE.Color(0x5a3b22);
const colPineLitter = new THREE.Color(0x3a2b18);
const colForestGrass1 = new THREE.Color(0x273f17);
const colForestGrass2 = new THREE.Color(0x3a5821);
const colRavineRock = new THREE.Color(0x1f2529);
const colRavineMistEdge = new THREE.Color(0x384247);
const tempCol = new THREE.Color();

const TERRAIN_Z_STEP = 2.0;
const TERRAIN_Z_COUNT = Math.floor(CHUNK_LEN / TERRAIN_Z_STEP) + 1;
const TERRAIN_VERT_COUNT = TERRAIN_Z_COUNT * xCount;

const sharedTerrainUvs = new Float32Array(TERRAIN_VERT_COUNT * 2);
for (let iz = 0; iz < TERRAIN_Z_COUNT; iz++) {
  const vCoord = iz / (TERRAIN_Z_COUNT - 1);
  for (let ix = 0; ix < xCount; ix++) {
    const uvIdx = (iz * xCount + ix) * 2;
    sharedTerrainUvs[uvIdx] = (xOffsets[ix] + 135) / 270;
    sharedTerrainUvs[uvIdx + 1] = vCoord;
  }
}
const sharedTerrainUvAttr = new THREE.BufferAttribute(sharedTerrainUvs, 2);

const sharedTerrainIndices = new Uint16Array((TERRAIN_Z_COUNT - 1) * (xCount - 1) * 6);
let idxPtr = 0;
for (let iz = 0; iz < TERRAIN_Z_COUNT - 1; iz++) {
  for (let ix = 0; ix < xCount - 1; ix++) {
    const a = iz * xCount + ix;
    const b = a + 1;
    const c = (iz + 1) * xCount + ix;
    const d = c + 1;
    sharedTerrainIndices[idxPtr++] = a;
    sharedTerrainIndices[idxPtr++] = b;
    sharedTerrainIndices[idxPtr++] = c;
    sharedTerrainIndices[idxPtr++] = b;
    sharedTerrainIndices[idxPtr++] = d;
    sharedTerrainIndices[idxPtr++] = c;
  }
}
const sharedTerrainIndexAttr = new THREE.BufferAttribute(sharedTerrainIndices, 1);

export function updateTerrainChunk(chunk, startZ) {
  const geo = chunk.mesh.geometry;
  const posAttr = geo.attributes.position;
  const colAttr = geo.attributes.color;
  const positions = posAttr.array;
  const colors = colAttr.array;

  let ptr = 0;
  for (let iz = 0; iz < TERRAIN_Z_COUNT; iz++) {
    const z = startZ - iz * TERRAIN_Z_STEP;
    const centerX = getTrackX(z);
    const ravineFactor = getBridgeZoneFactor(z);

    for (let ix = 0; ix < xCount; ix++) {
      const off = xOffsets[ix];
      const worldX = centerX + off;
      const worldY = getTerrainHeight(worldX, z);
      positions[ptr] = worldX;
      positions[ptr + 1] = worldY;
      positions[ptr + 2] = z;

      const absOff = Math.abs(off);
      if (absOff <= TRACK_HALF_WIDTH - 0.85) {
        const rutFactor = Math.exp(-Math.pow((absOff - 1.45) / 0.8, 2));
        const patch = 0.1 * Math.sin(worldX * 0.9 + z * 0.45);
        tempCol.copy(colDirtCenter).lerp(colDirtRut, Math.max(0, Math.min(1, rutFactor * 0.82 + patch)));
      } else if (absOff <= TRACK_HALF_WIDTH + 0.75) {
        const edgeBlend = (absOff - (TRACK_HALF_WIDTH - 0.85)) / 1.6;
        tempCol.copy(colDirtEdge).lerp(colPineLitter, Math.max(0, Math.min(1, edgeBlend * 0.85)));
      } else {
        const blend = 0.5 + 0.5 * Math.sin(worldX * 0.24 + z * 0.17);
        const litterMix = Math.max(0, Math.min(0.45, 0.35 * Math.cos(worldX * 0.35 - z * 0.22)));
        tempCol.copy(colForestGrass1).lerp(colForestGrass2, blend).lerp(colPineLitter, litterMix);
      }
      if (ravineFactor > 0.02) {
        const vEdgeMix = Math.max(0, 1 - absOff / RAVINE_HALF_WIDTH);
        const rockMix = Math.min(1, ravineFactor * vEdgeMix * 1.45);
        const strata = 0.5 + 0.5 * Math.sin(worldY * 0.45 + z * 0.12);
        tempCol.lerp(strata > 0.5 ? colRavineRock : colRavineMistEdge, rockMix * 0.92);
      }
      colors[ptr] = tempCol.r;
      colors[ptr + 1] = tempCol.g;
      colors[ptr + 2] = tempCol.b;
      ptr += 3;
    }
  }

  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  chunk.startZ = startZ;
  chunk.endZ = startZ - CHUNK_LEN;
}

function initEndlessTerrain() {
  for (let i = 0; i < CHUNK_COUNT; i++) {
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(new Float32Array(TERRAIN_VERT_COUNT * 3), 3);
    const colAttr = new THREE.BufferAttribute(new Float32Array(TERRAIN_VERT_COUNT * 3), 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('uv', sharedTerrainUvAttr);
    geo.setAttribute('color', colAttr);
    geo.setIndex(sharedTerrainIndexAttr);

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const startZ = 30 - i * CHUNK_LEN;
    terrainChunks.push({ mesh, startZ, endZ: startZ - CHUNK_LEN });
  }
}
initEndlessTerrain();
