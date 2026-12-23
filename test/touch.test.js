import test from 'node:test';
import assert from 'node:assert/strict';
import { closeButton, createGame, snapshot } from '../src/rules.js';
import { TOUCH, liftFor, snapTap, tapWords } from '../src/touch.js';
import { place, player } from './helpers.js';

test('the arrow stays above the fingertip, but can still reach the bottom of the screen', () => {
  assert.equal(liftFor(100, 700), TOUCH.lift);
  assert.equal(liftFor(700, 700), 0);
  for (let y = 600; y < 700; y += 1) { // going down never moves the arrow up
    assert.ok(y + 1 - liftFor(y + 1, 700) > y - liftFor(y, 700));
  }
});

function scene(arrange) {
  const s = createGame(1, ['a', 'b', 'c']);
  place(s, 'a', 300, 600);
  place(s, 'b', 500, 600);
  place(s, 'c', 1200, 200);
  arrange?.(s);
  return snapshot(s);
}

test('a tap near a rival drops the pop-up on them, a tap elsewhere stays put', () => {
  const v = scene((s) => { player(s, 'a').weapon = 'popup'; });
  assert.deepEqual(snapTap(v, 'a', { x: 550, y: 640 }), { x: 500, y: 600 });
  assert.deepEqual(snapTap(v, 'a', { x: 420, y: 300 }), { x: 420, y: 300 });
  assert.deepEqual(snapTap(scene(), 'a', { x: 550, y: 640 }), { x: 550, y: 640 });
});

test('a small screen can ask for a wider snap', () => {
  const v = scene((s) => { player(s, 'a').weapon = 'popup'; });
  assert.deepEqual(snapTap(v, 'a', { x: 500, y: 720 }), { x: 500, y: 720 });
  assert.deepEqual(snapTap(v, 'a', { x: 500, y: 720 }, 140), { x: 500, y: 600 });
});

test('a tap near an X in reach hits it, but only when it would delete someone', () => {
  const window = { id: 1, owner: 'a', x: 420, y: 530, w: 220, h: 160, landed: true, ms: 900, trapped: ['b'] };
  const x = closeButton(window);
  const near = (trapped, dx) => scene((s) => {
    s.popups = [{ ...window, trapped }];
    place(s, 'a', x.x + dx, x.y);
  });
  const tap = { x: x.x + 40, y: x.y + 40 };
  assert.deepEqual(snapTap(near(['b'], 50), 'a', tap), x);
  assert.deepEqual(snapTap(near(['b'], 200), 'a', tap), tap);
  assert.deepEqual(snapTap(near([], 50), 'a', tap), tap);
});

test('advice speaks of taps on a touch screen and leaves names alone', () => {
  assert.equal(tapWords('Click on Clickbert, then click the X.'), 'Tap on Clickbert, then tap the X.');
  assert.equal(tapWords('unless a rival clicks the red X'), 'unless a rival taps the red X');
});
