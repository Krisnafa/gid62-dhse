import { TRACK_HALF_WIDTH, state, keys, runtime } from '../core/config.js';
import { updateAudio } from '../core/audio.js';
import { renderer, scene, camera, sunLight } from '../core/scene.js';
import { updateViewportLayout } from '../core/viewport.js';
import { skyDome } from '../world/skyDome.js';
import { BRIDGE_HALF_WIDTH, isInBridgeZone, getTrackX, getTrackY, getTerrainHeight, getRideableHeight } from '../world/trackMath.js';
import { CHUNK_LEN, terrainChunks, updateTerrainChunk } from '../world/terrain.js';
import { BARRIER_HEIGHT, ramps, setFenceSegmentMatrices, placeRampAligned } from '../world/vegetation.js';
import { updateCones } from '../world/cones.js';
import { isNearBasecamp, updateBasecampAndFlags } from '../world/basecamp.js';
import { updateBridge } from '../world/bridge.js';
import { bikeRig, bikeGroundShadow, brakeLeverRefs, detWheels, detachedBike, detachedRotVel, detachedVel, forkLowerSlider, forkSteerGroup, frontWheelPivot, indexFingerRefs, wheelRadius } from '../entities/bikeRig.js';
import { hikers } from '../entities/hikers.js';
import { updateSmokeSprites } from './controlsAndUI.js';
import { updateDirtDust } from '../world/dust.js';
import { getSafeHikerZ, resetRun, triggerPlayerCrash } from './worldReset.js';

// ==========================================
// 13. FISIKA & LOOP RENDERING 60 FPS
// ==========================================
const elSpeed = document.getElementById('speedVal');
const elSpeedBarFill = document.getElementById('speedBarFill');
const elHudBestVal = document.getElementById('hudBestVal');
const elDist = document.getElementById('distText');
const elCrashTapPrompt = document.getElementById('crashTapPrompt');

