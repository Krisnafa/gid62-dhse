import { TRACK_HALF_WIDTH, state, keys, runtime } from '../core/config.js';
import { saveBestDistance } from '../core/storage.js';
import { camera } from '../core/scene.js';
import { getTrackX, getTerrainHeight } from '../world/trackMath.js';
import { CHUNK_LEN, terrainChunks, updateTerrainChunk } from '../world/terrain.js';
import { ramps, setFenceSegmentMatrices, placeRampAligned } from '../world/vegetation.js';
import { resetCones } from '../world/cones.js';
import { basecampGroup, isNearBasecamp, updateBasecampAndFlags } from '../world/basecamp.js';
import { bikeGroundShadow, bikeRig, detachedBike, detachedRotVel, detachedVel } from '../entities/bikeRig.js';
import { hikerSpecs, hikers } from '../entities/hikers.js';
import { getUiHooks } from './uiHooks.js';

export function getSafeHikerZ(targetZ, laneOffset) {
  let z = targetZ;
  for (let pass = 0; pass < 4; pass++) {
    let shifted = false;
    for (let j = 0; j < ramps.length; j++) {
      const r = ramps[j];
      if (Math.abs(z - r.z) < r.halfL + 6.0 && Math.abs(laneOffset) < r.halfW + 1.0) {
        z = r.z - r.halfL - 10.0;
        shifted = true;
        break;
      }
    }
    if (!shifted) break;
  }
  return z;
}

