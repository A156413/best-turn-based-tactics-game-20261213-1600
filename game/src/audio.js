// audio.js — tiny synthesized sound effects. No audio files: every clink,
// bowstring and ember-burst is a few oscillators and a noise buffer shaped
// on the fly, so the game stays fully offline.

let context = null;
let enabled = true;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

export function setSoundEnabled(value) { enabled = value; }
export function soundEnabled() { return enabled; }

function tone({ from, to, seconds, type = 'sine', gain = 0.12, delay = 0 }) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst({ seconds, gain = 0.1, delay = 0, lowpass = 2400 }) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(start);
}

export const sfx = {
  select() { tone({ from: 660, to: 880, seconds: 0.07, type: 'triangle', gain: 0.05 }); },
  move() { noiseBurst({ seconds: 0.12, gain: 0.035, lowpass: 900 }); },
  sword() { noiseBurst({ seconds: 0.16, gain: 0.12, lowpass: 4200 }); tone({ from: 320, to: 90, seconds: 0.14, type: 'sawtooth', gain: 0.05 }); },
  bow() { tone({ from: 900, to: 240, seconds: 0.16, type: 'triangle', gain: 0.07 }); noiseBurst({ seconds: 0.08, gain: 0.04, delay: 0.1, lowpass: 3000 }); },
  magic() { tone({ from: 420, to: 1250, seconds: 0.28, type: 'sine', gain: 0.09 }); tone({ from: 840, to: 1900, seconds: 0.24, type: 'triangle', gain: 0.04, delay: 0.05 }); },
  nova() { noiseBurst({ seconds: 0.5, gain: 0.2, lowpass: 1400 }); tone({ from: 160, to: 45, seconds: 0.5, type: 'sine', gain: 0.18 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ from: f, to: f, seconds: 0.22, type: 'sine', gain: 0.06, delay: i * 0.09 })); },
  hurt() { tone({ from: 210, to: 110, seconds: 0.16, type: 'square', gain: 0.05 }); },
  miss() { noiseBurst({ seconds: 0.1, gain: 0.05, lowpass: 5200 }); },
  death() { tone({ from: 300, to: 55, seconds: 0.55, type: 'triangle', gain: 0.12 }); },
  shield() { tone({ from: 440, to: 440, seconds: 0.18, type: 'triangle', gain: 0.07 }); tone({ from: 660, to: 660, seconds: 0.24, type: 'triangle', gain: 0.06, delay: 0.08 }); },
  curse() { tone({ from: 620, to: 180, seconds: 0.45, type: 'sawtooth', gain: 0.045 }); },
  turn() { tone({ from: 392, to: 392, seconds: 0.14, type: 'triangle', gain: 0.06 }); tone({ from: 587, to: 587, seconds: 0.2, type: 'triangle', gain: 0.06, delay: 0.11 }); },
  victory() { [392, 523, 659, 784].forEach((f, i) => tone({ from: f, to: f, seconds: 0.34, type: 'triangle', gain: 0.09, delay: i * 0.16 })); },
  defeat() { [330, 262, 196, 147].forEach((f, i) => tone({ from: f, to: f * 0.97, seconds: 0.4, type: 'triangle', gain: 0.09, delay: i * 0.2 })); },
};
