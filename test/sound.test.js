import test from 'node:test';
import assert from 'node:assert/strict';

/** Just enough of a browser's audio to see what is played. */
function fakeAudio() {
  const seen = { started: 0, state: 'running' };
  const param = () => new Proxy({ value: 0 }, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const node = () => new Proxy({}, {
    get: (o, k) => {
      if (k === 'connect') return (to) => to;
      if (k === 'start') return () => { seen.started++; };
      if (k === 'stop') return () => {};
      return (o[k] ??= param());
    },
    set: (o, k, v) => { o[k] = v; return true; },
  });
  globalThis.AudioContext = class {
    constructor() {
      Object.assign(this, { sampleRate: 100, currentTime: 0, destination: node() });
      for (const k of ['Gain', 'DynamicsCompressor', 'Delay', 'Oscillator', 'BufferSource', 'BiquadFilter']) this[`create${k}`] = node;
    }
    createBuffer() { return { getChannelData: () => new Float32Array(25) }; }
    async suspend() { seen.state = 'suspended'; }
    async resume() { seen.state = 'running'; }
  };
  Object.defineProperty(globalThis, 'navigator', { value: { userActivation: { hasBeenActive: true } }, configurable: true });
  return seen;
}

test('nothing sounds while the page is out of sight, and sound returns with it', async () => {
  const seen = fakeAudio();
  const { setAway, setMuted, sound } = await import('../src/sound.js');
  sound('win');
  const before = seen.started;
  assert.ok(before > 0);
  setAway(true);
  assert.equal(seen.state, 'suspended');
  sound('win');
  assert.equal(seen.started, before);
  setAway(false);
  assert.equal(seen.state, 'running');
  sound('win');
  assert.ok(seen.started > before);
  setMuted(true);
  setAway(true);
  setAway(false);
  assert.equal(seen.state, 'suspended', 'coming back does not undo mute');
  setAway(true);
  setMuted(false);
  assert.equal(seen.state, 'suspended', 'still out of sight');
});
