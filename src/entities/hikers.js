import { scene } from '../core/scene.js';
import { skinTex } from './bikeRig.js';

// ==========================================
// 10B. PEDESTRIAN HIKER / PENDAKI DI JALUR (RINTANGAN)
// ==========================================
function createHikerFabricTexture(baseHex, stripeHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const shade = ((x + y) % 8 === 0) ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 118, 256, 14);
  const dustGrad = ctx.createLinearGradient(0, 175, 0, 256);
  dustGrad.addColorStop(0, 'rgba(92, 64, 40, 0)');
  dustGrad.addColorStop(1, 'rgba(92, 64, 40, 0.52)');
  ctx.fillStyle = dustGrad;
  ctx.fillRect(0, 175, 256, 81);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function createBackpackTexture(baseHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  ctx.fillStyle = 'rgba(22, 24, 26, 0.65)';
  ctx.fillRect(46, 0, 18, 256);
  ctx.fillRect(192, 0, 18, 256);
  ctx.fillRect(0, 128, 256, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

const hikerPantsTex = createHikerFabricTexture('#2c333b', '#475569');
const hikerHatTex = createHikerFabricTexture('#3b4236', '#c2882b');

export const hikers = [];
function createHiker(laneOffset, zPos, shirtHex, stripeHex, packHex, dirSign) {
  const g = new THREE.Group();
  const shirtTex = createHikerFabricTexture(shirtHex, stripeHex);
  const packTex = createBackpackTexture(packHex);

  const shirtMat = new THREE.MeshLambertMaterial({ map: shirtTex });
  const pantsMat = new THREE.MeshLambertMaterial({ map: hikerPantsTex });
  const packMat = new THREE.MeshLambertMaterial({ map: packTex });
  const headMat = new THREE.MeshLambertMaterial({ map: skinTex });
  const hatMat = new THREE.MeshLambertMaterial({ map: hikerHatTex });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0x3b281c });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.58, 12), shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.50, 0.22), packMat);
  backpack.position.set(0, 1.12, 0.21);
  backpack.castShadow = true;
  const packLid = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.24), packMat);
  packLid.position.set(0, 1.39, 0.21);
  packLid.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), headMat);
  head.position.y = 1.53;
  head.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
  cap.position.set(0, 1.55, 0.01);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.12), hatMat);
  brim.position.set(0, 1.56, -0.14);

  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.24, 1.31, 0);
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.46, 10), shirtMat);
  armL.position.y = -0.22;
  armL.castShadow = true;
  armLPivot.add(armL);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.24, 1.31, 0);
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.46, 10), shirtMat);
  armR.position.y = -0.22;
  armR.castShadow = true;
  armRPivot.add(armR);

  const legL = new THREE.Group();
  legL.position.set(-0.11, 0.78, 0);
  const legLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.062, 0.68, 10), pantsMat);
  legLMesh.position.y = -0.34;
  legLMesh.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), bootMat);
  bootL.position.set(0, -0.71, -0.04);
  legL.add(legLMesh, bootL);

  const legR = new THREE.Group();
  legR.position.set(0.11, 0.78, 0);
  const legRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.062, 0.68, 10), pantsMat);
  legRMesh.position.y = -0.34;
  legRMesh.castShadow = true;
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), bootMat);
  bootR.position.set(0, -0.71, -0.04);
  legR.add(legRMesh, bootR);

  g.add(torso, backpack, packLid, head, cap, brim, armLPivot, armRPivot, legL, legR);
  g.rotation.y = dirSign > 0 ? Math.PI : 0;
  scene.add(g);

  hikers.push({
    group: g,
    legL,
    legR,
    armLPivot,
    armRPivot,
    laneOffset,
    z: zPos,
    dir: dirSign,
    speed: 0.9 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    hitCooldown: 0,
    thrown: false,
    wx: 0,
    wy: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0
  });
}

export const hikerSpecs = [
  { shirt: '#d97706', stripe: '#fef08a', pack: '#5c3a21', lane: -1.15, dir:  1 },
  { shirt: '#2563eb', stripe: '#bae6fd', pack: '#1f2937', lane:  1.20, dir: -1 },
  { shirt: '#dc2626', stripe: '#fecaca', pack: '#3f2e21', lane: -0.55, dir:  1 },
  { shirt: '#059669', stripe: '#a7f3d0', pack: '#29352b', lane:  0.95, dir: -1 },
  { shirt: '#ca8a04', stripe: '#fef9c3', pack: '#4b3621', lane: -0.95, dir:  1 },
  { shirt: '#4f46e5', stripe: '#c7d2fe', pack: '#1e293b', lane:  0.35, dir: -1 }
];
for (let i = 0; i < hikerSpecs.length; i++) {
  const sp = hikerSpecs[i];
  createHiker(sp.lane, -58 - i * 95, sp.shirt, sp.stripe, sp.pack, sp.dir);
}

