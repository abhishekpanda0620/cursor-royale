import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createGame, isOnPage, predict, snapshot, step } from '../src/rules.js';
import { place, player, run } from './helpers.js';

test('a new game puts every player alive on the page, at different spots', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const s = createGame(1, ids);
  assert.deepEqual(s.players.map((p) => p.id), ids);
  assert.ok(s.players.every((p) => p.alive && isOnPage(s, p.x, p.y)));
  assert.equal(new Set(s.players.map((p) => `${p.x},${p.y}`)).size, ids.length);
});

test('arrows chase the mouse at no more than the speed cap', () => {
  const s = createGame(1, ['a', 'b']);
  place(s, 'a', 200, 500);
  step(s, { a: { x: 1500, y: 500 } }, 50);
  assert.equal(player(s, 'a').x, 200 + CONFIG.maxSpeed / 20);
  run(s, 450, { a: { x: 1500, y: 500 } });
  assert.ok(Math.abs(player(s, 'a').x - (200 + CONFIG.maxSpeed / 2)) < 1e-6);
});

test('the speed cap also applies diagonally', () => {
  const s = createGame(1, ['a', 'b']);
  place(s, 'a', 200, 500);
  step(s, { a: { x: 1200, y: 900 } }, 50);
  const p = player(s, 'a');
  assert.ok(Math.abs(Math.hypot(p.x - 200, p.y - 500) - CONFIG.maxSpeed / 20) < 1e-6);
});

test('an arrow stops exactly on a nearby mouse position', () => {
  const s = createGame(1, ['a', 'b']);
  place(s, 'a', 200, 500);
  step(s, { a: { x: 210, y: 505 } }, 50);
  assert.deepEqual([player(s, 'a').x, player(s, 'a').y], [210, 505]);
});

test('players cannot walk off the world, and slide along its edge', () => {
  const s = createGame(1, ['a', 'b']);
  place(s, 'a', 100, 10);
  run(s, 1000, { a: { x: 600, y: -900 } });
  const p = player(s, 'a');
  assert.ok(p.alive);
  assert.equal(p.y, 0);
  assert.ok(p.x > 100);
});

test('players cannot walk onto a removed section, and can go around the corner', () => {
  const s = createGame(1, ['a', 'b']);
  s.removed = 2; // footer and sidebar
  s.time = 60000;
  place(s, 'b', 100, 60);
  place(s, 'a', 1090, 400);
  run(s, 500, { a: { x: 1500, y: 400 } });
  assert.deepEqual([player(s, 'a').x, player(s, 'a').y], [1100, 400]);
  run(s, 3000, { a: { x: 1500, y: 60 } });
  assert.deepEqual([player(s, 'a').x, player(s, 'a').y], [1500, 60]);
});

test('missing or non-finite input leaves a player in place', () => {
  const s = createGame(1, ['a', 'b']);
  place(s, 'a', 200, 500);
  step(s, { a: { x: NaN, y: Infinity } }, 50);
  step(s, {}, 50);
  assert.deepEqual([player(s, 'a').x, player(s, 'a').y], [200, 500]);
});

test('CONFIG matches the page layout in the brief', () => {
  assert.deepEqual(CONFIG.sections, {
    header: { x: 0, y: 0, w: 1600, h: 120 },
    hero: { x: 0, y: 120, w: 1100, h: 330 },
    article: { x: 0, y: 450, w: 1100, h: 430 },
    sidebar: { x: 1100, y: 120, w: 500, h: 760 },
    footer: { x: 0, y: 880, w: 1600, h: 120 },
  });
  assert.deepEqual(CONFIG.searchBar, { x: 500, y: 20, w: 600, h: 80 });
});

test('drawing ahead from a snapshot matches where the next step puts the player', () => {
  const s = createGame(1, ['a', 'b']);
  place(s, 'b', 800, 60);
  const check = (input) => {
    const ahead = predict(snapshot(s), 'a', input, 50);
    step(s, { a: input }, 50);
    assert.ok(Math.abs(ahead.x - player(s, 'a').x) < 0.11, `${ahead.x} ${player(s, 'a').x}`);
    assert.ok(Math.abs(ahead.y - player(s, 'a').y) < 0.11);
  };
  place(s, 'a', 200, 500);
  check({ x: 900, y: 700 }); // running
  place(s, 'a', 100, 5);
  check({ x: 600, y: -900 }); // sliding along the edge
  place(s, 'a', 300, 500);
  player(s, 'a').push = -150;
  check({ x: 900, y: 900 }); // carried by a scroll
  player(s, 'a').push = 0;
  s.popups.push({ id: 1, owner: 'b', x: 200, y: 400, w: 220, h: 160, landed: true, ms: 900, trapped: ['a'] });
  check({ x: 900, y: 900 }); // trapped
});
