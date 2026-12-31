import { TRACK_HALF_WIDTH } from '../core/config.js';
import { scene } from '../core/scene.js';
import { createFernFrondTexture, createGrassTuftTexture, createWoodPlankTexture } from './textures.js';
import { getTrackX, getTerrainHeight, isInBridgeZone } from './trackMath.js';
import { terrainMat } from './terrain.js';

// ==========================================
// 8. VEGETASI REALISTIS & PAPAN JUMPING
// ==========================================
export const ramps = [];

export function placeRampAligned(r, rz) {
  let z = rz;
  if (isInBridgeZone(z, 18)) z -= 160;
  const rx = getTrackX(z);
  const rxAhead = getTrackX(z - 2.0);
  const ry = getTerrainHeight(rx, z);
  const yaw = Math.atan2(rx - rxAhead, 2.0);
  r.z = z;
  r.x = rx;
  r.group.position.set(rx, ry + 0.16, z);
  r.group.rotation.order = 'YXZ';
  r.group.rotation.set(0.20, yaw, 0);
}


function createCemaraTreeGeometry() {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const c = new THREE.Color();

  function pushVert(x, y, z, hex, u = 0, v = 0) {
    positions.push(x, y, z);
    c.setHex(hex);
    colors.push(c.r, c.g, c.b);
    uvs.push(u, v);
    return (positions.length / 3) - 1;
  }

  // 1. Batang Cemara Bertingkat (akar tertanam -0.40m, ujung berhenti di 9.2m di dalam tajuk)
  const trunkSegs = 8;
  const trunkRings = [
    { y: -0.40, r: 0.42, col: 0x1f120b },
    { y: 2.40,  r: 0.27, col: 0x26170e },
    { y: 5.80,  r: 0.14, col: 0x2d1b11 },
    { y: 9.20,  r: 0.03, col: 0x331f13 }
  ];
  const ringStride = trunkSegs + 1;

  for (let rIdx = 0; rIdx < trunkRings.length; rIdx++) {
    const ring = trunkRings[rIdx];
    const v = rIdx / (trunkRings.length - 1);
    for (let i = 0; i <= trunkSegs; i++) {
      const u = i / trunkSegs;
      const a = u * Math.PI * 2;
      pushVert(Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r, ring.col, u, v);
    }
  }
  for (let rIdx = 0; rIdx < trunkRings.length - 1; rIdx++) {
    const rowA = rIdx * ringStride;
    const rowB = (rIdx + 1) * ringStride;
    for (let i = 0; i < trunkSegs; i++) {
      const a = rowA + i;
      const d = a + 1;
      const b = rowB + i;
      const e = b + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  // 2. 6 Tingkat Tajuk Kerucut Cemara Rapat (CCW keluar, menutup batang 100%, warna v9 + UV agar tekstur daun tampil)
  const tiers = [
    { y0: 2.1,  y1: 5.5,  r0: 2.75, r1: 0.65, colLow: 0x263f1c, colHigh: 0x3b632c },
    { y0: 4.1,  y1: 7.4,  r0: 2.35, r1: 0.54, colLow: 0x2a451f, colHigh: 0x416b30 },
    { y0: 5.9,  y1: 9.2,  r0: 1.92, r1: 0.42, colLow: 0x2d4a22, colHigh: 0x467234 },
    { y0: 7.7,  y1: 10.9, r0: 1.48, r1: 0.28, colLow: 0x304f24, colHigh: 0x4b7838 },
    { y0: 9.4,  y1: 12.5, r0: 1.04, r1: 0.14, colLow: 0x335426, colHigh: 0x4f7d3a },
    { y0: 10.9, y1: 13.8, r0: 0.62, r1: 0.00, colLow: 0x365928, colHigh: 0x52823c }
  ];

  const radialSegs = 10;
  tiers.forEach((t, tIdx) => {
    const baseIdx = positions.length / 3;
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const a = u * Math.PI * 2 + tIdx * 0.38;
      const jag = 0.88 + 0.14 * Math.sin(i * 3.0 + tIdx * 1.7);
      const droop = 0.22 * Math.cos(i * 2.0 + tIdx);
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      pushVert(cos * 0.03, t.y0 + 0.24, sin * 0.03, 0x162611, u, 0.0);
      pushVert(cos * t.r0 * jag, t.y0 - droop, sin * t.r0 * jag, t.colLow, u, 0.0);
      pushVert(cos * t.r1, t.y1, sin * t.r1, t.colHigh, u, 1.0);
    }

    for (let i = 0; i < radialSegs; i++) {
      const p0 = baseIdx + i * 3;
      const p1 = p0 + 1;
      const p2 = p0 + 2;
      const n0 = p0 + 3;
      const n1 = p0 + 4;
      const n2 = p0 + 5;
      indices.push(p0, p1, n0, p1, n1, n0);
      indices.push(p1, p2, n1, p2, n2, n1);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _fenceA = new THREE.Vector3();
const _fenceB = new THREE.Vector3();
const _fenceDir = new THREE.Vector3();
const _fenceMid = new THREE.Vector3();
const _fenceQuat = new THREE.Quaternion();
const _fenceScale = new THREE.Vector3();
const _fenceMat = new THREE.Matrix4();
const _fenceZAxis = new THREE.Vector3(0, 0, 1);
export const BARRIER_HEIGHT = 0.44;
const RAIL_HEIGHTS = [0.24, 0.42];

export function setFenceSegmentMatrices(wr, s, z0) {
  const z1 = z0 - wr.railPostStep;
  wr.railSegmentZ[s] = z0;

  // Tanpa pagar penghalang kanan-kiri di area jembatan jurang
  if (isInBridgeZone(z0, 2.0) || isInBridgeZone(z1, 2.0)) {
    wr.dummy.position.set(0, -9999, 0);
    wr.dummy.scale.set(0, 0, 0);
    wr.dummy.updateMatrix();
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const postIdx = s * 2 + sideIdx;
      wr.railPostMesh.setMatrixAt(postIdx, wr.dummy.matrix);
      for (let r = 0; r < RAIL_HEIGHTS.length; r++) {
        wr.railBeamMesh.setMatrixAt(postIdx * 2 + r, wr.dummy.matrix);
      }
    }
    return;
  }

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? -1 : 1;
    const postIdx = s * 2 + sideIdx;

    const x0 = getTrackX(z0) + side * (TRACK_HALF_WIDTH + 0.16);
    const y0 = getTerrainHeight(x0, z0);
    const x1 = getTrackX(z1) + side * (TRACK_HALF_WIDTH + 0.16);
    const y1 = getTerrainHeight(x1, z1);

    const horizDist = Math.hypot(x1 - x0, z1 - z0) || wr.railPostStep;
    const slopeAngle = Math.atan2(y1 - y0, horizDist);
    const yawPost = Math.atan2(x1 - x0, z1 - z0);

    wr.dummy.position.set(x0, y0 + 0.22, z0);
    wr.dummy.scale.set(1, 1, 1);
    wr.dummy.rotation.order = 'YXZ';
    wr.dummy.rotation.set(-slopeAngle * 0.35, yawPost, -side * 0.04);
    wr.dummy.updateMatrix();
    wr.railPostMesh.setMatrixAt(postIdx, wr.dummy.matrix);

    for (let r = 0; r < RAIL_HEIGHTS.length; r++) {
      const h = RAIL_HEIGHTS[r];
      _fenceA.set(x0, y0 + h, z0);
      _fenceB.set(x1, y1 + h, z1);

      _fenceDir.subVectors(_fenceB, _fenceA);
      const len = _fenceDir.length();
      if (len > 0.0001) {
        _fenceDir.divideScalar(len);
        _fenceMid.addVectors(_fenceA, _fenceB).multiplyScalar(0.5);
        _fenceQuat.setFromUnitVectors(_fenceZAxis, _fenceDir);
        _fenceScale.set(1, 1, len + 0.06);
        _fenceMat.compose(_fenceMid, _fenceQuat, _fenceScale);
        wr.railBeamMesh.setMatrixAt(postIdx * 2 + r, _fenceMat);
      }
    }
  }
  wr.dummy.rotation.order = 'XYZ';
}

export function populateWorld() {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // 1. Rumpun Rumput Liar Tinggi (posisi matriks diinisialisasi sekali di resetWorldPositions)
  const grassTex = createGrassTuftTexture();
  const grassMat = new THREE.MeshLambertMaterial({
    map: grassTex,
    alphaTest: 0.22,
    side: THREE.DoubleSide
  });
  const grassPlane = new THREE.PlaneGeometry(1.65, 1.08);
  const grassCount = 640;
  const grassMeshA = new THREE.InstancedMesh(grassPlane, grassMat, grassCount);
  const grassMeshB = new THREE.InstancedMesh(grassPlane, grassMat, grassCount);

  for (let i = 0; i < grassCount; i++) {
    color.setHSL(0.24 + Math.random() * 0.05, 0.42, 0.65 + Math.random() * 0.35);
    grassMeshA.setColorAt(i, color);
    grassMeshB.setColorAt(i, color);
  }
  if (grassMeshA.instanceColor) grassMeshA.instanceColor.needsUpdate = true;
  if (grassMeshB.instanceColor) grassMeshB.instanceColor.needsUpdate = true;
  scene.add(grassMeshA, grassMeshB);

  // 2. Rumpun Pakis
  const fernTex = createFernFrondTexture();
  const fernMat = new THREE.MeshLambertMaterial({
    map: fernTex,
    alphaTest: 0.22,
    side: THREE.DoubleSide
  });
  const fernPlane = new THREE.PlaneGeometry(2.1, 1.6);
  const fernCount = 320;
  const fernMeshA = new THREE.InstancedMesh(fernPlane, fernMat, fernCount);
  const fernMeshB = new THREE.InstancedMesh(fernPlane, fernMat, fernCount);

  for (let i = 0; i < fernCount; i++) {
    color.setHSL(0.24 + Math.random() * 0.05, 0.46, 0.65 + Math.random() * 0.32);
    fernMeshA.setColorAt(i, color);
    fernMeshB.setColorAt(i, color);
  }
  if (fernMeshA.instanceColor) fernMeshA.instanceColor.needsUpdate = true;
  if (fernMeshB.instanceColor) fernMeshB.instanceColor.needsUpdate = true;
  scene.add(fernMeshA, fernMeshB);

  // 3. Pohon Cemara 3D Utuh (Siluet Backlit Natural & Tersinkronisasi dengan Ketajaman Warna)
  const treeCount = 128;
  const cemaraGeo = createCemaraTreeGeometry();
  const treeMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    color: 0xffffff
  });
  const vegTexLoader = new THREE.TextureLoader();
  vegTexLoader.load('assets/textures/pine_foliage.webp', (pineTex) => {
    pineTex.wrapS = THREE.RepeatWrapping;
    pineTex.wrapT = THREE.RepeatWrapping;
    pineTex.repeat.set(2, 2);
    pineTex.encoding = THREE.sRGBEncoding;
    treeMat.map = pineTex;
    treeMat.needsUpdate = true;
  });
  const treeMesh = new THREE.InstancedMesh(cemaraGeo, treeMat, treeCount);
  treeMesh.castShadow = true;
  treeMesh.receiveShadow = true;
  treeMesh.frustumCulled = false;

  const treeSeeds = [];
  for (let i = 0; i < treeCount; i++) {
    const seed = {
      h: 0.26 + (Math.random() - 0.5) * 0.045,
      sBase: 0.22 + Math.random() * 0.14,
      lBase: 0.56 + Math.random() * 0.22
    };
    treeSeeds.push(seed);
    color.setHSL(seed.h, seed.sBase, seed.lBase);
    treeMesh.setColorAt(i, color);
  }
  if (treeMesh.instanceColor) treeMesh.instanceColor.needsUpdate = true;
  scene.add(treeMesh);

  // 4. Patok Kayu Penanda Jalur Gunung
  const postCount = 44;
  const woodTex = createWoodPlankTexture();
  const postGeo = new THREE.BoxGeometry(0.12, 0.52, 0.12);
  const postMat = new THREE.MeshLambertMaterial({ map: woodTex });
  const postMesh = new THREE.InstancedMesh(postGeo, postMat, postCount);
  postMesh.castShadow = false;
  postMesh.frustumCulled = false;

  const reflectorGeo = new THREE.BoxGeometry(0.145, 0.24, 0.145);
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x593200,
    roughness: 0.35,
    metalness: 0.3
  });
  const reflectorMesh = new THREE.InstancedMesh(reflectorGeo, reflectorMat, postCount);
  reflectorMesh.frustumCulled = false;
  scene.add(postMesh, reflectorMesh);

  // 5. Papan Jumping (Lebih kecil & lurus mengikuti arah jalan)
  const rampDeckGeo = new THREE.BoxGeometry(2.1, 0.14, 3.2);
  const rampDeckMat = new THREE.MeshLambertMaterial({ map: woodTex });
  const rampBaseGeo = new THREE.BoxGeometry(1.95, 0.54, 2.8);
  const rampBaseMat = new THREE.MeshLambertMaterial({ color: 0x452d19 });

  for (let i = 0; i < 5; i++) {
    const rampGroup = new THREE.Group();
    rampGroup.rotation.order = 'YXZ';
    rampGroup.rotation.x = 0.20;

    const deck = new THREE.Mesh(rampDeckGeo, rampDeckMat);
    deck.position.y = 0.22;
    deck.castShadow = true;
    deck.receiveShadow = true;
    const base = new THREE.Mesh(rampBaseGeo, rampBaseMat);
    base.position.y = -0.04;
    base.castShadow = true;

    rampGroup.add(deck, base);
    scene.add(rampGroup);
    ramps.push({
      group: rampGroup,
      x: 0,
      z: 0,
      halfW: 1.35,
      halfL: 1.95
    });
  }

  // 6. Pembatas Kayu Kiri/Kanan (2 Palang Presisi Mengikuti Kontur & Kemiringan Medan)
  const railPostStep = 3.5;
  const railSteps = 160;
  const railSpan = railSteps * railPostStep;
  const railPostCount = railSteps * 2;
  const railBeamCount = railSteps * 4;

  const railPostGeo = new THREE.CylinderGeometry(0.095, 0.115, 0.56, 8);
  const railPostMesh = new THREE.InstancedMesh(railPostGeo, postMat, railPostCount);
  railPostMesh.castShadow = false;
  railPostMesh.receiveShadow = false;
  railPostMesh.frustumCulled = false;

  const railBeamGeo = new THREE.BoxGeometry(0.12, 0.11, 1.0);
  const railBeamMesh = new THREE.InstancedMesh(railBeamGeo, rampDeckMat, railBeamCount);
  railBeamMesh.castShadow = false;
  railBeamMesh.receiveShadow = false;
  railBeamMesh.frustumCulled = false;

  const railSegmentZ = new Float64Array(railSteps);

  const worldRecycleData = {
    dummy,
    grassMeshA, grassMeshB, grassCount, grassMat,
    fernMeshA, fernMeshB, fernCount, fernMat,
    treeMesh, treeCount, treeMat, treeSeeds, terrainMat,
    postMesh, reflectorMesh, postCount, postStep: 10.5,
    railPostMesh, railBeamMesh, railPostStep, railSteps, railSpan, railSegmentZ,
    woodTex
  };
  scene.add(railPostMesh, railBeamMesh);

  window.__worldRecycle = worldRecycleData;
}

// populateWorld() dipanggil dari src/main.js setelah seluruh modul siap

