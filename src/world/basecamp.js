import { state } from '../core/config.js';
import { scene } from '../core/scene.js';
import { createWoodPlankTexture } from './textures.js';
import { getTrackX, getTerrainHeight } from './trackMath.js';

// ==========================================
// 8B. ZONA BASECAMP 0–1000 M (POS JAGA, GUBUK, TENDA & BENDERA MERAH PUTIH)
// ==========================================
export const basecampGroup = new THREE.Group();
scene.add(basecampGroup);
const basecampEntries = [];
const basecampClearZones = [];
const animatedFlags = [];

export function isNearBasecamp(x, z, pad) {
  if (z > 8 || z < -1020) return false;
  for (let i = 0; i < basecampClearZones.length; i++) {
    const cz = basecampClearZones[i];
    const r = cz.r + (pad || 0);
    const dx = x - cz.x;
    const dz = z - cz.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

function makeCanvasTex(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function createRoofTex(baseHex, ribHex) {
  return makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 3, 0, 2, h);
    }
    ctx.fillStyle = ribHex;
    for (let i = 0; i < 18; i++) {
      ctx.globalAlpha = 0.16 + Math.random() * 0.2;
      ctx.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 24, 6 + Math.random() * 14);
    }
    ctx.globalAlpha = 1;
  });
}

function createTarpTex(baseHex, stripeHex) {
  return makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    ctx.fillStyle = stripeHex;
    ctx.fillRect(0, h * 0.72, w, h * 0.1);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, h * 0.9, w, h * 0.1);
  });
}

function createSignTex(line1, line2, bgHex, borderHex, fgHex) {
  return makeCanvasTex(512, 96, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fgHex;
    if (line2) {
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(line1, w / 2, 34, w - 24);
      ctx.fillStyle = borderHex;
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(line2, w / 2, 68, w - 24);
    } else {
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(line1, w / 2, h / 2, w - 24);
    }
  });
}

function getTrackYawAt(z) {
  const dx = getTrackX(z - 4) - getTrackX(z);
  return Math.atan2(-dx, 4);
}

function sampleFootprintY(cx, cz, hw, hl, yaw) {
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  let minY = getTerrainHeight(cx, cz);
  let maxY = minY;
  const pts = [[-hw, -hl], [hw, -hl], [-hw, hl], [hw, hl]];
  for (let i = 0; i < 4; i++) {
    const lx = pts[i][0];
    const lz = pts[i][1];
    const wx = cx + lx * cs + lz * sn;
    const wz = cz - lx * sn + lz * cs;
    const wy = getTerrainHeight(wx, wz);
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;
  }
  return { minY, maxY };
}

