// Ember Clash — sound, synthesized live with WebAudio. No audio files:
// every effect is a short oscillator/noise burst, and the menu music is a
// tiny looping arpeggio. Silent until the player interacts (browser rule),
// and M toggles it off.
//
// Each effect is a recipe — a list of tone/noise steps — played by one
// generic step runner, so a new sound is a new row, not a new function.
let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() { ensureCtx(); }
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

// Run `fn` with a live context, or do nothing when muted / unsupported.
function withAudio(fn) {
  if (muted) return;
  const c = ensureCtx();
  if (c) fn(c);
}

function playToneStep(c, step) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = step.type;
  osc.frequency.setValueAtTime(step.freq, c.currentTime);
  if (step.slide) osc.frequency.exponentialRampToValueAtTime(step.slide, c.currentTime + step.dur);
  gain.gain.setValueAtTime(step.vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + step.dur);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + step.dur);
}

function playNoiseStep(c, step) {
  const len = Math.floor(c.sampleRate * step.dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = step.low;
  const gain = c.createGain();
  gain.gain.value = step.vol;
  src.connect(filter).connect(gain).connect(c.destination);
  src.start();
}

// One step now, or after `delay` seconds for the two-note round fanfare.
function playStep(step) {
  const run = () => withAudio((c) => {
    if (step.kind === 'tone') playToneStep(c, step);
    else playNoiseStep(c, step);
  });
  if (step.delay) setTimeout(run, step.delay * 1000);
  else run();
}

const RECIPES = {
  jab: [{ kind: 'noise', dur: 0.06, vol: 0.25, low: 3000 }],
  kick: [
    { kind: 'noise', dur: 0.12, vol: 0.4, low: 1800 },
    { kind: 'tone', freq: 160, dur: 0.1, type: 'square', vol: 0.12, slide: 70 },
  ],
  upper: [{ kind: 'tone', freq: 220, dur: 0.18, type: 'sawtooth', vol: 0.16, slide: 520 }],
  ember: [
    { kind: 'tone', freq: 420, dur: 0.25, type: 'sine', vol: 0.2, slide: 120 },
    { kind: 'noise', dur: 0.2, vol: 0.2, low: 1200 },
  ],
  hit: [
    { kind: 'noise', dur: 0.09, vol: 0.5, low: 2400 },
    { kind: 'tone', freq: 90, dur: 0.12, type: 'square', vol: 0.2, slide: 50 },
  ],
  block: [{ kind: 'tone', freq: 1200, dur: 0.06, type: 'square', vol: 0.1, slide: 900 }],
  ko: [
    { kind: 'tone', freq: 520, dur: 0.5, type: 'sawtooth', vol: 0.2, slide: 60 },
    { kind: 'noise', dur: 0.4, vol: 0.4, low: 900 },
  ],
  round: [
    { kind: 'tone', freq: 660, dur: 0.12, type: 'square', vol: 0.15 },
    { kind: 'tone', freq: 880, dur: 0.2, type: 'square', vol: 0.15, delay: 0.12 },
  ],
  jump: [{ kind: 'tone', freq: 300, dur: 0.12, type: 'sine', vol: 0.1, slide: 600 }],
};

export const sfx = Object.fromEntries(
  Object.entries(RECIPES).map(([name, steps]) => [
    name,
    () => { for (const step of steps) playStep(step); },
  ]),
);

// A bright pentatonic loop for the title screen, quiet underneath play.
const MELODY = [523, 659, 784, 880, 784, 659, 587, 659];
const music = {
  timer: null,
  step: 0,
  start() {
    if (this.timer || muted) return;
    this.step = 0;
    this.timer = setInterval(() => {
      if (!muted) {
        playStep({ kind: 'tone', freq: MELODY[this.step % MELODY.length], dur: 0.22, type: 'triangle', vol: 0.05 });
      }
      this.step += 1;
    }, 260);
  },
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },
};

export function startMusic() { music.start(); }
export function stopMusic() { music.stop(); }