export function resetWorldPositions() {
  // 1. Reset chunk terrain ke posisi awal (z = 30 ke -390) memakai buffer ulang
  for (let i = 0; i < terrainChunks.length; i++) {
    const ch = terrainChunks[i];
    const startZ = 30 - i * CHUNK_LEN;
    updateTerrainChunk(ch, startZ);
  }

  // 2. Reset papan jumping (lurus mengikuti arah jalan) & cone oranye-putih
  for (let i = 0; i < ramps.length; i++) {
    placeRampAligned(ramps[i], -95 - i * 145);
  }
  resetCones();

  // 3. Reset pendaki (menghindari posisi papan lompat)
  for (let i = 0; i < hikers.length; i++) {
    const h = hikers[i];
    const sp = hikerSpecs[i % hikerSpecs.length];
    const hz = getSafeHikerZ(-58 - i * 95, sp.lane);
    const hx = getTrackX(hz) + sp.lane;
    const hy = getTerrainHeight(hx, hz);
    h.laneOffset = sp.lane;
    h.dir = sp.dir;
    h.z = hz;
    h.hitCooldown = 0;
    h.thrown = false;
    h.wx = hx;
    h.wy = hy;
    h.vx = 0;
    h.vy = 0;
    h.vz = 0;
    h.group.position.set(hx, hy, hz);
    h.group.rotation.set(0, sp.dir > 0 ? Math.PI : 0, 0);
  }

  // 4. Reset rumput, pakis, dan pohon cemara
  if (window.__worldRecycle) {
    const wr = window.__worldRecycle;
    const d = wr.dummy;
    wr.treeRecycledAt = null;

    for (let i = 0; i < wr.grassCount; i++) {
      const z = -3 - Math.random() * 540;
      const side = Math.random() > 0.5 ? 1 : -1;
      const distBias = Math.pow(Math.random(), 1.65) * 28;
      let x = getTrackX(z) + side * (TRACK_HALF_WIDTH - 0.15 + distBias);
      if (isNearBasecamp(x, z, 0.5)) x += side * 5.2;
      const y = getTerrainHeight(x, z);
      const s = 0.7 + Math.random() * 0.85;
      const rotY = Math.random() * Math.PI * 2;

      d.position.set(x, y + 0.36 * s, z);
      d.scale.set(s, s, s);
      d.rotation.set(0.08, rotY, 0);
      d.updateMatrix();
      wr.grassMeshA.setMatrixAt(i, d.matrix);

      d.rotation.set(-0.08, rotY + Math.PI * 0.45, 0);
      d.updateMatrix();
      wr.grassMeshB.setMatrixAt(i, d.matrix);
    }
    wr.grassMeshA.instanceMatrix.needsUpdate = true;
    wr.grassMeshB.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wr.fernCount; i++) {
      const z = -5 - Math.random() * 535;
      const side = Math.random() > 0.5 ? 1 : -1;
      let x = getTrackX(z) + side * (TRACK_HALF_WIDTH + 0.4 + Math.random() * 30);
      if (isNearBasecamp(x, z, 0.6)) x += side * 5.6;
      const y = getTerrainHeight(x, z);
      const s = 0.75 + Math.random() * 1.05;
      const rotY = Math.random() * Math.PI * 2;

      d.position.set(x, y + 0.52 * s, z);
      d.scale.set(s, s, s);
      d.rotation.set(0.22, rotY, 0);
      d.updateMatrix();
      wr.fernMeshA.setMatrixAt(i, d.matrix);

      d.rotation.set(-0.22, rotY + Math.PI / 2, 0);
      d.updateMatrix();
      wr.fernMeshB.setMatrixAt(i, d.matrix);
    }
    wr.fernMeshA.instanceMatrix.needsUpdate = true;
    wr.fernMeshB.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wr.treeCount; i++) {
      const z = -12 - Math.random() * 520;
      const side = Math.random() > 0.5 ? 1 : -1;
      let x = getTrackX(z) + side * (TRACK_HALF_WIDTH + 2.6 + Math.random() * 34);
      if (isNearBasecamp(x, z, 2.2)) x += side * 7.2;
      const y = getTerrainHeight(x, z);
      const scaleW = 0.85 + Math.random() * 0.9;
      const scaleH = scaleW * (0.95 + Math.random() * 0.28);
      const rotY = Math.random() * Math.PI * 2;
      const leanX = (Math.random() - 0.5) * 0.04;
      const leanZ = (Math.random() - 0.5) * 0.04;

      d.position.set(x, y, z);
      d.scale.set(scaleW, scaleH, scaleW);
      d.rotation.set(leanX, rotY, leanZ);
      d.updateMatrix();
      wr.treeMesh.setMatrixAt(i, d.matrix);
    }
    wr.treeMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < wr.postCount; i++) {
      const z = -12 - i * wr.postStep;
      const side = i % 2 === 0 ? 1 : -1;
      const x = getTrackX(z) + side * (TRACK_HALF_WIDTH + 0.2);
      const y = getTerrainHeight(x, z);

      d.position.set(x, y + 0.22, z);
      d.scale.set(1, 1, 1);
      d.rotation.set(0, 0.15 * side, 0.04 * side);
      d.updateMatrix();
      wr.postMesh.setMatrixAt(i, d.matrix);

      d.position.set(x, y + 0.38, z);
      d.updateMatrix();
      wr.reflectorMesh.setMatrixAt(i, d.matrix);
    }
    wr.postMesh.instanceMatrix.needsUpdate = true;
    wr.reflectorMesh.instanceMatrix.needsUpdate = true;

    for (let s = 0; s < wr.railSteps; s++) {
      setFenceSegmentMatrices(wr, s, 12 - s * wr.railPostStep);
    }
    wr.railPostMesh.instanceMatrix.needsUpdate = true;
    wr.railBeamMesh.instanceMatrix.needsUpdate = true;
  }
}

