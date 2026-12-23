// Small sounds made on the spot, so there are no audio files to load or keep.

const KEY = 'cursor-royale-muted';
let audio = null; // made at the first sound after a click, as browsers require
let out = null;
let hiss = null; // a quarter second of noise, shared by every rumble and thud
let muted = read();
let away = false; // the page is hidden or closed

function read() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage can be blocked
  }
}

export const isMuted = () => muted;

/** Stops the audio itself, so that notes already on their way are cut off too. */
function settle() {
  const change = muted || away ? audio?.suspend() : audio?.resume();
  change?.catch(() => {}); // refused while closing, or until the next touch
}

export function setAway(value) {
  away = value;
  settle();
}

export function setMuted(value) {
  muted = value;
  settle();
  try {
    localStorage.setItem(KEY, muted ? '1' : '0');
  } catch { /* it still works for this visit */ }
}

/** Builds the mixer: everything goes through a little echo and a limiter. */
export function prepare(context) {
  audio = context;
  out = audio.createGain();
  out.gain.value = 0.5;
  const limiter = audio.createDynamicsCompressor();
  out.connect(limiter).connect(audio.destination);
  const echo = audio.createDelay(0.25);
  const again = audio.createGain();
  echo.delayTime.value = 0.17;
  again.gain.value = 0.24;
  out.connect(echo).connect(again).connect(limiter);
  again.connect(echo);

  hiss = audio.createBuffer(1, audio.sampleRate / 4, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function ready() {
  if (audio) return true;
  if (!navigator.userActivation?.hasBeenActive || !globalThis.AudioContext) return false;
  prepare(new AudioContext());
  return true;
}

// ------------------------------------------------------------- instruments
// `wait` is seconds from now. Notes are numbered in semitones, 0 is middle C.

const pitch = (semitone) => 261.63 * 2 ** (semitone / 12);

/** Quick rise, then a fade, so nothing starts or stops with a click. */
function shaped(source, at, length, loud, attack = 0.006) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(gain).connect(out);
}

function tone(from, to, length, { wait = 0, type = 'sine', loud = 0.3 } = {}) {
  const at = audio.currentTime + wait;
  const o = audio.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + length);
  shaped(o, at, length, loud);
  o.start(at);
  o.stop(at + length);
}

/** Noise through a moving filter: thuds, whooshes, rumbles and cymbals. */
function wind(from, to, length, { wait = 0, type = 'lowpass', loud = 0.5, attack = 0.006, q = 1 } = {}) {
  const at = audio.currentTime + wait;
  const source = audio.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter);
  shaped(filter, at, length, loud, attack);
  source.start(at);
  source.stop(at + length);
}

/** Struck metal: the off-key overtones are what make it ring. */
function bell(semitone, wait = 0, loud = 0.22, length = 0.7) {
  const f = pitch(semitone);
  tone(f, f, length, { wait, loud });
  tone(f * 2.76, f * 2.76, length * 0.5, { wait, loud: loud * 0.35 });
  tone(f * 5.4, f * 5.4, length * 0.2, { wait, loud: loud * 0.2 });
}

/** Two slightly detuned saws whose filter opens as they are blown. */
function brass(semitone, wait, length, loud = 0.16) {
  const at = audio.currentTime + wait;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(500, at);
  filter.frequency.exponentialRampToValueAtTime(3200, at + 0.05);
  filter.frequency.exponentialRampToValueAtTime(900, at + length);
  for (const detune of [-7, 7]) {
    const o = audio.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = pitch(semitone);
    o.detune.value = detune;
    o.connect(filter);
    o.start(at);
    o.stop(at + length);
  }
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + 0.025);
  gain.gain.setValueAtTime(loud, at + length * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  filter.connect(gain).connect(out);
}

function drum(wait = 0, loud = 0.8) {
  tone(150, 45, 0.28, { wait, loud });
  wind(1800, 200, 0.07, { wait, loud: loud * 0.4 });
}

const cymbal = (wait, length = 1.4, loud = 0.22) => wind(7000, 5000, length, { wait, type: 'highpass', loud });

// ------------------------------------------------------------------- tunes

/** Three pick-up notes, two climbing chords, then the big one with bells and a crowd. */
function fanfare(start, up, hold) {
  for (const i of [0, 1, 2]) brass(up + 7, start + i * 0.12, 0.11, 0.2);
  const chords = [
    { at: 0.38, length: 0.36, bass: -16, notes: [-4, 0, 3, 12] },
    { at: 0.76, length: 0.36, bass: -14, notes: [-2, 2, 5, 14] },
    { at: 1.14, length: hold, bass: -12, notes: [0, 4, 7, 16, 19] },
  ];
  for (const { at, length, bass, notes } of chords) {
    const wait = start + at;
    drum(wait);
    tone(pitch(up + bass), pitch(up + bass), length, { wait, type: 'triangle', loud: 0.45 });
    for (const n of notes) brass(up + n, wait, length, 0.11);
  }
  const top = start + 1.14;
  cymbal(top);
  [24, 28, 31, 36, 31, 36, 40, 43].forEach((n, i) => bell(up + n, top + 0.1 + i * 0.09, 0.1));
}

