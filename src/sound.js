// Small sounds made on the spot, so there are no audio files to load or keep.

const KEY = 'cursor-royale-muted';
let audio = null; // made at the first sound after a click, as browsers require
let out = null;
let hiss = null; // a quarter second of noise, shared by every rumble and thud
let muted = read();

function read() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage can be blocked
  }
}

export const isMuted = () => muted;

export function setMuted(value) {
  muted = value;
  if (muted) audio?.suspend();
  else audio?.resume();
  try {
    localStorage.setItem(KEY, muted ? '1' : '0');
  } catch { /* it still works for this visit */ }
}

function ready() {
  if (audio) return true;
  if (!navigator.userActivation?.hasBeenActive || !globalThis.AudioContext) return false;
  audio = new AudioContext();
  out = audio.createGain();
  out.gain.value = 0.22;
  out.connect(audio.destination);
  hiss = audio.createBuffer(1, audio.sampleRate / 4, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return true;
}

function fadeOut(node, at, length, loud) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  node.connect(gain).connect(out);
  node.start(at);
  node.stop(at + length);
}

/** A note that slides from one pitch to another. */
function note(from, to, length, { wait = 0, type = 'triangle', loud = 0.8 } = {}) {
  const at = audio.currentTime + wait;
  const o = audio.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + length);
  fadeOut(o, at, length, loud);
}

function noise(pitch, length, loud = 1) {
  const at = audio.currentTime;
  const source = audio.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(pitch, at);
  filter.frequency.exponentialRampToValueAtTime(60, at + length);
  source.connect(filter);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(loud, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  filter.connect(gain).connect(out);
  source.start(at);
  source.stop(at + length);
}

const tune = (notes, gap, length) => notes.forEach((n, i) => note(n, n, length, { wait: i * gap }));

const SOUNDS = {
  pickup: () => tune([660, 990], 0.06, 0.12),
  land: () => { noise(900, 0.14, 0.7); note(190, 90, 0.12); },
  trapped: () => note(320, 110, 0.35, { type: 'square', loud: 0.35 }),
  close: () => { note(880, 220, 0.14, { type: 'square', loud: 0.35 }); noise(2500, 0.12, 0.5); },
  knockout: () => tune([523, 659, 784, 1047], 0.06, 0.16),
  out: () => note(420, 60, 0.7, { type: 'sawtooth', loud: 0.45 }),
  scroll: () => noise(1800, 0.35, 0.8),
  slow: () => note(700, 180, 0.4),
  block: () => tune([1200, 900], 0.05, 0.12),
  closeCall: () => note(500, 1500, 0.18),
  swat: () => { noise(700, 0.2, 1); note(1100, 700, 0.12, { loud: 0.4 }); },
  drop: () => tune([784, 784, 1047], 0.09, 0.1),
  voted: () => tune([440, 554], 0.1, 0.18),
  tick: () => note(1000, 1000, 0.05, { type: 'square', loud: 0.25 }),
  remove: () => { noise(420, 1.3, 1.3); note(90, 35, 0.9); },
  win: () => tune([523, 659, 784, 1047, 1319], 0.12, 0.35),
};

export function sound(name) {
  if (!muted && ready()) SOUNDS[name]?.();
}