export function triggerPlayerCrash(sideSign, impactSpeed, crashType = 'BARRIER') {
  const _best = saveBestDistance(state.distance);
  runtime.bestDistance = _best;
  if (state.crashed) return;
  const crashSpeed = Math.max(3.0, impactSpeed);
  const speedRatio = Math.max(0, Math.min(1, (crashSpeed - 3.0) / 28.5));
  const launchSpeed = crashSpeed * (0.45 + 0.65 * speedRatio);
  const launchUp = 1.6 + 6.4 * speedRatio;
  const spinScale = 0.25 + 0.85 * speedRatio;

  state.crashed = true;
  state.crashType = crashType;
  state.crashSide = sideSign || 1;
  state.crashTimer = 0;
  state.speed = 0;
  state.steerInput = 0;
  state.steerSmooth = 0;
  getUiHooks().clearGestureState?.();
  bikeRig.visible = false;
  bikeGroundShadow.visible = false;
  const pbg = document.getElementById('pauseBtnGroup');
  if (pbg) pbg.style.visibility = 'hidden';

  const crashDescEl = document.getElementById('crashDesc');
  if (crashDescEl) {
    crashDescEl.textContent = crashType === 'RAVINE'
      ? 'Kamu terjatuh ke dalam jurang berkabut!'
      : 'Sepeda terlepas dan meluncur jauh ke depan.';
  }
  if (crashType === 'BARRIER') {
    // Kamera terlempar 2 meter ke depan dan berhenti miring di tengah jalan
    const throwDist = 2.0;
    const targetZ = state.z - throwDist;
    const targetCenterX = getTrackX(targetZ);
    const targetGroundY = getTerrainHeight(targetCenterX, targetZ);

    state.camThrowActive = true;
    state.camThrowProgress = 0;
    state.camThrowDuration = Math.max(0.32, 0.62 - 0.26 * speedRatio);
    state.camThrowStartX = camera.position.x;
    state.camThrowStartY = camera.position.y;
    state.camThrowStartZ = camera.position.z;
    state.camThrowTargetX = targetCenterX;
    state.camThrowTargetZ = targetZ;
    state.camThrowTargetY = targetGroundY + 0.42;
    state.camThrowArc = 0.35 + 0.45 * speedRatio;
  } else {
    state.camThrowActive = false;
  }

  runtime.detachedActive = true;
  detachedBike.visible = true;
  detachedBike.position.set(
    state.x - Math.sin(state.heading) * 1.15,
    state.y + 0.55,
    state.z - Math.cos(state.heading) * 1.15
  );
  detachedBike.rotation.set(0.14, state.heading, sideSign * 0.35);
  detachedVel.set(
    -Math.sin(state.heading) * launchSpeed + sideSign * (1.2 + 4.2 * speedRatio),
    launchUp,
    -Math.cos(state.heading) * launchSpeed
  );
  detachedRotVel.set(
    6.8 * spinScale,
    sideSign * 3.8 * spinScale,
    -sideSign * 8.2 * spinScale
  );
}

export function resetRun() {
  state.z = 0;
  state.x = getTrackX(0);
  state.y = getTerrainHeight(state.x, 0);
  state.vy = 0;
  state.speed = 12;
  const dxInit = getTrackX(-6) - getTrackX(0);
  state.heading = Math.atan2(-dxInit, 6);
  state.steerInput = 0;
  state.steerSmooth = 0;
  state.pedaling = false;
  state.braking = false;
  state.grounded = true;
  state.pedalPulseTimer = 0;
  state.brakePulseTimer = 0;
  state.landingCompress = 0;
  state.rampCooldown = 0;
  state.frameCount = 0;
  keys.left = false;
  keys.right = false;
  keys.up = false;
  keys.down = false;
  getUiHooks().clearGestureState?.();
  state.crashed = false;
  state.crashType = 'BARRIER';
  state.crashSide = 1;
  state.crashTimer = 0;
  state.crashModalShown = false;
  state.camThrowActive = false;
  state.camThrowProgress = 0;
  runtime.detachedActive = false;
  detachedBike.visible = false;
  bikeRig.visible = true;
  bikeGroundShadow.visible = true;
  basecampGroup.visible = true;
  resetWorldPositions();
  document.getElementById('crashModal').style.display = 'none';
  const ctp = document.getElementById('crashTapPrompt');
  if (ctp) ctp.style.display = 'none';
  const pbg = document.getElementById('pauseBtnGroup');
  if (pbg) pbg.style.visibility = state.started ? 'visible' : 'hidden';
  getUiHooks().applyFogState?.();
  getUiHooks().applyColorSharpness?.();
  updateBasecampAndFlags(runtime.worldAnimTime);
  runtime.lastTime = performance.now();
}