/** A small crowd: breathy noise around the pitch of voices, swelling and dying away. */
function cheer(wait, length) {
  wind(900, 1300, length, { wait, type: 'bandpass', loud: 0.5, attack: length * 0.3, q: 0.8 });
  wind(2100, 1700, length, { wait, type: 'bandpass', loud: 0.25, attack: length * 0.4, q: 1.5 });
}

const SOUNDS = {
  start: () => { [0, 4, 7].forEach((n, i) => bell(n + 12, i * 0.09, 0.16)); brass(12, 0.3, 0.45); brass(7, 0.3, 0.45); drum(0.3, 0.6); },
  pickup: () => { bell(19, 0, 0.18, 0.25); bell(24, 0.07, 0.22, 0.5); },
  land: () => { drum(0, 0.6); tone(420, 210, 0.09, { type: 'square', loud: 0.06 }); },
  trapped: () => { drum(0, 0.8); brass(-5, 0.02, 0.22, 0.2); brass(-6, 0.2, 0.5, 0.2); },
  close: () => { tone(900, 200, 0.16, { type: 'triangle', loud: 0.8 }); wind(5000, 900, 0.14, { loud: 0.9 }); },
  /** Climbs with every rival deleted in the match. */
  knockout: (nth = 1) => {
    const up = Math.min(nth - 1, 5) * 2;
    drum(0, 0.9);
    wind(5000, 300, 0.3, { loud: 0.45 });
    [12, 16, 19, 24].forEach((n, i) => { brass(up + n - 12, 0.05 + i * 0.07, 0.16, 0.14); bell(up + n, 0.05 + i * 0.07, 0.16); });
  },
  out: () => {
    wind(3000, 120, 0.5, { loud: 0.5 });
    [7, 6, 5].forEach((n, i) => brass(n - 12, 0.08 + i * 0.2, 0.19, 0.2));
    tone(pitch(-8), pitch(-13), 0.8, { wait: 0.68, type: 'sawtooth', loud: 0.12 });
  },
  scroll: () => { wind(400, 3500, 0.4, { type: 'bandpass', loud: 0.9, attack: 0.12 }); tone(180, 520, 0.35, { loud: 0.2 }); },
  slow: () => { [19, 14, 10, 7].forEach((n, i) => bell(n, i * 0.1, 0.17, 0.4)); tone(500, 120, 0.6, { type: 'triangle', loud: 0.2 }); },
  block: () => { bell(31, 0, 0.25, 0.8); bell(26, 0.02, 0.18, 0.6); wind(6000, 2500, 0.08, { loud: 0.3 }); },
  closeCall: () => { wind(500, 5000, 0.28, { type: 'bandpass', loud: 0.9, attack: 0.1, q: 2 }); bell(24, 0.14, 0.18, 0.4); bell(31, 0.2, 0.18, 0.6); },
  swat: () => { drum(0, 1); wind(2500, 300, 0.16, { loud: 0.6 }); tone(700, 1050, 0.12, { wait: 0.12, type: 'triangle', loud: 0.2 }); tone(1050, 620, 0.3, { wait: 0.24, type: 'triangle', loud: 0.2 }); },
  drop: () => { for (const i of [0, 1, 2]) bell(19, i * 0.1, 0.18, 0.2); bell(24, 0.32, 0.22, 0.7); },
  voted: () => { drum(0, 0.6); bell(3, 0.02, 0.22, 1); bell(-3, 0.25, 0.22, 1.4); },
  /** Seconds left: higher and louder as time runs out. */
  tick: (left = 5) => tone(pitch(24 - left * 2), pitch(24 - left * 2), 0.14, { type: 'triangle', loud: 1 - left * 0.09 }),
  remove: () => { drum(0, 1); wind(3500, 50, 1.6, { loud: 0.9 }); tone(75, 28, 1.3, { loud: 0.7 }); for (const i of [0, 1, 2, 3]) wind(2600 - i * 400, 300, 0.1, { wait: 0.12 + i * 0.13, loud: 0.35 }); },
  finalTwo: () => { for (const i of [0, 1, 2]) { drum(i * 0.5, 0.8); drum(i * 0.5 + 0.16, 0.5); } brass(-12, 0, 1.4, 0.14); brass(-5, 0.5, 0.9, 0.12); },
  /** The match ended with somebody else on top. */
  over: () => { [12, 7, 4, 0].forEach((n, i) => bell(n, i * 0.16, 0.18, 0.9)); brass(0, 0.64, 0.8, 0.08); brass(4, 0.64, 0.8, 0.08); },
  win: () => { fanfare(0, 0, 1.6); cheer(1.1, 2.6); },
  /** Winning the whole series: the fanfare again, a step higher, and more crowd. */
  champion: () => { fanfare(0, 0, 0.8); fanfare(1.98, 2, 2.2); cheer(1.1, 5); cymbal(4, 2, 0.14); },
};

/** detail is what the sound needs to know, such as seconds left. */
export function sound(name, detail) {
  try {
    if (!muted && !away && ready()) SOUNDS[name]?.(detail);
  } catch { /* a device without sound can still play */ }
}
