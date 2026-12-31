import { scene, camera } from '../core/scene.js';
import { createTireTreadTexture } from '../world/textures.js';

// ==========================================
// 10. SEPEDA MTB DOWNHILL & TANGAN RIDER REALISTIS
// ==========================================
function createGloveFabricTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#202833';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(10, 14, 18, 0.42)';
  for (let y = 0; y < 256; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 256; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(18, 96);
  ctx.lineTo(238, 96);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(12, 16, 22, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 14, 232, 228);

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function createGripTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15171b';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#252930';
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      ctx.fillRect(x + 1, y + 1, 5, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function createSkinTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const skinGrad = ctx.createLinearGradient(0, 0, 256, 0);
  skinGrad.addColorStop(0.0, '#6e3f27');
  skinGrad.addColorStop(0.35, '#8c5538');
  skinGrad.addColorStop(0.65, '#996042');
  skinGrad.addColorStop(1.0, '#693b24');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(85, 45, 26, 0.16)' : 'rgba(165, 108, 76, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + Math.random() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(54, 28, 16, 0.22)';
  ctx.lineWidth = 0.8;
  for (let h = 0; h < 320; h++) {
    const hx = Math.random() * 256;
    const hy = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + 2, hy + 5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function createJerseyTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e3024';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(10, 18, 12, 0.35)';
  for (let y = 0; y < 256; y += 3) {
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.fillStyle = '#d98a1c';
  ctx.fillRect(0, 24, 256, 14);
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(0, 42, 256, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function createSculptedHandPalmGeometry(side) {
  const geo = new THREE.SphereGeometry(0.046, 22, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nz = z / 0.046;
    const nx = x / 0.046;

    const taper = 1.0 - 0.24 * Math.max(0, nz);
    x *= 1.04 * taper;

    y *= 0.48;
    if (nz < 0) {
      y -= Math.pow(-nz, 1.7) * 0.014;
    }

    if (nx * side < -0.25 && nz > -0.2) {
      x += -side * 0.006 * (1 - Math.abs(nz));
    }

    if (y < 0) {
      y *= 0.65;
    }

    z *= 1.12;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createOrganicForearmGeometry(side) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.024 * side, -0.026, 0.085),
    new THREE.Vector3(0.062 * side, -0.068, 0.195),
    new THREE.Vector3(0.115 * side, -0.125, 0.325)
  ]);

  const radialSegs = 16;
  const tubularSegs = 24;
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const muscleBulge = Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.006;
    const rWidth = 0.023 + t * 0.015 + muscleBulge;
    const rThick = (0.019 + t * 0.014 + muscleBulge) * 0.92;

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      const vx = pt.x + cos * rWidth * N.x + sin * rThick * B.x;
      const vy = pt.y + cos * rWidth * N.y + sin * rThick * B.y;
      const vz = pt.z + cos * rWidth * N.z + sin * rThick * B.z;

      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCurledFingerMesh(points, radius, mat) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 12, radius, 10, false);
  const tube = new THREE.Mesh(tubeGeo, mat);

  const tipPos = points[points.length - 1];
  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.96, 10, 8), mat);
  tipCap.position.copy(tipPos);

  const knucklePos = points[0];
  const knuckleCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.08, 10, 8), mat);
  knuckleCap.position.copy(knucklePos);

  group.add(tube, tipCap, knuckleCap);
  return group;
}

export const bikeRig = new THREE.Group();
export const forkSteerGroup = new THREE.Group();
bikeRig.add(forkSteerGroup);

const tireTex = createTireTreadTexture();
const gloveTex = createGloveFabricTexture();
const gripTex = createGripTexture();
export const skinTex = createSkinTexture();
const jerseyTex = createJerseyTexture();

const frameDarkMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.34, metalness: 0.78 });
const forkLowerMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.44, metalness: 0.65 });
const stanchionGoldMat = new THREE.MeshStandardMaterial({ color: 0xdba028, roughness: 0.16, metalness: 0.92 });
const alloySilverMat = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, roughness: 0.22, metalness: 0.92 });
const gripRubberMat = new THREE.MeshLambertMaterial({
  color: 0x1e2126,
  map: gripTex
});
const tireRubberMat = new THREE.MeshLambertMaterial({
  color: 0x1f2227,
  map: tireTex
});
const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.3, metalness: 0.8 });
const gloveTopMat = new THREE.MeshLambertMaterial({
  color: 0x2f3b4a,
  map: gloveTex
});
const glovePalmMat = new THREE.MeshLambertMaterial({ color: 0x171b22 });
const gloveArmorMat = new THREE.MeshStandardMaterial({ color: 0x181d24, roughness: 0.5, metalness: 0.3 });
const jerseyMat = new THREE.MeshLambertMaterial({
  color: 0x2b4232,
  map: jerseyTex
});
const skinMat = new THREE.MeshLambertMaterial({
  color: 0x996042,
  map: skinTex
});

const headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.14, 16), frameDarkMat);
headTube.position.set(0, -0.09, -0.03);
headTube.rotation.x = 0.42;
forkSteerGroup.add(headTube);

const stemBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.065), frameDarkMat);
stemBody.position.set(0, -0.01, -0.01);
stemBody.rotation.x = 0.18;
forkSteerGroup.add(stemBody);

[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([bx, by]) => {
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.006, 8), alloySilverMat);
  bolt.rotation.x = Math.PI / 2;
  bolt.position.set(bx * 0.012, -0.008 + by * 0.009, -0.043);
  forkSteerGroup.add(bolt);
});

const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 14), goldAccentMat);
topCap.position.set(0, 0.01, 0.012);
topCap.rotation.x = 0.42;
forkSteerGroup.add(topCap);

// Headset spacer rings & CNC faceplate stem
[0.015, 0.023].forEach((offset, idx) => {
  const spacer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.020, 0.020, 0.005, 14),
    idx === 0 ? goldAccentMat : alloySilverMat
  );
  spacer.position.set(0, -0.025 + offset * 0.4, 0.004 - offset * 0.16);
  spacer.rotation.x = 0.42;
  forkSteerGroup.add(spacer);
});
const stemFaceplate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.029, 0.008), alloySilverMat);
stemFaceplate.position.set(0, -0.009, -0.041);
stemFaceplate.rotation.x = 0.18;
forkSteerGroup.add(stemFaceplate);

// Mini trail GPS / Bike computer di depan stem
const gpsCanvas = document.createElement('canvas');
gpsCanvas.width = 128;
gpsCanvas.height = 64;
const gCtx = gpsCanvas.getContext('2d');
gCtx.fillStyle = '#0d1512';
gCtx.fillRect(0, 0, 128, 64);
gCtx.strokeStyle = '#38d399';
gCtx.lineWidth = 3;
gCtx.strokeRect(4, 4, 120, 56);
gCtx.fillStyle = '#9ef7ce';
gCtx.font = 'bold 18px monospace';
gCtx.fillText('SLAMET DH', 12, 26);
gCtx.fillStyle = '#fbbf24';
gCtx.font = 'bold 16px monospace';
gCtx.fillText('TRAIL LIVE', 12, 48);
const gpsTex = new THREE.CanvasTexture(gpsCanvas);
gpsTex.encoding = THREE.sRGBEncoding;

const gpsMount = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.036, 8), frameDarkMat);
gpsMount.rotation.x = Math.PI / 2;
gpsMount.position.set(0, 0.012, -0.036);
const gpsCase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.009, 0.028), frameDarkMat);
gpsCase.position.set(0, 0.020, -0.052);
gpsCase.rotation.x = 0.55;
const gpsScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(0.038, 0.021),
  new THREE.MeshBasicMaterial({ map: gpsTex })
);
gpsScreen.position.set(0, 0.0252, -0.050);
gpsScreen.rotation.x = -Math.PI / 2 + 0.55;
forkSteerGroup.add(gpsMount, gpsCase, gpsScreen);

export const brakeLeverRefs = [];
export const indexFingerRefs = [];

