import test from 'node:test';
import assert from 'node:assert/strict';
import { closeButton, createGame, snapshot } from '../src/rules.js';
import { TOUCH, aim, liftFor, magnet, snapTap, tapWords, windowAt, xInReach } from '../src/touch.js';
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

function trappedNear(meX, extra) {
  return scene((s) => {
    s.popups = [{ id: 1, owner: 'a', x: 420, y: 530, w: 220, h: 160, landed: true, ms: 900, trapped: ['b'] }];
    place(s, 'a', meX, 546);
    extra?.(s);
  });
}
const X = closeButton({ x: 420, y: 530, w: 220, h: 160 });

test('a finger near a weapon steers onto it, unless there is no room for it', () => {
  const drop = (type, weapon, shield) => scene((s) => {
    s.pickups = [{ id: 1, type, x: 800, y: 700 }];
    Object.assign(player(s, 'a'), { weapon, shield });
  });
  const at = { x: 860, y: 740 };
  const weapon = { x: 800, y: 700 };
  assert.deepEqual(magnet(drop('popup', null, false), 'a', at, 100), weapon);
  assert.deepEqual(magnet(drop('popup', null, false), 'a', at, 40), at);
  assert.deepEqual(magnet(drop('popup', 'popup', false), 'a', at, 100), at);
  assert.deepEqual(magnet(drop('blocker', 'popup', false), 'a', at, 100), weapon);
  assert.deepEqual(magnet(drop('blocker', null, true), 'a', at, 100), at);
});

test('a finger near an X with a rival under it steers onto the X, before any weapon', () => {
  const at = { x: X.x + 60, y: X.y };
  const v = trappedNear(900, (s) => { s.pickups = [{ id: 1, type: 'popup', x: at.x, y: at.y }]; });
  assert.deepEqual(magnet(v, 'a', at, 100), X);
});

test('an X in reach closes by itself, only when it deletes a rival and this player is free', () => {
  assert.deepEqual(xInReach(trappedNear(X.x + 40), 'a'), X);
  assert.equal(xInReach(trappedNear(X.x + 200), 'a'), null);
  assert.equal(xInReach(trappedNear(X.x + 40, (s) => { s.popups[0].trapped = []; }), 'a'), null);
  assert.equal(xInReach(trappedNear(X.x - 30, (s) => { Object.assign(s.popups[0], { owner: 'c', trapped: ['a', 'b'] }); }), 'a'), null);
});

test('touching anywhere on a window with a rival under it picks that window', () => {
  const v = trappedNear(900);
  for (const at of [{ x: 425, y: 535 }, { x: 530, y: 610 }, { x: 635, y: 685 }]) {
    assert.equal(windowAt(v, 'a', [at])?.id, 1);
  }
  assert.equal(windowAt(v, 'a', [{ x: 400, y: 610 }]), null);
  assert.equal(windowAt(v, 'a', [{ x: 400, y: 610 }], 40)?.id, 1, 'just beside it, for a blunt finger');
  assert.equal(windowAt(v, 'a', [{ x: 0, y: 0 }, { x: 530, y: 610 }])?.id, 1, 'the finger or the point above it');
});

test('a window is left alone when it holds no rival, has not landed, or this player is stuck or out', () => {
  const at = [{ x: 530, y: 610 }];
  const pick = (change) => windowAt(trappedNear(900, change), 'a', at);
  assert.equal(pick((s) => { s.popups[0].trapped = []; }), null);
  assert.equal(pick((s) => { s.popups[0].landed = false; }), null);
  assert.equal(pick((s) => { player(s, 'a').alive = false; }), null);
  assert.equal(windowAt(trappedNear(500, (s) => { Object.assign(s.popups[0], { owner: 'c', trapped: ['a', 'b'] }); }), 'a', at), null);
});

test('on a touch screen the advice is to tap the window', () => {
  assert.equal(tapWords('Bo is trapped. Click the window!'), 'Bo is trapped. Tap the window!');
});

test('only the window that was clicked closes by itself for a mouse', () => {
  const v = trappedNear(X.x + 40);
  assert.deepEqual(xInReach(v, 'a', 1), X);
  assert.equal(xInReach(v, 'a', 2), null);
  assert.equal(xInReach(trappedNear(X.x + 200), 'a', 1), null);
});

test('the attack button aims at the nearest free rival in range', () => {
  const armed = (weapon, arrange) => scene((s) => { player(s, 'a').weapon = weapon; arrange?.(s); });
  assert.equal(aim(armed(null), 'a').ids.length, 0);
  assert.deepEqual(aim(armed('popup'), 'a'), { weapon: 'popup', ids: ['b'], at: { x: 500, y: 600 } });
  assert.deepEqual(aim(armed('popup', (s) => place(s, 'c', 300, 500)), 'a').ids, ['c']);
  assert.equal(aim(armed('popup', (s) => place(s, 'b', 700, 600)), 'a').at, null);
  assert.deepEqual(aim(armed('spinner', (s) => place(s, 'c', 300, 500)), 'a').ids.sort(), ['b', 'c']);
  assert.equal(aim(armed('popup', (s) => {
    s.popups = [{ id: 1, owner: 'c', x: 420, y: 530, w: 220, h: 160, landed: true, ms: 900, trapped: ['b'] }];
  }), 'a').at, null);
});
