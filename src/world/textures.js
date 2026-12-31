import { renderer } from '../core/scene.js';

// ==========================================
// 4. PROCEDURAL PBR TEXTURES (PHOTOREALISTIC DETAIL)
// ==========================================
export function createSoilAndGrassTextures() {
  const size = 1024;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  ctx.fillStyle = '#9a968e';
  ctx.fillRect(0, 0, size, size);

  // Bulatan lonjong presisi & seamless (proporsi rapi + tanpa terpotong di tepi tile)
  for (let p = 0; p < 95; p++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rx = 18 + Math.random() * 28;
    const ry = rx * (1.35 + Math.random() * 0.45);
    const rot = Math.random() * Math.PI;
    const alpha = 0.18 + Math.random() * 0.14;
    ctx.fillStyle = `rgba(72, 66, 58, ${alpha.toFixed(2)})`;
    const offsetsX = [0];
    const offsetsY = [0];
    const pad = Math.max(rx, ry) + 4;
    if (px < pad) offsetsX.push(size);
    if (px > size - pad) offsetsX.push(-size);
    if (py < pad) offsetsY.push(size);
    if (py > size - pad) offsetsY.push(-size);
    for (let ox = 0; ox < offsetsX.length; ox++) {
      for (let oy = 0; oy < offsetsY.length; oy++) {
        ctx.beginPath();
        ctx.ellipse(px + offsetsX[ox], py + offsetsY[oy], rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 0.6 + Math.random() * 2.5;
    const dark = Math.random() > 0.38;
    const shade = dark ? (75 + Math.floor(Math.random() * 65)) : (155 + Math.floor(Math.random() * 60));
    ctx.fillStyle = `rgba(${shade},${shade - 3},${shade - 8},0.62)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let n = 0; n < 3200; n++) {
    const nx = Math.random() * size;
    const ny = Math.random() * size;
    const ang = Math.random() * Math.PI * 2;
    const len = 5 + Math.random() * 11;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(138, 92, 54, 0.55)' : 'rgba(68, 52, 34, 0.5)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(nx + Math.cos(ang) * len, ny + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Garis lurus putus-putus dengan panjang & spasi acak
  for (let s = 0; s < 42; s++) {
    const sx = Math.random() * size;
    const w = 2 + Math.random() * 4.5;
    ctx.fillStyle = 'rgba(55, 48, 42, 0.28)';
    let y = Math.random() * 64;
    while (y < size) {
      const dashLen = 18 + Math.random() * 140;
      const gapLen = 14 + Math.random() * 105;
      const drawLen = Math.min(dashLen, size - y);
      if (drawLen > 4) {
        ctx.fillRect(sx, y, w, drawLen);
      }
      y += dashLen + gapLen;
    }
  }

  const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;
  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(58, 260);
  map.anisotropy = maxAniso;
  map.encoding = THREE.sRGBEncoding;

  return map;
}

export function createFernFrondTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const fronds = [
    { cx: 128, angle: -Math.PI / 2, len: 220, spread: 46 },
    { cx: 118, angle: -Math.PI / 2 - 0.44, len: 190, spread: 38 },
    { cx: 138, angle: -Math.PI / 2 + 0.44, len: 190, spread: 38 },
    { cx: 110, angle: -Math.PI / 2 - 0.82, len: 150, spread: 30 },
    { cx: 146, angle: -Math.PI / 2 + 0.82, len: 150, spread: 30 }
  ];

  fronds.forEach(f => {
    const baseX = f.cx;
    const baseY = 248;
    const tipX = baseX + Math.cos(f.angle) * f.len;
    const tipY = baseY + Math.sin(f.angle) * f.len;

    ctx.strokeStyle = '#2d4d1b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    const steps = 20;
    for (let s = 2; s < steps; s++) {
      const t = s / steps;
      const px = baseX + (tipX - baseX) * t;
      const py = baseY + (tipY - baseY) * t;
      const leafW = Math.sin(t * Math.PI) * f.spread;
      const perp = f.angle + Math.PI / 2;

      [-1, 1].forEach(dir => {
        const lx = px + Math.cos(perp) * leafW * dir;
        const ly = py + Math.sin(perp) * leafW * dir - 4;
        ctx.fillStyle = s % 2 === 0 ? '#365c20' : '#4a752b';
        ctx.beginPath();
        ctx.ellipse((px + lx) * 0.5, (py + ly) * 0.5, leafW * 0.52, 4.4, perp, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

export function createGrassTuftTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  for (let i = 0; i < 48; i++) {
    const bx = 24 + Math.random() * 208;
    const tipX = bx + (Math.random() - 0.5) * 68;
    const tipY = 28 + Math.random() * 95;
    const ctrlX = (bx + tipX) * 0.5 + (Math.random() - 0.5) * 24;
    const ctrlY = (256 + tipY) * 0.5;

    const grad = ctx.createLinearGradient(bx, 256, tipX, tipY);
    grad.addColorStop(0, '#1e3312');
    grad.addColorStop(0.55, '#34541e');
    grad.addColorStop(1, '#587d32');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(bx, 256);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

export function createWoodPlankTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6e4526';
  ctx.fillRect(0, 0, 256, 256);

  for (let p = 0; p < 8; p++) {
    const y0 = p * 32;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(42,24,12,0.28)' : 'rgba(135,88,52,0.22)';
    ctx.fillRect(0, y0, 256, 30);
    ctx.fillStyle = '#241409';
    ctx.fillRect(0, y0 + 30, 256, 2);

    for (let g = 0; g < 18; g++) {
      ctx.strokeStyle = 'rgba(38, 22, 10, 0.34)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y0 + 3 + g * 1.5);
      ctx.lineTo(256, y0 + 4 + g * 1.5 + Math.sin(g) * 1.5);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

export function createTireTreadTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141619';
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = '#3b291a';
  for (let d = 0; d < 90; d++) {
    ctx.fillRect(Math.random() * 128, Math.random() * 256, 3, 3);
  }

  ctx.fillStyle = '#24282e';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(46, y + 2, 36, 9);
    ctx.fillRect(14, y + 6, 22, 10);
    ctx.fillRect(92, y + 6, 22, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

