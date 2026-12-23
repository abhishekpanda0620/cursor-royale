import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createGame, snapshot, step } from '../src/rules.js';
import { place } from './helpers.js';

const quiet = () => {
  const s = createGame(4, ['a', 'b'], { extras: true });
  place(s, 'a', 5, 5);
  place(s, 'b', 1595, 5);
  return s;
};

test('the kind of the next weapon is known ahead, and that kind drops', () => {
  const s = quiet();
  step(s, {}, 50);
  let drops = 0;
  for (let i = 0; i < 600; i++) {
    const { next } = snapshot(s);
    assert.ok(next);
    s.pickups = [];
    step(s, {}, 50);
    if (!s.pickups.length) continue;
    assert.equal(s.pickups[0].type, next);
    drops++;
  }
  assert.ok(drops >= 5, `${drops} drops`);
});

test('screens are told the kind only, never where or when', () => {
  const s = quiet();
  step(s, {}, 50);
  assert.equal(typeof snapshot(s).next, 'string');
  assert.ok(!('pickupTimer' in snapshot(s)));
});

test('a scrollbar that would come too late is announced as a pop-up instead', () => {
  const s = quiet();
  s.time = CONFIG.scrollbar.stopMs - 100;
  s.next = 'scrollbar';
  s.pickupTimer = 1000;
  step(s, {}, 50);
  assert.equal(snapshot(s).next, 'popup');
});