[-1, 1].forEach(side => {
  const barHalf = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0158, 0.23, 14), frameDarkMat);
  barHalf.rotation.z = (Math.PI / 2 - 0.08) * side;
  barHalf.rotation.y = 0.14 * side;
  barHalf.position.set(0.115 * side, 0.007, -0.014);
  forkSteerGroup.add(barHalf);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.118, 18), gripRubberMat);
  grip.rotation.z = (Math.PI / 2 - 0.08) * side;
  grip.rotation.y = 0.14 * side;
  grip.position.set(0.242 * side, 0.017, 0.002);

  const innerLockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.01, 16), goldAccentMat);
  innerLockRing.rotation.z = (Math.PI / 2 - 0.08) * side;
  innerLockRing.rotation.y = 0.14 * side;
  innerLockRing.position.set(0.184 * side, 0.012, -0.006);

  const barEndCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0188, 0.0188, 0.009, 16), frameDarkMat);
  barEndCap.rotation.z = (Math.PI / 2 - 0.08) * side;
  barEndCap.rotation.y = 0.14 * side;
  barEndCap.position.set(0.301 * side, 0.022, 0.010);

  const brakeClamp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.032), frameDarkMat);
  brakeClamp.position.set(0.168 * side, 0.011, -0.014);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.176 * side, 0.008, -0.024);
  const brakeLever = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.006, 0.011), alloySilverMat);
  brakeLever.rotation.y = -0.24 * side;
  brakeLever.position.set(0.032 * side, 0, -0.008);
  leverPivot.add(brakeLever);
  brakeLeverRefs.push({ pivot: leverPivot, side });

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.168 * side, 0.005, -0.026),
    new THREE.Vector3(0.105 * side, -0.06, -0.065),
    new THREE.Vector3(0.055 * side, -0.14, -0.055)
  ]);
  const cableGeo = new THREE.TubeGeometry(cableCurve, 10, 0.003, 6, false);
  const cableMesh = new THREE.Mesh(cableGeo, frameDarkMat);

  // Outer lock-on ring + master cylinder rem hidrolik + tuas dropper/shifter
  const outerLockRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.008, 16), goldAccentMat);
  outerLockRing.rotation.z = (Math.PI / 2 - 0.08) * side;
  outerLockRing.rotation.y = 0.14 * side;
  outerLockRing.position.set(0.294 * side, 0.021, 0.009);

  const reservoir = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.012, 0.024), alloySilverMat);
  reservoir.position.set(0.168 * side, 0.024, -0.016);
  reservoir.rotation.y = 0.14 * side;

  const podMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.022), frameDarkMat);
  podMesh.position.set(0.146 * side, 0.002, -0.006);
  const paddleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.014, 0.018), side === 1 ? alloySilverMat : goldAccentMat);
  paddleMesh.position.set(0.142 * side, -0.009, 0.003);
  paddleMesh.rotation.z = 0.25 * side;

  forkSteerGroup.add(grip, innerLockRing, outerLockRing, barEndCap, brakeClamp, reservoir, podMesh, paddleMesh, leverPivot, cableMesh);

  const handGroup = new THREE.Group();
  handGroup.position.set(0.242 * side, 0.017, 0.002);
  handGroup.rotation.y = 0.14 * side;
  handGroup.rotation.z = -0.08 * side;

  const palmMesh = new THREE.Mesh(createSculptedHandPalmGeometry(side), gloveTopMat);
  palmMesh.position.set(0, 0.016, 0.016);
  handGroup.add(palmMesh);

  const knuckleGuard = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.008, 0.016), gloveArmorMat);
  knuckleGuard.position.set(0.002 * side, 0.032, -0.008);
  knuckleGuard.rotation.x = 0.25;
  handGroup.add(knuckleGuard);

  const palmPad = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.084, 12, 1, false, -Math.PI * 0.3, Math.PI * 1.1), glovePalmMat);
  palmPad.rotation.z = Math.PI / 2;
  palmPad.position.set(0, 0.002, 0.004);
  handGroup.add(palmPad);

  const indexFingerGroup = new THREE.Group();
  indexFingerGroup.position.set(-0.032 * side, 0.016, -0.018);
  const indexMesh = buildCurledFingerMesh([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.010 * side, -0.004, -0.022),
    new THREE.Vector3(-0.018 * side, -0.013, -0.036)
  ], 0.0082, gloveTopMat);
  indexFingerGroup.add(indexMesh);
  handGroup.add(indexFingerGroup);
  indexFingerRefs.push({ group: indexFingerGroup, side });

  const wrappedFingers = [
    { xOff: -0.011, lenScale: 1.04, rad: 0.0084 },
    { xOff:  0.010, lenScale: 0.98, rad: 0.0080 },
    { xOff:  0.030, lenScale: 0.88, rad: 0.0073 }
  ];

  wrappedFingers.forEach(f => {
    const fx = f.xOff * side;
    const fMesh = buildCurledFingerMesh([
      new THREE.Vector3(fx, 0.017, -0.016),
      new THREE.Vector3(fx, 0.009, -0.026 * f.lenScale),
      new THREE.Vector3(fx, -0.011, -0.023 * f.lenScale),
      new THREE.Vector3(fx, -0.021, -0.006 * f.lenScale)
    ], f.rad, glovePalmMat);

    const topKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(f.rad * 1.02, f.rad * 0.96, 0.022, 8), gloveTopMat);
    topKnuckle.rotation.x = Math.PI / 2.3;
    topKnuckle.position.set(fx, 0.014, -0.019);
    handGroup.add(fMesh, topKnuckle);
  });

  const thumbMesh = buildCurledFingerMesh([
    new THREE.Vector3(-0.028 * side, 0.008, 0.026),
    new THREE.Vector3(-0.044 * side, -0.006, 0.008),
    new THREE.Vector3(-0.034 * side, -0.020, -0.008),
    new THREE.Vector3(-0.016 * side, -0.022, -0.012)
  ], 0.0092, glovePalmMat);
  handGroup.add(thumbMesh);

  const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.032, 14), gloveArmorMat);
  wristCuff.rotation.x = Math.PI / 2.15;
  wristCuff.rotation.z = -0.14 * side;
  wristCuff.position.set(0.006 * side, 0.009, 0.058);

  const velcroStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0252, 0.0258, 0.013, 14), goldAccentMat);
  velcroStrap.rotation.x = Math.PI / 2.15;
  velcroStrap.rotation.z = -0.14 * side;
  velcroStrap.position.set(0.005 * side, 0.010, 0.054);
  handGroup.add(wristCuff, velcroStrap);

  if (side === -1) {
    const watchStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.0245, 0.0255, 0.016, 14), frameDarkMat);
    watchStrap.rotation.x = Math.PI / 2.15;
    watchStrap.rotation.z = -0.14 * side;
    watchStrap.position.set(0.012 * side, 0.002, 0.088);

    const watchBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 16), frameDarkMat);
    watchBezel.position.set(0.012 * side, 0.024, 0.088);
    handGroup.add(watchStrap, watchBezel);
  }

  const forearmGroup = new THREE.Group();
  forearmGroup.position.set(0.008 * side, 0.007, 0.068);

  const forearmMesh = new THREE.Mesh(createOrganicForearmGeometry(side), skinMat);
  forearmGroup.add(forearmMesh);

  const sleeveMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 16), jerseyMat);
  sleeveMesh.rotation.x = Math.PI / 2.45;
  sleeveMesh.rotation.z = -0.28 * side;
  sleeveMesh.position.set(0.088 * side, -0.095, 0.258);

  const sleeveHem = new THREE.Mesh(new THREE.CylinderGeometry(0.0355, 0.0355, 0.016, 16), frameDarkMat);
  sleeveHem.rotation.x = Math.PI / 2.45;
  sleeveHem.rotation.z = -0.28 * side;
  sleeveHem.position.set(0.066 * side, -0.071, 0.202);

  forearmGroup.add(sleeveMesh, sleeveHem);
  handGroup.add(forearmGroup);

  forkSteerGroup.add(handGroup);
});

