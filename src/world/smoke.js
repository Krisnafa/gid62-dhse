import { state } from '../core/config.js';
import { scene } from '../core/scene.js';

// ==========================================
// 9. VOLUMETRIC-LIKE SMOKE PUFFS (MOBILE-OPTIMIZED)
// ==========================================
function createSoftSmokeSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  const puffs = [
    { x: 64, y: 66, r: 48, a: 0.28 },
    { x: 46, y: 60, r: 34, a: 0.22 },
    { x: 83, y: 62, r: 36, a: 0.20 },
    { x: 62, y: 46, r: 31, a: 0.18 },
    { x: 72, y: 79, r: 32, a: 0.16 }
  ];
  puffs.forEach(p => {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
    g.addColorStop(0.0, `rgba(224, 229, 220, ${p.a})`);
    g.addColorStop(0.55, `rgba(204, 211, 200, ${p.a * 0.45})`);
    g.addColorStop(1.0, 'rgba(204, 211, 200, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

const smokeSpriteTex = createSoftSmokeSpriteTexture();
export const smokeGroup = new THREE.Group();
export const smokeSprites = [];
export const smokeMaterials = [];

// 3 material bersama agar mengurangi state switch & overhead shader saat kabut aktif
for (let m = 0; m < 3; m++) {
  smokeMaterials.push(new THREE.SpriteMaterial({
    map: smokeSpriteTex,
    transparent: true,
    opacity: 0.20 + m * 0.04,
    depthWrite: false,
    fog: state.fogEnabled
  }));
}

const smokeCount = 14;
for (let i = 0; i < smokeCount; i++) {
  const mat = smokeMaterials[i % smokeMaterials.length];
  const sp = new THREE.Sprite(mat);
  const zOff = -14 - (i / smokeCount) * 96 - Math.random() * 8;
  const xOff = (Math.random() - 0.5) * 32;
  const yOff = 1.4 + Math.random() * 5.8;
  const baseScale = 12 + Math.random() * 14;
  sp.position.set(xOff, yOff, zOff);
  sp.scale.set(baseScale * 1.45, baseScale * 0.62, 1);
  sp.userData = {
    xOff,
    yOff,
    zOff,
    baseScale,
    phase: Math.random() * Math.PI * 2,
    driftSpeed: 0.22 + Math.random() * 0.28
  };
  smokeGroup.add(sp);
  smokeSprites.push(sp);
}
scene.add(smokeGroup);
