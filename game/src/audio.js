// Synthesised rink audio: stone rumble, sweeping, clacks and crowd swells.
// No audio files; everything is WebAudio noise and oscillators.

let ctx = null;
let rumbleGain = null;
let sweepGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const noise = noiseBuffer();
    const rumble = ctx.createBufferSource();
    rumble.buffer = noise; rumble.loop = true;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 220;
    rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
    rumble.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
    rumble.start();
    const sweep = ctx.createBufferSource();
    sweep.buffer = noise; sweep.loop = true; sweep.playbackRate.value = 1.7;
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass'; sweepFilter.frequency.value = 2400;
    sweepGain = ctx.createGain(); sweepGain.gain.value = 0;
    sweep.connect(sweepFilter).connect(sweepGain).connect(ctx.destination);
    sweep.start();
  } catch { ctx = null; }
}

function noiseBuffer() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  return buffer;
}

export function setSlideAudio(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  sweepGain.gain.setTargetAtTime(sweeping ? 0.05 : 0, t, 0.05);
}

export function clack(strength) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 700, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05 + strength * 0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.13);
}

export function releaseWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(1600, t + 0.25);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.08, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t); src.stop(t + 0.45);
}

export function scoreChime(big) {
  if (!ctx) return;
  const notes = big ? [523, 659, 784, 1047] : [659, 784];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.11;
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.75);
  });
}
