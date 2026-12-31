import { TRACK_HALF_WIDTH } from '../core/config.js';

// ==========================================
// 6. FUNGSI MATEMATIKA LINTASAN LERENG SLAMET
// ==========================================
export const BRIDGE_INTERVAL = 1000;
export const BRIDGE_LENGTH = 150;
export const BRIDGE_HALF_WIDTH = 0.58; // Jembatan kayu sangat sempit (total lebar ~1.16m)
export const RAVINE_DEPTH = 42;        // Kedalaman dasar huruf V di bawah dek jembatan
export const RAVINE_HALF_WIDTH = 38;   // Lebar tebing V kiri-kanan (menyatu mulus ke bukit)

/**
 * Mengecek apakah posisi z berada di dalam zona jurang/jembatan
 * (kelipatan +1000m, membentang sepanjang +150m: 1000-1150m, 2000-2150m, dst).
 */
export function isInBridgeZone(z, pad = 0) {
  const dist = -z;
  if (dist < BRIDGE_INTERVAL - pad) return false;
  const k = Math.floor((dist + pad) / BRIDGE_INTERVAL);
  if (k < 1) return false;
  const start = k * BRIDGE_INTERVAL;
  return dist >= start - pad && dist <= start + BRIDGE_LENGTH + pad;
}

/**
 * Faktor kedalaman jurang sepanjang sumbu Z (0 = jalan normal, 1 = tengah jurang).
 * Transisi curam namun mulus agar lembah membentuk huruf V, bukan kotak.
 */
export function getBridgeZoneFactor(z) {
  const dist = -z;
  if (dist < BRIDGE_INTERVAL) return 0;
  const k = Math.floor(dist / BRIDGE_INTERVAL);
  if (k < 1) return 0;
  const local = dist - k * BRIDGE_INTERVAL;
  if (local < 0 || local > BRIDGE_LENGTH) return 0;
  const edge = 34;
  if (local < edge) return smoothstep(local / edge);
  if (local > BRIDGE_LENGTH - edge) return smoothstep((BRIDGE_LENGTH - local) / edge);
  return 1;
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/**
 * Mengembalikan indeks jembatan (k >= 1) yang paling dekat/di depan pemain.
 */
export function getActiveBridgeIndex(z) {
  const dist = Math.max(0, -z);
  const k = Math.floor(dist / BRIDGE_INTERVAL);
  if (k >= 1 && dist <= k * BRIDGE_INTERVAL + BRIDGE_LENGTH + 260) {
    return k;
  }
  return k + 1;
}

export function getTrackX(z) {
  const dist = Math.max(0, -z);
  const fadeIn = Math.min(1, dist / 28);
  // Kurangi belokan tajam di sekitar zona jembatan agar jembatan sempit tetap aman dilintasi
  const bridgeEase = 1 - getBridgeZoneFactor(z);
  const baseFlow = Math.sin(dist * 0.015) * 14 + Math.sin(dist * 0.006) * 18;
  const switchback = (Math.sin(dist * 0.032) * 11 + Math.sin(dist * 0.064) * 3.8) * bridgeEase;
  return fadeIn * (baseFlow + switchback);
}

export function getTrackY(z) {
  const slope = z * 0.24;
  const undulation = Math.sin(z * 0.036) * 1.1 + Math.cos(z * 0.016) * 1.6;
  return slope + undulation;
}

function getRawGroundHeight(x, z) {
  const centerX = getTrackX(z);
  const baseY = getTrackY(z);
  const offset = x - centerX;
  const absOff = Math.abs(offset);

  // Jalan tanah sedikit cekung di bawah tanah hijau agar tidak menggunduk
  if (absOff <= TRACK_HALF_WIDTH) {
    const edgeT = absOff / TRACK_HALF_WIDTH;
    const rut = Math.sin(edgeT * Math.PI) * 0.06;
    const edgeRise = Math.pow(edgeT, 2.2) * 0.06;
    return baseY - 0.06 - Math.abs(rut) * 0.45 + edgeRise;
  }

  const sideDist = absOff - TRACK_HALF_WIDTH;
  // Bahu tanah hijau rata tepat di tepi jalan (tempat pagar kayu berdiri), bukit mulai naik mulus setelahnya
  const shoulderBlend = smoothstep(Math.min(1, sideDist / 3.2));
  const microBump = Math.sin(x * 0.8 + z * 0.7) * 0.14 * shoulderBlend;
  const hillWave = Math.sin(sideDist * 0.12 + z * 0.022) * 1.45 * shoulderBlend;
  const hillSlope = sideDist * 0.10 + hillWave + microBump;
  const valleyDrop = sideDist > 18 ? -(sideDist - 18) * 0.32 : 0;
  return baseY + 0.02 + hillSlope + valleyDrop;
}

export function getTerrainHeight(x, z) {
  const raw = getRawGroundHeight(x, z);
  const zFactor = getBridgeZoneFactor(z);
  if (zFactor <= 0) return raw;

  // Bentuk penampang huruf V: paling dalam tepat di tengah (sungai), naik mulus ke tebing kiri & kanan
  // sehingga tepi luar lembah tetap menyatu rapat dengan bukit (tidak terpotong/bolong).
  const relX = Math.abs(x - getTrackX(z));
  const vNorm = Math.max(0, 1 - relX / RAVINE_HALF_WIDTH);
  const vProfile = Math.pow(vNorm, 1.35); // huruf V tajam namun natural
  const totalDrop = zFactor * vProfile * RAVINE_DEPTH;

  const crag = (Math.sin(x * 0.42 + z * 0.29) * 1.15 + Math.cos(x * 0.25 - z * 0.18) * 0.9) * zFactor * vNorm;
  return raw - totalDrop + crag * 0.45;
}

/**
 * Tinggi permukaan yang bisa dilindas sepeda:
 * dek jembatan kayu jika berada tepat di atas lebar jembatan sempit,
 * selain itu kembali ke tinggi medan/jurang.
 */
export function getRideableHeight(x, z) {
  if (isInBridgeZone(z)) {
    const relX = Math.abs(x - getTrackX(z));
    if (relX <= BRIDGE_HALF_WIDTH) {
      return getTrackY(z) + 0.04;
    }
  }
  return getTerrainHeight(x, z);
}
