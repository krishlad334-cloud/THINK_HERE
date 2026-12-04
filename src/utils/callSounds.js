// Synthesized Web Audio ringtones & ringback tones (no external audio assets required)

let audioCtx = null;
let activeTimerId = null;
let activeMode = null; // 'incoming' | 'outgoing' | null
let activeGainNodes = [];
let activeOscillators = [];
let unlockListenerAttached = false;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioCtx();
  }
  return audioCtx;
}

function stopCurrentNodes() {
  activeOscillators.forEach((osc) => {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
  });
  activeGainNodes.forEach((gain) => {
    try {
      gain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  });
  activeOscillators = [];
  activeGainNodes = [];
}

function removeUnlockListener() {
  if (!unlockListenerAttached || typeof window === 'undefined') return;
  window.removeEventListener('pointerdown', handleAudioUnlock, true);
  window.removeEventListener('keydown', handleAudioUnlock, true);
  unlockListenerAttached = false;
}

function handleAudioUnlock() {
  if (!audioCtx) {
    removeUnlockListener();
    return;
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  if (audioCtx.state === 'running') {
    removeUnlockListener();
  }
}

function attachUnlockListenerIfSuspended(ctx) {
  if (!ctx || ctx.state !== 'suspended' || unlockListenerAttached || typeof window === 'undefined') {
    return;
  }
  unlockListenerAttached = true;
  window.addEventListener('pointerdown', handleAudioUnlock, true);
  window.addEventListener('keydown', handleAudioUnlock, true);
}

function playToneBurst(ctx, frequencies, startOffset, duration, peakGain = 0.08) {
  const startTime = ctx.currentTime + startOffset;
  const endTime = startTime + duration;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, startTime);
  masterGain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.025);
  masterGain.gain.setValueAtTime(peakGain, Math.max(startTime + 0.03, endTime - 0.05));
  masterGain.gain.exponentialRampToValueAtTime(0.0001, endTime);
  masterGain.connect(ctx.destination);
  activeGainNodes.push(masterGain);

  frequencies.forEach((freq) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.connect(masterGain);
    osc.start(startTime);
    osc.stop(endTime + 0.02);
    activeOscillators.push(osc);
  });
}

function triggerIncomingPattern() {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
    attachUnlockListenerIfSuspended(ctx);
    if (ctx.state === 'suspended') return;
  }
  stopCurrentNodes();
  // Warm WhatsApp-like melodic double chime
  playToneBurst(ctx, [587.33, 880], 0, 0.24, 0.07);
  playToneBurst(ctx, [659.25, 987.77], 0.26, 0.28, 0.07);
  playToneBurst(ctx, [783.99, 1174.66], 0.62, 0.36, 0.06);
}

function triggerOutgoingPattern() {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
    attachUnlockListenerIfSuspended(ctx);
    if (ctx.state === 'suspended') return;
  }
  stopCurrentNodes();
  // Soft standard ringback cadence (440Hz + 480Hz)
  playToneBurst(ctx, [440, 480], 0, 1.05, 0.035);
}

export function startIncomingRingtone() {
  if (activeMode === 'incoming' && activeTimerId) return;
  stopAllCallTones();
  activeMode = 'incoming';
  triggerIncomingPattern();
  activeTimerId = setInterval(() => {
    if (activeMode === 'incoming') triggerIncomingPattern();
  }, 2200);
}

export function startOutgoingRingback() {
  if (activeMode === 'outgoing' && activeTimerId) return;
  stopAllCallTones();
  activeMode = 'outgoing';
  triggerOutgoingPattern();
  activeTimerId = setInterval(() => {
    if (activeMode === 'outgoing') triggerOutgoingPattern();
  }, 3200);
}

export function playCallEndTone() {
  stopAllCallTones();
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  playToneBurst(ctx, [480], 0, 0.12, 0.04);
  playToneBurst(ctx, [360], 0.14, 0.16, 0.035);
}

export function stopAllCallTones() {
  activeMode = null;
  if (activeTimerId) {
    clearInterval(activeTimerId);
    activeTimerId = null;
  }
  removeUnlockListener();
  stopCurrentNodes();
}