const forkAssembly = new THREE.Group();
forkAssembly.position.set(0, -0.13, -0.045);
forkAssembly.rotation.x = 0.42;
forkSteerGroup.add(forkAssembly);

const forkCrown = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.026, 0.038), frameDarkMat);
forkAssembly.add(forkCrown);

export const forkLowerSlider = new THREE.Group();
forkAssembly.add(forkLowerSlider);

[-1, 1].forEach(side => {
  const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 14), stanchionGoldMat);
  stanchion.position.set(0.062 * side, -0.065, 0);
  const adjusterCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.012, 12),
    side === 1 ? new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.28, metalness: 0.78 }) : goldAccentMat
  );
  adjusterCap.position.set(0.062 * side, 0.018, 0);
  forkAssembly.add(stanchion, adjusterCap);

  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14), gripRubberMat);
  seal.position.set(0.062 * side, -0.118, 0);

  const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.016, 0.24, 14), forkLowerMat);
  lowerLeg.position.set(0.062 * side, -0.235, 0.006);

  forkLowerSlider.add(seal, lowerLeg);
});

const forkArch = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.011, 10, 18, Math.PI), forkLowerMat);
forkArch.position.set(0, -0.125, 0.018);
forkArch.rotation.x = -0.15;
forkLowerSlider.add(forkArch);

const fenderGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.088, 18, 1, true, -0.65, 1.3);
fenderGeo.rotateZ(Math.PI / 2);
const fenderMesh = new THREE.Mesh(fenderGeo, frameDarkMat);
fenderMesh.position.set(0, -0.34, 0.01);
forkLowerSlider.add(fenderMesh);

export const frontWheelPivot = new THREE.Group();
frontWheelPivot.position.set(0, -0.345, 0.012);
forkLowerSlider.add(frontWheelPivot);

export const wheelRadius = 0.215;
const tireMesh = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.032, 16, 36), tireRubberMat);
tireMesh.rotation.y = Math.PI / 2;
frontWheelPivot.add(tireMesh);

const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius - 0.026, 0.012, 10, 32), frameDarkMat);
rimMesh.rotation.y = Math.PI / 2;
frontWheelPivot.add(rimMesh);

const knobGeo = new THREE.BoxGeometry(0.022, 0.012, 0.018);
const knobCount = 30;
const knobInstanced = new THREE.InstancedMesh(knobGeo, tireRubberMat, knobCount * 2);
const wheelDummy = new THREE.Object3D();
for (let i = 0; i < knobCount; i++) {
  const theta = (i / knobCount) * Math.PI * 2;
  const rOuter = wheelRadius + 0.031;

  wheelDummy.position.set(0, Math.cos(theta) * rOuter, Math.sin(theta) * rOuter);
  wheelDummy.rotation.set(-theta, 0, 0);
  wheelDummy.updateMatrix();
  knobInstanced.setMatrixAt(i * 2, wheelDummy.matrix);

  const sideSign = i % 2 === 0 ? 1 : -1;
  wheelDummy.position.set(
    0.02 * sideSign,
    Math.cos(theta + 0.1) * (rOuter - 0.005),
    Math.sin(theta + 0.1) * (rOuter - 0.005)
  );
  wheelDummy.rotation.set(-(theta + 0.1), 0, -0.35 * sideSign);
  wheelDummy.updateMatrix();
  knobInstanced.setMatrixAt(i * 2 + 1, wheelDummy.matrix);
}
knobInstanced.instanceMatrix.needsUpdate = true;
frontWheelPivot.add(knobInstanced);

const frontHub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 14), goldAccentMat);
frontHub.rotation.z = Math.PI / 2;
frontWheelPivot.add(frontHub);

const brakeDisc = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.088, 24), alloySilverMat);
brakeDisc.rotation.y = Math.PI / 2;
brakeDisc.position.set(-0.042, 0, 0);
frontWheelPivot.add(brakeDisc);

const spokeGeo = new THREE.CylinderGeometry(0.0022, 0.0022, (wheelRadius - 0.025) * 2, 6);
const spokeInstanced = new THREE.InstancedMesh(spokeGeo, alloySilverMat, 12);
for (let s = 0; s < 12; s++) {
  wheelDummy.position.set(0, 0, 0);
  wheelDummy.rotation.set((s / 12) * Math.PI, 0, 0);
  wheelDummy.updateMatrix();
  spokeInstanced.setMatrixAt(s, wheelDummy.matrix);
}
spokeInstanced.instanceMatrix.needsUpdate = true;
frontWheelPivot.add(spokeInstanced);

const frameBodyGroup = new THREE.Group();
frameBodyGroup.position.set(0, -0.11, -0.05);
bikeRig.add(frameBodyGroup);