function buildBasecamp() {
  const wr = window.__worldRecycle;
  const bcWoodMat = new THREE.MeshLambertMaterial({ map: (wr && wr.woodTex) ? wr.woodTex : createWoodPlankTexture() });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x3b2617 });
  const bambooMat = new THREE.MeshLambertMaterial({ color: 0x8f7443 });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x4f514b });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.42, metalness: 0.55 });
  const goldBallMat = new THREE.MeshStandardMaterial({ color: 0xe6ad2b, roughness: 0.25, metalness: 0.85 });

  const roofZincMat = new THREE.MeshLambertMaterial({ map: createRoofTex('#697178', '#5e3c24'), side: THREE.DoubleSide });
  const roofRustMat = new THREE.MeshLambertMaterial({ map: createRoofTex('#5c3825', '#3e4a2b'), side: THREE.DoubleSide });
  const roofBlueMat = new THREE.MeshLambertMaterial({ map: createTarpTex('#1e4f8a', '#3573b8'), side: THREE.DoubleSide });
  const roofGreenMat = new THREE.MeshLambertMaterial({ map: createTarpTex('#2f4f38', '#476e4d'), side: THREE.DoubleSide });

  const tentMats = {
    orange: new THREE.MeshLambertMaterial({ map: createTarpTex('#cf6420', '#eab034'), side: THREE.DoubleSide }),
    green:  new THREE.MeshLambertMaterial({ map: createTarpTex('#345937', '#55784f'), side: THREE.DoubleSide }),
    blue:   new THREE.MeshLambertMaterial({ map: createTarpTex('#22588c', '#cbd5e1'), side: THREE.DoubleSide }),
    yellow: new THREE.MeshLambertMaterial({ map: createTarpTex('#c99522', '#2f3e46'), side: THREE.DoubleSide }),
    khaki:  new THREE.MeshLambertMaterial({ map: createTarpTex('#8c7a56', '#4a3d28'), side: THREE.DoubleSide })
  };

  const drumRedMat = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
  const drumWhiteMat = new THREE.MeshLambertMaterial({ color: 0xe5e7eb });
  const lanternBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe29a });

  const flagTex = makeCanvasTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c91224';
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = '#efeee9';
    ctx.fillRect(0, h / 2, w, h / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let x = 0; x < w; x += 12) ctx.fillRect(x, 0, 2, h);
  });
  const flagMat = new THREE.MeshLambertMaterial({ map: flagTex, side: THREE.DoubleSide });

  const lanternGlowTex = makeCanvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,220,125,0.85)');
    g.addColorStop(0.4, 'rgba(255,180,75,0.32)');
    g.addColorStop(1, 'rgba(255,180,75,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const lanternGlowMat = new THREE.SpriteMaterial({
    map: lanternGlowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  function registerEntry(obj, z, x, clearR) {
    basecampGroup.add(obj);
    basecampEntries.push({ obj, z });
    if (clearR > 0) basecampClearZones.push({ x, z, r: clearR });
  }

  function addFlagInstance(parent, x, baseY, z, poleH, flagW, flagH, yaw, worldZ) {
    const fg = new THREE.Group();
    fg.position.set(x, baseY, z);
    fg.rotation.y = yaw;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.042, poleH, 7), poleMat);
    pole.position.y = poleH * 0.5;
    fg.add(pole);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), goldBallMat);
    finial.position.y = poleH + 0.04;
    fg.add(finial);

    const clothGeo = new THREE.PlaneGeometry(flagW, flagH, 10, 2);
    clothGeo.translate(flagW * 0.5, 0, 0);
    const posArr = clothGeo.attributes.position.array;
    const baseZ = new Float32Array(posArr.length / 3);
    for (let i = 0; i < baseZ.length; i++) baseZ[i] = posArr[i * 3 + 2];

    const cloth = new THREE.Mesh(clothGeo, flagMat);
    cloth.position.set(0.02, poleH - flagH * 0.5 - 0.08, 0);
    fg.add(cloth);
    parent.add(fg);

    animatedFlags.push({
      geo: clothGeo,
      baseZ,
      w: flagW,
      phase: Math.random() * Math.PI * 2,
      speed: 4.2 + Math.random() * 1.6,
      amp: 0.14 + flagW * 0.05,
      worldZ,
      holder: null
    });
    return animatedFlags[animatedFlags.length - 1];
  }

  function addDrum(parent, x, y, z) {
    const dg = new THREE.Group();
    dg.position.set(x, y, z);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 10), drumRedMat);
    lower.position.y = 0.21;
    lower.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.22, 10), drumWhiteMat);
    band.position.y = 0.46;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 10), drumRedMat);
    upper.position.y = 0.68;
    upper.castShadow = true;
    dg.add(lower, band, upper);
    parent.add(dg);
  }

  function addBench(parent, x, y, z, len, baseDepth) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.42), bcWoodMat);
    seat.position.set(x, y + 0.44, z);
    seat.castShadow = true;
    parent.add(seat);
    [-1, 1].forEach(s => {
      const legH = 0.44 + baseDepth;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, legH, 0.34), darkWoodMat);
      leg.position.set(x + s * (len * 0.38), y + 0.44 - legH * 0.5, z);
      parent.add(leg);
    });
  }

  function addStandaloneFlagPole(z, side, off, poleH, flagW, flagH) {
    const trackYaw = getTrackYawAt(z);
    const cx = getTrackX(z) + side * off;
    const gy = getTerrainHeight(cx, z);
    const g = new THREE.Group();
    g.position.set(cx, gy, z);

    const baseH = 1.25;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, baseH, 8), stoneMat);
    plinth.position.y = 0.45 - baseH * 0.5;
    plinth.castShadow = true;
    g.add(plinth);

    const fRef = addFlagInstance(g, 0, 0.44, 0, poleH, flagW, flagH, trackYaw + (side > 0 ? -0.35 : 0.35), z);
    fRef.holder = g;
    registerEntry(g, z, cx, 1.9);
  }

  function addPosJaga(z, side, off, title, sub) {
    const trackYaw = getTrackYawAt(z);
    const yaw = trackYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    const cx = getTrackX(z) + side * off;
    const fp = sampleFootprintY(cx, z, 1.45, 1.35, yaw);
    const deckY = fp.maxY + 0.82;
    const legBottom = fp.minY - 0.95;

    const g = new THREE.Group();
    g.position.set(cx, deckY, z);
    g.rotation.y = yaw;

    // Dek lantai panggung
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 2.7), bcWoodMat);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // 4 tiang penyangga utama dari bawah tanah sampai menyentuh atap miring
    [[-1.25, -1.12, 2.28], [1.25, -1.12, 2.28], [-1.25, 1.12, 2.68], [1.25, 1.12, 2.68]].forEach(([px, pz, topOff]) => {
      const postH = (deckY + topOff) - legBottom;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, postH, 0.16), darkWoodMat);
      post.position.set(px, topOff - postH * 0.5, pz);
      post.castShadow = true;
      g.add(post);
    });

    // Dinding papan belakang & samping setengah terbuka
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.75, 0.12), bcWoodMat);
    backWall.position.set(0, 0.96, -1.14);
    backWall.castShadow = true;
    g.add(backWall);
    [-1, 1].forEach(s => {
      const halfW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 2.32), bcWoodMat);
      halfW.position.set(s * 1.26, 0.6, 0);
      halfW.castShadow = true;
      g.add(halfW);
    });
    // Pagar depan & tangga kecil di sisi jalur
    const railFront = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.82, 0.12), bcWoodMat);
    railFront.position.set(-0.42, 0.48, 1.14);
    g.add(railFront);
    for (let st = 0; st < 2; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.34), bcWoodMat);
      step.position.set(0.84, -0.26 - st * 0.3, 1.48 + st * 0.3);
      g.add(step);
    }

    // Atap seng miring ke belakang agar sisi depan lapang & papan nama terbaca jelas
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.12, 3.3), roofZincMat);
    roof.position.set(0, 2.5, 0.06);
    roof.rotation.x = -0.18;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Papan nama pos jaga menghadap lintasan
    const signMat = new THREE.MeshLambertMaterial({ map: createSignTex(title, sub, '#1a2e1d', '#f5b82e', '#fef08a') });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.66, 0.08), signMat);
    sign.position.set(0, 2.26, 1.44);
    g.add(sign);

    // Bohlam & pendar cahaya hangat di bawah atap depan (hemat GPU tanpa PointLight)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), lanternBulbMat);
    bulb.position.set(0, 2.18, 0.9);
    const glow = new THREE.Sprite(lanternGlowMat);
    glow.position.set(0, 2.16, 0.9);
    glow.scale.set(1.85, 1.85, 1);
    g.add(bulb, glow);

    // Drum merah-putih di depan pos (hitung tinggi tanah tepat di koordinat drum)
    const dLocalX = -1.76, dLocalZ = 1.02;
    const dwx = cx + dLocalX * Math.cos(yaw) + dLocalZ * Math.sin(yaw);
    const dwz = z - dLocalX * Math.sin(yaw) + dLocalZ * Math.cos(yaw);
    addDrum(g, dLocalX, getTerrainHeight(dwx, dwz) - deckY - 0.02, dLocalZ);

    registerEntry(g, z, cx, 4.6);
  }

  function addGubuk(z, side, off, roofType, hasBench) {
    const trackYaw = getTrackYawAt(z);
    const yaw = trackYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    const cx = getTrackX(z) + side * off;
    const fp = sampleFootprintY(cx, z, 1.5, 1.3, yaw);
    const floorY = fp.maxY + 0.12;
    const plinthH = floorY - (fp.minY - 0.85);

    const g = new THREE.Group();
    g.position.set(cx, floorY, z);
    g.rotation.y = yaw;

    // Pondasi dek kayu/tanah agar tidak melayang di lereng
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.1, plinthH, 2.6), darkWoodMat);
    plinth.position.y = -plinthH * 0.5;
    plinth.receiveShadow = true;
    g.add(plinth);

    // 4 tiang bambu/kayu
    [[-1.32, -1.08, 2.02], [1.32, -1.08, 2.02], [-1.32, 1.08, 2.38], [1.32, 1.08, 2.38]].forEach(([px, pz, ph]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, ph, 7), bambooMat);
      post.position.set(px, ph * 0.5, pz);
      post.castShadow = true;
      g.add(post);
    });

    const rMat = roofType === 'blue' ? roofBlueMat : (roofType === 'green' ? roofGreenMat : roofRustMat);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.1, 3.0), rMat);
    roof.position.set(0, 2.24, 0.02);
    roof.rotation.x = -0.17;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Sekat papan belakang rendah
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.9, 0.08), bcWoodMat);
    back.position.set(0, 0.45, -1.12);
    g.add(back);

    if (hasBench) addBench(g, 0, 0, -0.38, 1.9, 0.0);
    registerEntry(g, z, cx, 4.3);
  }

  function addTent(z, side, off, style, colorKey, withMiniFlag) {
    const trackYaw = getTrackYawAt(z);
    const yaw = trackYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (Math.random() - 0.5) * 0.35;
    const cx = getTrackX(z) + side * off;
    const hw = style === 'pleton' ? 1.75 : (style === 'dome' ? 1.22 : 1.3);
    const hl = style === 'pleton' ? 1.42 : (style === 'dome' ? 1.34 : 1.15);
    const fp = sampleFootprintY(cx, z, hw, hl, yaw);
    const deckY = fp.maxY + 0.06;
    const plinthH = deckY - (fp.minY - 0.85);

    const g = new THREE.Group();
    g.position.set(cx, deckY, z);
    g.rotation.y = yaw;

    // Teras tanah/papan rata di lereng
    const pad = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.08, plinthH, hl * 2.08), darkWoodMat);
    pad.position.y = -plinthH * 0.5;
    pad.receiveShadow = true;
    g.add(pad);

    const tMat = tentMats[colorKey] || tentMats.orange;
    if (style === 'dome') {
      const domeGeo = new THREE.SphereGeometry(1.12, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.52);
      domeGeo.scale(1.0, 0.96, 1.14);
      const dome = new THREE.Mesh(domeGeo, tMat);
      dome.castShadow = true;
      dome.receiveShadow = true;
      g.add(dome);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.68), new THREE.MeshLambertMaterial({ color: 0x161a18 }));
      door.position.set(0, 0.34, 1.22);
      door.rotation.x = -0.28;
      g.add(door);
    } else {
      // A-frame / tenda pleton prisma segitiga tegak (puncak di +Y)
      const len = style === 'pleton' ? 3.2 : 2.35;
      const rad = style === 'pleton' ? 1.48 : 1.12;
      const yScl = 0.88;
      const ridgeGeo = new THREE.CylinderGeometry(rad, rad, len, 3);
      ridgeGeo.rotateZ(Math.PI * 0.5);
      ridgeGeo.rotateX(-Math.PI * 0.5);
      const ridge = new THREE.Mesh(ridgeGeo, tMat);
      ridge.position.y = rad * 0.5 * yScl;
      ridge.scale.set(1, yScl, 1);
      ridge.castShadow = true;
      ridge.receiveShadow = true;
      g.add(ridge);
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), new THREE.MeshLambertMaterial({ color: 0x181c1a }));
      flap.position.set(0, 0.36 * rad * yScl, rad * 0.66 + 0.03);
      flap.rotation.x = -0.58;
      g.add(flap);
    }

    if (withMiniFlag) {
      const fRef = addFlagInstance(g, hw - 0.15, 0, hl - 0.1, 3.05, 0.98, 0.62, 0.25, z);
      fRef.holder = g;
    }

    registerEntry(g, z, cx, style === 'pleton' ? 4.4 : 3.2);
  }

  function addCampfireRing(z, side, off) {
    const cx = getTrackX(z) + side * off;
    const gy = getTerrainHeight(cx, z);
    const g = new THREE.Group();
    g.position.set(cx, gy, z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), stoneMat);
      st.position.set(Math.cos(a) * 0.48, 0.05, Math.sin(a) * 0.48);
      g.add(st);
    }
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.08, 8), new THREE.MeshLambertMaterial({ color: 0x262624 }));
    ash.position.y = 0.03;
    g.add(ash);
    [-1, 1].forEach(s => {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 6), darkWoodMat);
      log.rotation.z = Math.PI * 0.44;
      log.rotation.y = s * 0.65;
      log.position.y = 0.12;
      g.add(log);
    });
    registerEntry(g, z, cx, 1.5);
  }

  function addGapuraStart(z) {
    const trackYaw = getTrackYawAt(z);
    const cx = getTrackX(z);
    const leftX = cx - Math.cos(trackYaw) * 3.72;
    const leftZ = z + Math.sin(trackYaw) * 3.72;
    const rightX = cx + Math.cos(trackYaw) * 3.72;
    const rightZ = z - Math.sin(trackYaw) * 3.72;
    const yL = getTerrainHeight(leftX, leftZ);
    const yR = getTerrainHeight(rightX, rightZ);
    const topY = Math.max(yL, yR) + 4.95;

    const g = new THREE.Group();
    g.position.set(cx, 0, z);
    g.rotation.y = trackYaw;

    [-1, 1].forEach(s => {
      const py = s < 0 ? yL : yR;
      const pH = topY - (py - 0.85);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, pH, 8), bambooMat);
      pillar.position.set(s * 3.72, topY - pH * 0.5, 0);
      pillar.castShadow = true;
      g.add(pillar);

      // Penopang diagonal samping
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 0.12), darkWoodMat);
      brace.position.set(s * 3.22, topY - 0.68, 0);
      brace.rotation.z = s * 0.72;
      g.add(brace);

      const fRef = addFlagInstance(g, s * 3.72, topY + 0.05, 0, 1.65, 0.86, 0.54, 0.05, z);
      fRef.holder = g;
    });

    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.28, 0.28), darkWoodMat);
    beam.position.set(0, topY, 0);
    beam.castShadow = true;
    g.add(beam);

    const bannerMat = new THREE.MeshLambertMaterial({
      map: createSignTex('POS ATAP PLAWANGAN', 'VIA BATURADEN LESTARI 3.428-mdpl', '#1a2e1d', '#f5b82e', '#ffffff'),
      side: THREE.DoubleSide
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.92, 0.1), bannerMat);
    banner.position.set(0, topY - 0.58, 0);
    g.add(banner);

    basecampGroup.add(g);
    basecampEntries.push({ obj: g, z });
    basecampClearZones.push({ x: leftX, z: leftZ, r: 2.2 }, { x: rightX, z: rightZ, r: 2.2 });
  }

  // --- Tata Letak Zona 0–1000 m ---
  addStandaloneFlagPole(8, -1, 4.35, 7.8, 2.1, 1.35);
  addPosJaga(-18, 1, 5.35, 'POS 1 BASECAMP', '0 m • START');
  addGapuraStart(-8);
  addGubuk(-38, -1, 5.5, 'blue', true);
  addTent(-48, 1, 5.2, 'dome', 'orange', true);
  addCampfireRing(-53, 1, 5.1);
  addTent(-58, 1, 7.2, 'dome', 'green', false);
  addTent(-105, -1, 5.4, 'aframe', 'blue', true);
  addGubuk(-185, -1, 5.6, 'rust', true);
  addTent(-238, 1, 5.3, 'dome', 'yellow', false);
  addTent(-252, 1, 6.9, 'dome', 'blue', true);
  addStandaloneFlagPole(-335, 1, 4.45, 5.8, 1.65, 1.05);
  addPosJaga(-340, 1, 5.35, 'POS 2 PANTAU', '340 m');
  addTent(-430, -1, 5.7, 'pleton', 'blue', true);
  addGubuk(-530, 1, 5.5, 'green', true);
  addTent(-620, -1, 5.2, 'dome', 'orange', false);
  addTent(-634, -1, 6.8, 'dome', 'green', true);
  addTent(-715, 1, 5.6, 'aframe', 'khaki', false);
  addGubuk(-840, -1, 5.5, 'blue', true);
  addTent(-853, -1, 6.6, 'dome', 'yellow', false);
  addStandaloneFlagPole(-958, 1, 4.4, 6.9, 1.9, 1.2);
  addPosJaga(-965, 1, 5.35, 'POS 3 BATAS', '1000 m');
  addTent(-975, -1, 5.3, 'aframe', 'blue', true);
}

