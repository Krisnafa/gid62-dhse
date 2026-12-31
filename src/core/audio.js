import { state } from './config.js';

// ==========================================
// 2. PROCEDURAL WEB AUDIO ENGINE
// ==========================================
let audioCtx = null;
let masterGain = null;
let birdBusGain = null;
let windGain = null;
let windFilter = null;
let clickTimer = 0;
let birdTimer = 2.6;
const AUDIO_BOOST = 5.0;

export function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  audioCtx = new AudioContext();

  const compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 18;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.12;

  masterGain = audioCtx.createGain();
  masterGain.gain.value = AUDIO_BOOST;
  masterGain.connect(compressor);
  compressor.connect(audioCtx.destination);

  // Bus khusus burung dengan efek echo/pantulan lembah hutan
  birdBusGain = audioCtx.createGain();
  birdBusGain.gain.value = 0.42;

  const birdEchoDelay = audioCtx.createDelay(1.2);
  birdEchoDelay.delayTime.value = 0.34;

  const birdEchoFilter = audioCtx.createBiquadFilter();
  birdEchoFilter.type = 'lowpass';
  birdEchoFilter.frequency.value = 1750;

  const birdEchoFeedback = audioCtx.createGain();
  birdEchoFeedback.gain.value = 0.36;

  const birdEchoWetGain = audioCtx.createGain();
  birdEchoWetGain.gain.value = 0.48;

  birdBusGain.connect(masterGain);
  birdBusGain.connect(birdEchoDelay);
  birdEchoDelay.connect(birdEchoFilter);
  birdEchoFilter.connect(birdEchoFeedback);
  birdEchoFeedback.connect(birdEchoDelay);
  birdEchoFilter.connect(birdEchoWetGain);
  birdEchoWetGain.connect(masterGain);

  const bufferSize = audioCtx.sampleRate * 2;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const whiteNoise = audioCtx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;
  whiteNoise.loop = true;

  windFilter = audioCtx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 300;
  windFilter.Q.value = 1.2;

  windGain = audioCtx.createGain();
  windGain.gain.value = 0.0;

  whiteNoise.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(masterGain);
  whiteNoise.start(0);
}

function createPanNode(panValue) {
  if (audioCtx && typeof audioCtx.createStereoPanner === 'function') {
    const p = audioCtx.createStereoPanner();
    p.pan.value = Math.max(-0.95, Math.min(0.95, panValue));
    return p;
  }
  return null;
}

function playFreehubTick(intensity) {
  if (!audioCtx || !masterGain || !state.audioEnabled || audioCtx.state !== 'running') return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1450, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(420, audioCtx.currentTime + 0.018);

  const peak = Math.min(0.35, intensity * 0.25);
  gain.gain.setValueAtTime(peak, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.022);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.024);
}

function playBirdCallFading() {
  if (!audioCtx || !birdBusGain || !state.audioEnabled || audioCtx.state !== 'running') return;
  const now = audioCtx.currentTime;
  const species = Math.floor(Math.random() * 4);
  const panSide = (Math.random() > 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.55);
  const panner = createPanNode(panSide);
  const baseGain = 0.075 + Math.random() * 0.045;

  const scheduleNote = (offset, dur, fStart, fEnd, type, volScale) => {
    const osc = audioCtx.createOscillator();
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    const gain = audioCtx.createGain();
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((fStart + fEnd) * 0.5, now + offset);
    bp.Q.value = 3.6;

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(6.5 + Math.random() * 4.5, now + offset);
    lfoGain.gain.setValueAtTime(24 + Math.random() * 28, now + offset);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now + offset);
    osc.frequency.exponentialRampToValueAtTime(Math.max(180, fEnd), now + offset + dur);

    const distFade = Math.max(0.03, 1.0 - offset / (dur + 2.9));
    const peak = baseGain * volScale * distFade;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.linearRampToValueAtTime(peak, now + offset + Math.min(0.11, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur * 1.38);

    osc.connect(bp);
    bp.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(birdBusGain);
    } else {
      gain.connect(birdBusGain);
    }

    const stopAt = now + offset + dur * 1.48;
    lfo.start(now + offset);
    osc.start(now + offset);
    lfo.stop(stopAt);
    osc.stop(stopAt);
  };

  if (species === 0) {
    scheduleNote(0.00, 0.52, 1680, 2140, 'sine', 0.95);
    scheduleNote(0.66, 0.62, 1980, 1460, 'sine', 0.72);
    scheduleNote(1.42, 0.58, 1560, 1180, 'sine', 0.44);
  } else if (species === 1) {
    for (let i = 0; i < 4; i++) {
      const f0 = 1850 + (i % 2) * 290 - i * 95;
      scheduleNote(i * 0.36, 0.38, f0, f0 * 1.12, 'triangle', Math.pow(0.72, i));
    }
  } else if (species === 2) {
    scheduleNote(0.00, 0.85, 1480, 960, 'sine', 0.95);
    scheduleNote(0.98, 0.95, 1220, 740, 'sine', 0.58);
  } else {
    scheduleNote(0.00, 0.58, 1120, 890, 'triangle', 0.9);
    scheduleNote(0.84, 0.68, 960, 740, 'triangle', 0.6);
    scheduleNote(1.76, 0.76, 820, 610, 'triangle', 0.32);
  }
}

export function updateAudio(dt) {
  if (!audioCtx || !windGain || !windFilter || !masterGain) return;
  if (!state.audioEnabled || state.paused) {
    windGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
    return;
  }
  masterGain.gain.setTargetAtTime(AUDIO_BOOST, audioCtx.currentTime, 0.05);

  const speedRatio = Math.min(1, state.speed / 30);
  const targetGain = 0.38 * speedRatio;
  const targetFreq = 280 + speedRatio * 760;

  windGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.06);
  windFilter.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.06);

  const activePedal = state.pedaling || state.pedalPulseTimer > 0;
  if (!activePedal && state.speed > 9 && state.grounded) {
    clickTimer += dt * state.speed * 1.4;
    if (clickTimer >= 1) {
      clickTimer = 0;
      playFreehubTick(speedRatio);
    }
  }

  if (state.started) {
    birdTimer -= dt;
    if (birdTimer <= 0) {
      playBirdCallFading();
      birdTimer = 3.2 + Math.random() * 4.6;
    }
  }
}