// runtime.worldAnimTime is managed in runtime (src/core/config.js)
// runtime.lastTime is managed in runtime (src/core/config.js)
updateViewportLayout();
resetRun();
document.getElementById('hud').style.opacity = '0';
document.getElementById('pauseBtnGroup').style.visibility = 'hidden';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _detPt = new THREE.Vector3();
const DETACHED_SAMPLE_PTS = [
  new THREE.Vector3(0, 0.0, -0.68),
  new THREE.Vector3(0, 0.36, -1.04),
  new THREE.Vector3(0, 0.0, 0.66),
  new THREE.Vector3(0, 0.36, 1.02),
  new THREE.Vector3(0, 0.99, 0.42),
  new THREE.Vector3(-0.39, 0.98, -0.46),
  new THREE.Vector3(0.39, 0.98, -0.46),
  new THREE.Vector3(0, 0.80, 0.0)
];

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - runtime.lastTime) / 1000, 0.05);
  runtime.lastTime = now;
  if (!state.paused) {
    runtime.worldAnimTime += dt;
    if (state.started) state.frameCount = (state.frameCount || 0) + 1;
  }

  if (state.started && !state.paused && !state.crashed && !state.waitingFirstTouch) {
    state.pedalPulseTimer = Math.max(0, state.pedalPulseTimer - dt);
    state.brakePulseTimer = Math.max(0, state.brakePulseTimer - dt);
    state.rampCooldown = Math.max(0, state.rampCooldown - dt);

    let rawSteer = state.steerInput;
    if (keys.left) rawSteer -= 1;
    if (keys.right) rawSteer += 1;
    rawSteer = Math.max(-1, Math.min(1, rawSteer));
    state.steerSmooth += (rawSteer - state.steerSmooth) * Math.min(1, dt * 12);

    const isPedaling = state.pedalPulseTimer > 0;
    const isBraking = state.braking || keys.down || state.brakePulseTimer > 0;
    state.pedaling = isPedaling;

    const yNow = getRideableHeight(state.x, state.z);
    const yAhead = getRideableHeight(state.x, state.z - 2.0);
    const slopeDrop = Math.max(-0.55, Math.min(0.65, (yNow - yAhead) / 2.0));

    let accel = slopeDrop * 16.0;
    if (isPedaling && state.grounded) accel += 5.5;
    if (isBraking && state.grounded) accel -= 22.0;

    const drag = 0.23;
    accel -= state.speed * drag;

    state.speed = Math.max(0, Math.min(31.5, state.speed + accel * dt));

    const turnRate = 1.75 * (0.58 + 0.42 * Math.min(1, state.speed / 15));
    state.heading -= state.steerSmooth * turnRate * dt;
    state.heading = Math.max(-1.05, Math.min(1.05, state.heading));

    state.x -= Math.sin(state.heading) * state.speed * dt;
    state.z -= Math.cos(state.heading) * state.speed * dt;

    if (state.grounded && state.rampCooldown <= 0) {
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        if (Math.abs(state.x - r.x) < r.halfW && Math.abs(state.z - r.z) < r.halfL) {
          state.grounded = false;
          const speedNorm = Math.max(0.15, Math.min(1.25, state.speed / 18));
          state.vy = 4.6 + speedNorm * 4.8;
          state.rampCooldown = 0.45;
          break;
        }
      }
    }

    const onBridgeZone = isInBridgeZone(state.z);
    const groundY = onBridgeZone ? getRideableHeight(state.x, state.z) : getTerrainHeight(state.x, state.z);
    const trackCenterNow = getTrackX(state.z);
    const relX = state.x - trackCenterNow;
    const maxLaneOffset = TRACK_HALF_WIDTH - 0.16;
    const isOutsideBarrier = Math.abs(relX) > maxLaneOffset;

    if (onBridgeZone) {
      const offBridgeEdge = Math.abs(relX) > BRIDGE_HALF_WIDTH + 0.08;
      const deckY = getTrackY(state.z) + 0.04;
      if (state.grounded) {
        if (offBridgeEdge) {
          // Terpleset keluar dari jembatan kayu sempit -> jatuh ke jurang!
          state.grounded = false;
          state.vy = -1.2;
        } else {
          state.y = deckY;
        }
      } else {
        state.vy -= 22.0 * dt;
        state.y += state.vy * dt;
        if (!offBridgeEdge && state.y <= deckY && state.y >= deckY - 0.9 && state.vy <= 0) {
          state.landingCompress = Math.min(0.045, Math.abs(state.vy) * 0.0045);
          state.y = deckY;
          state.vy = 0;
          state.grounded = true;
        } else if (state.y < deckY - 6.0) {
          triggerPlayerCrash(Math.sign(relX) || 1, state.speed, 'RAVINE');
        }
      }
    } else if (state.grounded) {
      state.y = groundY;
      if (isOutsideBarrier) {
        const sign = Math.sign(relX);
        state.x = trackCenterNow + sign * maxLaneOffset;
        triggerPlayerCrash(sign, state.speed, 'BARRIER');
      }
    } else {
      state.vy -= 21.0 * dt;
      state.y += state.vy * dt;

      // Cek apakah melompat cukup tinggi melewati pembatas rendah
      const clearanceAboveGround = state.y - groundY;
      if (isOutsideBarrier && clearanceAboveGround <= BARRIER_HEIGHT && state.y > groundY + 0.05) {
        // Lompatan terlalu rendah dan menyentuh pembatas saat menyamping
        const sign = Math.sign(relX);
        state.x = trackCenterNow + sign * maxLaneOffset;
        state.y = groundY;
        state.vy = 0;
        state.grounded = true;
        triggerPlayerCrash(sign, state.speed, 'BARRIER');
      } else if (state.y <= groundY) {
        state.landingCompress = Math.min(0.045, Math.abs(state.vy) * 0.0045);
        state.y = groundY;
        state.vy = 0;
        state.grounded = true;
        if (isOutsideBarrier) {
          // Lolos melewati pembatas di udara, lalu jatuh setelah menyentuh tanah di luar jalan
          const sign = Math.sign(relX);
          triggerPlayerCrash(sign, state.speed, 'OUTSIDE_LANDING');
        }
      }
    }
  }

  if (!state.paused) {
    state.landingCompress *= Math.pow(0.04, dt);
  }

  const pedalBob = (state.started && !state.paused && !state.crashed && state.pedaling && state.grounded)
    ? Math.sin(runtime.worldAnimTime * 16.0) * 0.025
    : 0;

  if (state.crashed && !state.paused) {
    state.crashTimer += dt;
  }

  bikeRig.visible = state.started && !state.crashed;
  if (!state.started) {
    if (!state.menuDragging) {
      state.menuCamYaw = ((state.menuCamYaw || 0) - dt * 0.14) % (Math.PI * 2);
    }
    const baseMenuY = getTerrainHeight(state.x, state.z) + 1.85;
    camera.position.set(state.x, Math.max(baseMenuY, state.y + 1.85), state.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = state.menuCamYaw || 0;
    camera.rotation.x = Math.max(-0.38, Math.min(0.45, state.menuCamPitch || 0));
    camera.rotation.z = 0;
  } else if (state.crashed && state.crashType === 'BARRIER') {
    if (state.camThrowActive && !state.paused) {
      state.camThrowProgress = Math.min(1, state.camThrowProgress + dt / state.camThrowDuration);
      if (state.camThrowProgress >= 1) state.camThrowActive = false;
    }
    const t = state.camThrowProgress;
    const ease = 1 - Math.pow(1 - t, 3);
    const curX = THREE.MathUtils.lerp(state.camThrowStartX, state.camThrowTargetX, ease);
    const curZ = THREE.MathUtils.lerp(state.camThrowStartZ, state.camThrowTargetZ, ease);
    const baseY = THREE.MathUtils.lerp(state.camThrowStartY, state.camThrowTargetY, ease);
    const bounceY = Math.sin(t * Math.PI) * state.camThrowArc * (1 - t * 0.4);

    camera.position.set(curX, Math.max(baseY + bounceY, getTerrainHeight(curX, curZ) + 0.55), curZ);
    camera.rotation.order = 'YXZ';
    const finalTiltRoll = (state.crashSide || 1) * 0.68;
    const wobbleRoll = Math.sin(t * Math.PI * 2) * (1 - t) * 0.22;
    camera.rotation.y = THREE.MathUtils.lerp(state.heading * 0.6, (state.crashSide || 1) * 0.18, ease);
    camera.rotation.x = -0.14 - 0.12 * ease;
    camera.rotation.z = THREE.MathUtils.lerp(0, finalTiltRoll, ease) + wobbleRoll;
  } else {
    const fallDrop = state.crashed ? Math.min(0.95, state.crashTimer * 1.35) : 0;
    const fallRoll = state.crashed ? Math.sin(Math.min(1, state.crashTimer * 2.4) * Math.PI * 0.5) * 0.62 : 0;

    const camGroundMin = getTerrainHeight(state.x, state.z) + 0.72;
    const targetCamY = state.y + 1.58 - fallDrop + pedalBob - state.landingCompress * 1.6;
    camera.position.set(
      state.x,
      Math.max(targetCamY, camGroundMin),
      state.z
    );

    const lookZ = state.z - 12;
    const lookY = getTerrainHeight(getTrackX(lookZ), lookZ) - 0.15;
    camera.rotation.order = 'YXZ';
    const crashYawScale = state.crashed ? 0.55 : 0.88;
    camera.rotation.y = state.heading * crashYawScale;
    camera.rotation.x = Math.atan2(lookY - camera.position.y, 12) * 0.45 - (state.crashed ? 0.24 : 0);
    camera.rotation.z = -state.steerSmooth * 0.14 + fallRoll;
  }

  if (runtime.detachedActive && !state.paused) {
    detachedVel.y -= 18.5 * dt;
    detachedBike.position.addScaledVector(detachedVel, dt);
    detachedBike.rotation.x += detachedRotVel.x * dt;
    detachedBike.rotation.y += detachedRotVel.y * dt;
    detachedBike.rotation.z += detachedRotVel.z * dt;
    for (let w = 0; w < detWheels.length; w++) {
      detWheels[w].rotation.x -= 24 * dt;
    }
    let maxPen = 0;
    for (let p = 0; p < DETACHED_SAMPLE_PTS.length; p++) {
      _detPt.copy(DETACHED_SAMPLE_PTS[p]).applyQuaternion(detachedBike.quaternion).add(detachedBike.position);
      const minY = getTerrainHeight(_detPt.x, _detPt.z) + 0.04;
      const pen = minY - _detPt.y;
      if (pen > maxPen) maxPen = pen;
    }
    if (maxPen > 0) {
      detachedBike.position.y += maxPen;
      if (detachedVel.y < -1.8) {
        detachedVel.y = Math.abs(detachedVel.y) * 0.32;
      } else {
        detachedVel.y = 0;
      }
      const groundDamp = Math.pow(0.08, dt);
      detachedVel.x *= groundDamp;
      detachedVel.z *= groundDamp;
      detachedRotVel.multiplyScalar(groundDamp);
    }
    const distFromPlayer = detachedBike.position.distanceTo(camera.position);
    if (distFromPlayer > 165 || state.crashTimer > 4.2) {
      detachedBike.visible = false;
      runtime.detachedActive = false;
    }
  }

  if (state.crashed && !state.crashModalShown && state.crashTimer > 0.55) {
    if (elCrashTapPrompt && elCrashTapPrompt.style.display !== 'block') {
      elCrashTapPrompt.style.display = 'block';
    }
  }

  forkSteerGroup.rotation.y = -state.steerSmooth * 0.34;
  forkSteerGroup.rotation.z = -state.steerSmooth * 0.16 + pedalBob * 1.4;
  forkLowerSlider.position.y = state.landingCompress;

  const sunRad = THREE.MathUtils.degToRad(state.sunAngleDeg ?? 36);
  sunLight.position.set(
    state.x + Math.sin(sunRad) * 105,
    state.y + 155,
    state.z - Math.cos(sunRad) * 105
  );
  sunLight.target.position.set(state.x, state.y, state.z - 12);
  sunLight.target.updateMatrixWorld();

  const groundUnderFront = getTerrainHeight(
    state.x - Math.sin(state.heading) * 1.15,
    state.z - Math.cos(state.heading) * 1.15
  );
  bikeGroundShadow.position.set(
    state.x - Math.sin(state.heading) * 1.15,
    groundUnderFront + 0.03,
    state.z - Math.cos(state.heading) * 1.15
  );
  bikeGroundShadow.rotation.y = state.heading;
  const airHeight = Math.max(0, state.y - groundUnderFront);
  const shadowFade = Math.max(0.15, 1.0 - airHeight * 0.25);
  bikeGroundShadow.material.opacity = shadowFade;

  if (!state.paused) {
    const brakePull = (state.braking || keys.down || state.brakePulseTimer > 0) ? 1.0 : 0.0;
    for (let i = 0; i < brakeLeverRefs.length; i++) {
      const b = brakeLeverRefs[i];
      const f = indexFingerRefs[i];
      const targetLeverRot = brakePull * 0.26 * b.side;
      b.pivot.rotation.y += (targetLeverRot - b.pivot.rotation.y) * Math.min(1, dt * 18);
      f.group.rotation.y += (brakePull * 0.22 * f.side - f.group.rotation.y) * Math.min(1, dt * 18);
      f.group.rotation.x += (brakePull * 0.14 - f.group.rotation.x) * Math.min(1, dt * 18);
    }
  }

  if (state.started && !state.paused && !state.crashed && !state.waitingFirstTouch) {
    frontWheelPivot.rotation.x -= (state.speed / wheelRadius) * dt * 0.65;
  }

  skyDome.position.set(state.x, state.y - 20, state.z);
  if (state.fogEnabled && !state.paused) {
    updateSmokeSprites(dt, true);
  }
  updateDirtDust(dt, (state.braking || keys.down || state.brakePulseTimer > 0), state.steerSmooth || 0);

  // Endless Terrain Chunk Recycling (buffer dipakai ulang tanpa GC spike)
  for (let i = 0; i < terrainChunks.length; i++) {
    const ch = terrainChunks[i];
    if (ch.endZ > state.z + 45) {
      let minStart = ch.startZ;
      for (let j = 0; j < terrainChunks.length; j++) {
        if (terrainChunks[j].startZ < minStart) minStart = terrainChunks[j].startZ;
      }
      const nextStart = minStart - CHUNK_LEN;
      updateTerrainChunk(ch, nextStart);
    }
  }

  // Recycle Papan Jumping (lurus mengikuti arah jalan) & Cone Oranye-Putih
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (r.z > state.z + 22) {
      placeRampAligned(r, r.z - ramps.length * 145);
    }
  }
  updateCones(dt);

  // Endless World & Vegetation Recycling
  if (window.__worldRecycle) {
    const wr = window.__worldRecycle;
    const d = wr.dummy;
    const span = 530;

    let grassDirty = false;
    const mA = _mat4;
    const pos = _pos;
    const quat = _quat;
    const scl = _scl;
    const gStart = ((state.frameCount || 0) * 300) % wr.grassCount;
    const gEnd = Math.min(wr.grassCount, gStart + 300);
    for (let i = gStart; i < gEnd; i++) {
      wr.grassMeshA.getMatrixAt(i, mA);
      mA.decompose(pos, quat, scl);
      if (pos.z > state.z + 18) {
        const nz = pos.z - span;
        const side = Math.random() > 0.5 ? 1 : -1;
        const distBias = Math.pow(Math.random(), 1.65) * 28;
        let nx = getTrackX(nz) + side * (TRACK_HALF_WIDTH - 0.15 + distBias);
        if (isNearBasecamp(nx, nz, 0.5)) nx += side * 5.2;
        const ny = getTerrainHeight(nx, nz);
        const s = scl.x;
        const rotY = Math.random() * Math.PI * 2;
        d.position.set(nx, ny + 0.36 * s, nz);
        d.scale.set(s, s, s);
        d.rotation.set(0.08, rotY, 0);
        d.updateMatrix();
        wr.grassMeshA.setMatrixAt(i, d.matrix);
        d.rotation.set(-0.08, rotY + Math.PI * 0.45, 0);
        d.updateMatrix();
        wr.grassMeshB.setMatrixAt(i, d.matrix);
        grassDirty = true;
      }
    }
    if (grassDirty) {
      wr.grassMeshA.instanceMatrix.needsUpdate = true;
      wr.grassMeshB.instanceMatrix.needsUpdate = true;
    }

    let fernDirty = false;
    const fStart = ((state.frameCount || 0) * 200) % wr.fernCount;
    const fEnd = Math.min(wr.fernCount, fStart + 200);
    for (let i = fStart; i < fEnd; i++) {
      wr.fernMeshA.getMatrixAt(i, mA);
      mA.decompose(pos, quat, scl);
      if (pos.z > state.z + 18) {
        const nz = pos.z - span;
        const side = Math.random() > 0.5 ? 1 : -1;
        let nx = getTrackX(nz) + side * (TRACK_HALF_WIDTH + 0.4 + Math.random() * 30);
        if (isNearBasecamp(nx, nz, 0.6)) nx += side * 5.6;
        const ny = getTerrainHeight(nx, nz);
        const s = scl.x;
        const rotY = Math.random() * Math.PI * 2;
        d.position.set(nx, ny + 0.52 * s, nz);
        d.scale.set(s, s, s);
        d.rotation.set(0.22, rotY, 0);
        d.updateMatrix();
        wr.fernMeshA.setMatrixAt(i, d.matrix);
        d.rotation.set(-0.22, rotY + Math.PI / 2, 0);
        d.updateMatrix();
        wr.fernMeshB.setMatrixAt(i, d.matrix);
        fernDirty = true;
      }
    }
    if (fernDirty) {
      wr.fernMeshA.instanceMatrix.needsUpdate = true;
      wr.fernMeshB.instanceMatrix.needsUpdate = true;
    }

    if (wr.treeRecycledAt === null || Math.abs(state.z - wr.treeRecycledAt) > 65) {
      wr.treeRecycledAt = state.z;
      const tMat = _mat4;
      const tPos = _pos;
      const tQuat = _quat;
      const tScl = _scl;
      let treeDirty = false;
      for (let i = 0; i < wr.treeCount; i++) {
        wr.treeMesh.getMatrixAt(i, tMat);
        tMat.decompose(tPos, tQuat, tScl);
        if (tPos.z > state.z + 25) {
          const nz = tPos.z - span;
          const side = Math.random() > 0.5 ? 1 : -1;
          let nx = getTrackX(nz) + side * (TRACK_HALF_WIDTH + 2.6 + Math.random() * 34);
          if (isNearBasecamp(nx, nz, 2.2)) nx += side * 7.2;
          const ny = getTerrainHeight(nx, nz);
          const rotY = Math.random() * Math.PI * 2;
          d.position.set(nx, ny, nz);
          d.scale.copy(tScl);
          d.rotation.set((Math.random() - 0.5) * 0.04, rotY, (Math.random() - 0.5) * 0.04);
          d.updateMatrix();
          wr.treeMesh.setMatrixAt(i, d.matrix);
          treeDirty = true;
        }
      }
      if (treeDirty) {
        wr.treeMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Recycle Patok Kayu Penanda Jalur
    const postSpan = wr.postCount * wr.postStep;
    let postDirty = false;
    for (let i = 0; i < wr.postCount; i++) {
      wr.postMesh.getMatrixAt(i, mA);
      mA.decompose(pos, quat, scl);
      if (pos.z > state.z + 18) {
        const nz = pos.z - postSpan;
        const side = i % 2 === 0 ? 1 : -1;
        const nx = getTrackX(nz) + side * (TRACK_HALF_WIDTH + 0.2);
        const ny = isInBridgeZone(nz, 4.0) ? -9999 : getTerrainHeight(nx, nz);

        d.position.set(nx, ny + 0.22, nz);
        d.scale.set(1, 1, 1);
        d.rotation.set(0, 0.15 * side, 0.04 * side);
        d.updateMatrix();
        wr.postMesh.setMatrixAt(i, d.matrix);

        d.position.set(nx, ny + 0.38, nz);
        d.updateMatrix();
        wr.reflectorMesh.setMatrixAt(i, d.matrix);
        postDirty = true;
      }
    }
    if (postDirty) {
      wr.postMesh.instanceMatrix.needsUpdate = true;
      wr.reflectorMesh.instanceMatrix.needsUpdate = true;
    }

    // Recycle Pembatas Kayu Kiri/Kanan
    let railDirty = false;
    for (let s = 0; s < wr.railSteps; s++) {
      const curZ0 = wr.railSegmentZ[s];
      if (curZ0 > state.z + 18) {
        setFenceSegmentMatrices(wr, s, curZ0 - wr.railSpan);
        railDirty = true;
      }
    }
    if (railDirty) {
      wr.railPostMesh.instanceMatrix.needsUpdate = true;
      wr.railBeamMesh.instanceMatrix.needsUpdate = true;
    }
  }

  for (let i = 0; i < hikers.length; i++) {
    const h = hikers[i];
    if (!state.paused) h.hitCooldown = Math.max(0, h.hitCooldown - dt);

    if (h.thrown) {
      if (!state.paused) {
        h.vy -= 18.0 * dt;
        h.wx += h.vx * dt;
        h.wy += h.vy * dt;
        h.z += h.vz * dt;
        h.group.rotation.x += h.rx * dt;
        h.group.rotation.y += h.ry * dt;
        h.group.rotation.z += h.rz * dt;

        const groundH = getTerrainHeight(h.wx, h.z) + 0.18;
        if (h.wy <= groundH) {
          h.wy = groundH;
          if (h.vy < -2.2) {
            h.vy = Math.abs(h.vy) * 0.28;
          } else {
            h.vy = 0;
          }
          const damp = Math.pow(0.03, dt);
          h.vx *= damp;
          h.vz *= damp;
          h.rx *= damp;
          h.ry *= damp;
          h.rz *= damp;
        }
      }
      h.group.position.set(h.wx, h.wy, h.z);

      if (h.z > state.z + 26) {
        h.thrown = false;
        const lanes = [-1.35, -0.65, 0.0, 0.65, 1.35];
        h.laneOffset = lanes[Math.floor(Math.random() * lanes.length)];
        h.z = getSafeHikerZ(state.z - 500 - Math.random() * 80, h.laneOffset);
        h.group.rotation.set(0, h.dir > 0 ? Math.PI : 0, 0);
      }
      continue;
    }

    if (!state.paused) {
      h.z += h.dir * h.speed * dt;
      h.phase += dt * h.speed * 5.6;
    }
    if (h.z > state.z + 22) {
      const lanes = [-1.35, -0.65, 0.0, 0.65, 1.35];
      h.laneOffset = lanes[Math.floor(Math.random() * lanes.length)];
      h.z = getSafeHikerZ(state.z - 500 - Math.random() * 80, h.laneOffset);
    }
    const hx = getTrackX(h.z) + h.laneOffset;
    const hy = getTerrainHeight(hx, h.z);
    h.wx = hx;
    h.wy = hy;
    h.group.position.set(hx, hy, h.z);
    h.group.rotation.set(0, h.dir > 0 ? Math.PI : 0, 0);
    h.legL.rotation.x = Math.sin(h.phase) * 0.62;
    h.legR.rotation.x = -Math.sin(h.phase) * 0.62;
    h.armLPivot.rotation.x = -Math.sin(h.phase) * 0.48;
    h.armRPivot.rotation.x = Math.sin(h.phase) * 0.48;

    if (state.started && !state.paused && !state.crashed && h.hitCooldown <= 0) {
      const dz = Math.abs(state.z - h.z);
      const dx = Math.abs(state.x - hx);
      if (dz < 1.1 && dx < 0.85 && state.y < hy + 1.55) {
        h.hitCooldown = 2.0;
        const impactSpeed = state.speed;
        const speedRatio = Math.max(0, Math.min(1, (impactSpeed - 3.0) / 28.5));
        const throwDist = 5.0 + 5.0 * speedRatio;
        const flightTime = 0.72 + 0.22 * speedRatio;
        const horizSpeed = throwDist / flightTime;
        const sidePush = (hx >= state.x ? 1 : -1) * (0.28 + Math.random() * 0.22);

        const dirX = -Math.sin(state.heading) + sidePush;
        const dirZ = -Math.cos(state.heading);
        const norm = Math.hypot(dirX, dirZ) || 1;

        h.thrown = true;
        h.wx = hx;
        h.wy = hy + 0.2;
        h.vx = (dirX / norm) * horizSpeed;
        h.vz = (dirZ / norm) * horizSpeed;
        h.vy = 4.2 + 2.4 * speedRatio;
        h.rx = -(5.5 + 3.5 * speedRatio);
        h.ry = sidePush * 6.5;
        h.rz = -sidePush * 7.5;

        const crashSide = state.x >= hx ? 1 : -1;
        triggerPlayerCrash(crashSide, impactSpeed, 'HIKER');
      }
    }
  }

  const kmh = state.started ? Math.round(state.speed * 3.6) : 0;
  elSpeed.textContent = kmh;
  if (elSpeedBarFill) elSpeedBarFill.style.width = `${Math.min(100, Math.round((kmh / 115) * 100))}%`;
  if (elHudBestVal) elHudBestVal.textContent = `BEST ${Math.floor(runtime.bestDistance || 0)} m`;

  const traveled = state.started ? Math.max(0, Math.floor(-state.z)) : 0;
  state.distance = traveled;
  if (state.started && traveled > (runtime.bestDistance || 0)) {
    runtime.bestDistance = traveled;
    if (traveled % 5 === 0 || state.crashed) {
      saveBestDistance(traveled);
    }
  }
  elDist.textContent = `${traveled} m`;

  if (!state.paused) {
      updateBasecampAndFlags(runtime.worldAnimTime);
      updateBridge(state.z, runtime.worldAnimTime);
    }
  updateAudio(dt);
  try {
    renderer.render(scene, camera);
  } catch (e) {
    console.error('Render error:', e);
  }
}

export function startGameLoop() {
  runtime.lastTime = performance.now();
  requestAnimationFrame(animate);
}
