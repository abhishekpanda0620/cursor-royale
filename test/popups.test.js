import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, closeButton, createGame, isTrapped, step } from '../src/rules.js';
import { click, place, player, run } from './helpers.js';

/** Players a, b, c, d far apart, a holding a pop-up, no random pickups. */
function setup(ids = ['a', 'b', 'c', 'd']) {
  const s = createGame(7, ids);
  s.pickupTimer = Infinity;
  const spots = [[300, 600], [500, 600], [900, 200], [1500, 950]];
  ids.forEach((id, i) => place(s, id, ...spots[i]));
  player(s, 'a').weapon = 'popup';
  return s;
}

/** a's window has just landed on b, who is trapped. */
function trapB(s = setup()) {
  click(s, 'a', 500, 600);
  run(s, 400);
  assert.ok(isTrapped(s, player(s, 'b')));
  return s;
}

test('a pop-up shows an outline for 0.4 s and then lands centred on the click', () => {
  const s = setup();
  click(s, 'a', 500, 600);
  assert.equal(player(s, 'a').weapon, null);
  const [w] = s.popups;
  assert.deepEqual([w.x, w.y, w.w, w.h, w.landed], [390, 520, 220, 160, false]);
  run(s, 350);
  assert.equal(s.popups[0].landed, false);
  assert.ok(!isTrapped(s, player(s, 'b')));
  run(s, 50);
  assert.equal(s.popups[0].landed, true);
  assert.ok(isTrapped(s, player(s, 'b')));
});

test('a pop-up is placed at most 300 px away', () => {
  const s = setup();
  click(s, 'a', 1200, 600);
  const [w] = s.popups;
  assert.deepEqual([w.x + w.w / 2, w.y + w.h / 2], [600, 600]);
});

test('clicking without a weapon does nothing', () => {
  const s = setup();
  player(s, 'a').weapon = null;
  click(s, 'a', 500, 600);
  assert.equal(s.popups.length, 0);
});

test('a trapped player cannot move or use a weapon, and is free after 2 s', () => {
  const s = trapB();
  player(s, 'b').weapon = 'popup';
  run(s, 1900, { b: { x: 1000, y: 600, click: { x: 700, y: 600 } } });
  assert.equal(player(s, 'b').x, 500);
  assert.equal(s.popups.length, 1);
  run(s, 100);
  assert.equal(s.popups.length, 0);
  assert.ok(player(s, 'b').alive);
  run(s, 100, { b: { x: 1000, y: 600 } });
  assert.ok(player(s, 'b').x > 500);
});

test('a pop-up never traps its owner, only the others under it', () => {
  const s = setup();
  place(s, 'b', 340, 620);
  click(s, 'a', 300, 600);
  const events = run(s, 400, { a: { x: 300, y: 600 } });
  assert.ok(!isTrapped(s, player(s, 'a')));
  assert.ok(isTrapped(s, player(s, 'b')));
  assert.deepEqual(events.find((e) => e.type === 'land').trapped, ['b']);
  run(s, 100, { a: { x: 900, y: 600 } });
  assert.equal(player(s, 'a').x, 300 + CONFIG.maxSpeed / 10);
});

test('an owner standing under their own window can close it and survives', () => {
  const s = setup();
  place(s, 'b', 340, 620);
  click(s, 'a', 300, 600);
  run(s, 400);
  const x = closeButton(s.popups[0]);
  place(s, 'a', x.x - 20, x.y + 20);
  click(s, 'a', x.x, x.y);
  assert.ok(player(s, 'a').alive);
  assert.equal(player(s, 'b').alive, false);
});

test('walking under a window that already landed does not trap', () => {
  const s = trapB();
  place(s, 'c', 450, 600);
  run(s, 50);
  assert.ok(!isTrapped(s, player(s, 'c')));
});

test('a rival within 60 px deletes everyone trapped with the X', () => {
  const s = setup();
  place(s, 'c', 520, 620);
  trapB(s);
  const x = closeButton(s.popups[0]);
  place(s, 'd', x.x + 60, x.y);
  const events = click(s, 'd', x.x, x.y);
  assert.equal(player(s, 'b').alive, false);
  assert.equal(player(s, 'c').alive, false);
  assert.equal(player(s, 'b').outBy, 'd');
  assert.equal(s.popups.length, 0);
  assert.deepEqual(events.filter((e) => e.type === 'out').map((e) => e.id), ['b', 'c']);
  assert.ok(player(s, 'a').alive && player(s, 'd').alive && !s.over);
});

test('the X is out of reach beyond 60 px, and the click is not spent on a weapon', () => {
  const s = trapB();
  const x = closeButton(s.popups[0]);
  place(s, 'd', x.x + 61, x.y);
  player(s, 'd').weapon = 'popup';
  click(s, 'd', x.x, x.y);
  assert.ok(player(s, 'b').alive);
  assert.equal(s.popups.length, 1);
  assert.equal(player(s, 'd').weapon, 'popup');
});

test('a repeated tap on an X that has already closed does not spend the weapon', () => {
  const s = trapB();
  const x = closeButton(s.popups[0]);
  player(s, 'a').weapon = 'popup';
  place(s, 'a', x.x, x.y);
  for (let i = 0; i < 2; i++) step(s, { a: { ...x, click: { ...x, close: true } } }, 50);
  assert.equal(player(s, 'b').alive, false);
  assert.equal(player(s, 'a').weapon, 'popup');
  assert.equal(s.popups.length, 0);
});

test('a trapped player cannot click the X', () => {
  const s = setup();
  place(s, 'b', 580, 540);
  trapB(s);
  const x = closeButton(s.popups[0]);
  click(s, 'b', x.x, x.y);
  assert.ok(player(s, 'b').alive);
  assert.equal(s.popups.length, 1);
});

test('an outline has no working X yet', () => {
  const s = setup();
  click(s, 'a', 500, 600);
  const x = closeButton(s.popups[0]);
  place(s, 'd', x.x, x.y - 30);
  click(s, 'd', x.x, x.y);
  assert.equal(s.popups.length, 1);
});

test('a window near the edge is kept inside the world so its X can be reached', () => {
  const s = setup();
  place(s, 'a', 800, 60);
  click(s, 'a', 800, 30);
  assert.equal(s.popups[0].y, 0);
});

test('the last player alive wins and the game stops', () => {
  const s = trapB(setup(['a', 'b']));
  const x = closeButton(s.popups[0]);
  place(s, 'a', x.x, x.y);
  click(s, 'a', x.x, x.y);
  assert.deepEqual([s.over, s.winner, s.draw], [true, 'a', false]);
  const t = s.time;
  step(s, {}, 50);
  assert.equal(s.time, t);
});

test('pickups appear on the page, can be collected, and only one is held', () => {
  const s = createGame(3, ['a', 'b']);
  s.pickups = [{ id: 1, type: 'popup', x: 400, y: 600 }, { id: 2, type: 'popup', x: 410, y: 600 }];
  s.pickupTimer = Infinity;
  place(s, 'a', 400, 600);
  run(s, 100);
  assert.equal(player(s, 'a').weapon, 'popup');
  assert.deepEqual(s.pickups.map((k) => k.id), [2]);
});

test('pickups keep spawning up to the limit', () => {
  const s = createGame(3, ['a', 'b']);
  place(s, 'a', 0, 0);
  place(s, 'b', 1600, 0);
  run(s, 25000);
  assert.ok(s.pickups.length > 0 && s.pickups.length <= CONFIG.maxPickups);
});