buildBasecamp();

let lastFlagAnimSec = -1;

export function updateBasecampAndFlags(nowSec) {
  if (state.z < -1045) {
    if (basecampGroup.visible) basecampGroup.visible = false;
    return;
  }
  if (!basecampGroup.visible) basecampGroup.visible = true;
  for (let i = 0; i < basecampEntries.length; i++) {
    const e = basecampEntries[i];
    e.obj.visible = (e.z <= state.z + 32 && e.z >= state.z - 420);
  }

  if (lastFlagAnimSec >= 0 && nowSec >= lastFlagAnimSec && nowSec - lastFlagAnimSec < 0.033) {
    return;
  }
  lastFlagAnimSec = nowSec;

  for (let i = 0; i < animatedFlags.length; i++) {
    const f = animatedFlags[i];
    if (!f.holder || !f.holder.visible) continue;
    if (f.worldZ > state.z + 18 || f.worldZ < state.z - 130) continue;

    const posAttr = f.geo.attributes.position;
    const normAttr = f.geo.attributes.normal;
    const arr = posAttr.array;
    const nArr = normAttr ? normAttr.array : null;
    const bz = f.baseZ;
    const invW = 1 / f.w;

    for (let v = 0; v < bz.length; v++) {
      const i3 = v * 3;
      const u = Math.max(0, Math.min(1, arr[i3] * invW));
      const phase = u * 5.2 - nowSec * f.speed + f.phase;
      const sinP = Math.sin(phase);
      const u2 = u * u;
      arr[i3 + 2] = bz[v] + sinP * f.amp * u2;

      if (nArr) {
        const dzdx = f.amp * invW * (2 * u * sinP + 5.2 * u2 * Math.cos(phase));
        const invLen = 1 / Math.sqrt(dzdx * dzdx + 1);
        nArr[i3] = -dzdx * invLen;
        nArr[i3 + 1] = 0;
        nArr[i3 + 2] = invLen;
      }
    }
    posAttr.needsUpdate = true;
    if (normAttr) normAttr.needsUpdate = true;
  }
}