const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.031, 0.44, 14), frameDarkMat);
downTube.position.set(0, -0.15, 0.17);
downTube.rotation.x = 1.02;
frameBodyGroup.add(downTube);

const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.023, 0.40, 14), frameDarkMat);
topTube.position.set(0, -0.03, 0.16);
topTube.rotation.x = 1.44;
const topTubeAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.0218, 0.0232, 0.14, 14), goldAccentMat);
topTubeAccent.position.set(0, -0.026, 0.13);
topTubeAccent.rotation.x = 1.44;
frameBodyGroup.add(topTube, topTubeAccent);

const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.28, 12), frameDarkMat);
seatTube.position.set(0, -0.13, 0.34);
seatTube.rotation.x = -0.36;
frameBodyGroup.add(seatTube);

const shockSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.15, 14), goldAccentMat);
shockSpring.position.set(0, -0.14, 0.22);
shockSpring.rotation.x = 0.78;
frameBodyGroup.add(shockSpring);

[-1, 1].forEach(side => {
  const chainstay = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.30, 10), forkLowerMat);
  chainstay.position.set(0.055 * side, -0.26, 0.44);
  chainstay.rotation.x = 1.48;
  frameBodyGroup.add(chainstay);

  const seatstay = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.31, 10), forkLowerMat);
  seatstay.position.set(0.052 * side, -0.16, 0.45);
  seatstay.rotation.x = 0.92;
  frameBodyGroup.add(seatstay);

  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.11, 0.022), alloySilverMat);
  crankArm.position.set(0.066 * side, -0.29, 0.30);
  frameBodyGroup.add(crankArm);
});

const bbShell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 14), goldAccentMat);
bbShell.rotation.z = Math.PI / 2;
bbShell.position.set(0, -0.27, 0.30);
frameBodyGroup.add(bbShell);

camera.add(bikeRig);
scene.add(camera);

// Bayangan kontak di tanah
const contactShadowCanvas = document.createElement('canvas');
contactShadowCanvas.width = 128;
contactShadowCanvas.height = 128;
const csCtx = contactShadowCanvas.getContext('2d');
const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
csGrad.addColorStop(0, 'rgba(12, 8, 5, 0.65)');
csGrad.addColorStop(0.55, 'rgba(12, 8, 5, 0.28)');
csGrad.addColorStop(1, 'rgba(12, 8, 5, 0.0)');
csCtx.fillStyle = csGrad;
csCtx.fillRect(0, 0, 128, 128);
const contactShadowTex = new THREE.CanvasTexture(contactShadowCanvas);

export const bikeGroundShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.95, 1.85),
  new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false
  })
);
bikeGroundShadow.rotation.x = -Math.PI / 2;
scene.add(bikeGroundShadow);

// Full-body MTB terlepas ke dunia saat player terjatuh
export const detachedBike = new THREE.Group();
detachedBike.visible = false;
const detFrame = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 1.38), frameDarkMat);
detFrame.position.set(0, 0.62, 0);
detFrame.rotation.x = 0.16;
detFrame.castShadow = true;
const detTopTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.92, 10), frameDarkMat);
detTopTube.position.set(0, 0.78, 0.04);
detTopTube.rotation.x = Math.PI / 2 - 0.12;
const detSeat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.28), gripRubberMat);
detSeat.position.set(0, 0.96, 0.42);
const detBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 10), alloySilverMat);
detBar.rotation.z = Math.PI / 2;
detBar.position.set(0, 0.98, -0.46);
const detShock = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10), goldAccentMat);
detShock.position.set(0, 0.66, 0.18);
detShock.rotation.x = 0.65;
detachedBike.add(detFrame, detTopTube, detSeat, detBar, detShock);

export const detWheels = [];
[-0.68, 0.66].forEach(wz => {
  const wg = new THREE.Group();
  wg.position.set(0, 0.36, wz);
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.062, 12, 24), tireRubberMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 10), goldAccentMat);
  hub.rotation.z = Math.PI / 2;
  wg.add(tire, hub);
  detachedBike.add(wg);
  detWheels.push(wg);
});

export const detachedVel = new THREE.Vector3();
export const detachedRotVel = new THREE.Vector3();
// runtime.detachedActive is managed in runtime (src/core/config.js)
scene.add(detachedBike);

