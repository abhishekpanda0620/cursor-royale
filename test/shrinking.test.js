import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createGame, flashingSection, isOnPage, isTrapped, pageRects, step } from '../src/rules.js';
import { click, jumpTo, place, player, run } from './helpers.js';

const game = (ids = ['a', 'b', 'c']) => {
  const s = createGame(5, ids);
  s.pickupTimer = Infinity;
  return s;
};
const names = (s) => pageRects(s).map((r) => r.id);
const trapHere = (s, id) => {
  const p = player(s, id);
  s.popups.push({ id: 50, owner: 'x', x: p.x - 110, y: p.y - 80, w: 220, h: 160, landed: true, ms: 2000, trapped: [id] });
};

test('sections go every 30 s in the right order', () => {
  const s = game(['a', 'b']);
  place(s, 'a', 700, 60);
  place(s, 'b', 900, 60);
  const seen = [];
  for (let i = 1; i <= 5; i++) {
    run(s, 29950);
    assert.equal(s.removed, i - 1);
    run(s, 50);
    assert.equal(s.removed, i);
    seen.push(names(s).join());
  }
  assert.deepEqual(seen, [
    'sidebar,article,hero,header', 'article,hero,header', 'hero,header', 'header', 'searchBar',
  ]);
  assert.ok(!s.over);
});

test('a section flashes for the 5 s before it goes', () => {
  const s = game();
  s.time = 24950;
  assert.equal(flashingSection(s), null);
  s.time = 25000;
  assert.equal(flashingSection(s), 'footer');
  s.time = 145000;
  s.removed = 4;
  assert.equal(flashingSection(s), 'header');
  s.time = 170000;
  s.removed = 5;
  assert.equal(flashingSection(s), null);
});

test('anyone on a section when it goes is eliminated, others are not', () => {
  const s = game();
  place(s, 'a', 800, 950);
  place(s, 'b', 800, 700);
  place(s, 'c', 800, 885); // 5 px inside the footer
  jumpTo(s, 30000);
  step(s, {}, 50);
  assert.equal(player(s, 'a').outCause, 'removed');
  assert.equal(player(s, 'c').alive, false);
  assert.deepEqual([s.over, s.winner], [true, 'b']);
});

test('the search bar survives the header', () => {
  const s = game();
  place(s, 'a', 100, 60);
  place(s, 'b', 700, 60);
  place(s, 'c', 900, 60);
  jumpTo(s, 150000);
  step(s, {}, 50);
  assert.deepEqual(s.players.map((p) => p.alive), [false, true, true]);
});

test('it is a draw when the final players go in the same step', () => {
  const s = game(['a', 'b']);
  place(s, 'a', 300, 950);
  place(s, 'b', 900, 950);
  jumpTo(s, 30000);
  step(s, {}, 50);
  assert.deepEqual([s.over, s.winner, s.draw], [true, null, true]);
});

test('the search bar narrows from 180 s and is gone at 200 s', () => {
  const s = game();
  s.removed = 5;
  s.time = 180000;
  assert.deepEqual(pageRects(s), [{ id: 'searchBar', x: 500, y: 20, w: 600, h: 80 }]);
  s.time = 190000;
  assert.deepEqual(pageRects(s), [{ id: 'searchBar', x: 650, y: 20, w: 300, h: 80 }]);
  s.time = 199950;
  place(s, 'a', 800, 60);
  place(s, 'b', 800, 50);
  place(s, 'c', 800, 40);
  step(s, {}, 50);
  assert.deepEqual([s.over, s.draw, s.time], [true, true, 200000]);
});

test('the narrowing edge carries a free player inward but drops a trapped one', () => {
  const s = game();
  s.removed = 5;
  s.time = 180000;
  place(s, 'a', 500, 60);
  place(s, 'b', 1100, 60);
  place(s, 'c', 800, 60);
  trapHere(s, 'b');
  run(s, 1000, { a: { x: 0, y: 60 } });
  assert.ok(player(s, 'a').alive);
  assert.ok(isOnPage(s, player(s, 'a').x, 60));
  assert.equal(player(s, 'b').alive, false);
});

test('a scrollbar pushes every other player 150 px over 0.4 s, away or towards by mouse side', () => {
  for (const [mouseY, sign] of [[400, -1], [600, 1]]) {
    const s = game();
    place(s, 'a', 300, 500);
    place(s, 'b', 700, 400);
    place(s, 'c', 900, 600);
    player(s, 'a').weapon = 'scrollbar';
    click(s, 'a', 300, mouseY);
    assert.equal(player(s, 'a').weapon, null);
    run(s, 350);
    assert.notEqual(player(s, 'b').y, 400 + sign * 150);
    run(s, 50);
    assert.ok(Math.abs(player(s, 'b').y - (400 + sign * 150)) < 1e-6);
    assert.ok(Math.abs(player(s, 'c').y - (600 + sign * 150)) < 1e-6);
    assert.equal(player(s, 'a').y, 500);
    run(s, 500);
    assert.ok(Math.abs(player(s, 'b').y - (400 + sign * 150)) < 1e-6);
  }
});

test('a pushed player cannot resist, and the speed cap still holds', () => {
  const s = game();
  place(s, 'a', 300, 500);
  place(s, 'b', 700, 500);
  player(s, 'a').weapon = 'scrollbar';
  player(s, 'c').weapon = 'scrollbar';
  step(s, {
    a: { x: 300, y: 500, click: { x: 300, y: 400 } },
    c: { ...player(s, 'c'), click: { x: 0, y: 0 } },
  }, 50);
  for (let i = 0; i < 16; i++) {
    const y = player(s, 'b').y;
    step(s, { b: { x: 1000, y: 900 } }, 50);
    assert.ok(Math.abs(player(s, 'b').y - y) <= 30 + 1e-9);
  }
  assert.ok(Math.abs(player(s, 'b').y - 200) < 1e-6);
});

test('a player pushed off the page is eliminated and the pusher is credited', () => {
  const s = game();
  place(s, 'a', 300, 500);
  place(s, 'b', 700, 100);
  place(s, 'c', 700, 500);
  player(s, 'a').weapon = 'scrollbar';
  click(s, 'a', 300, 400);
  run(s, 400);
  assert.equal(player(s, 'b').alive, false);
  assert.deepEqual([player(s, 'b').outCause, player(s, 'b').outBy], ['pushed', 'a']);
  assert.ok(player(s, 'c').alive);
});

test('a trapped player pushed out from under the window is free', () => {
  const s = game();
  place(s, 'a', 300, 500);
  place(s, 'b', 700, 500);
  trapHere(s, 'b');
  player(s, 'a').weapon = 'scrollbar';
  click(s, 'a', 300, 400);
  assert.ok(isTrapped(s, player(s, 'b')));
  run(s, 400);
  assert.ok(player(s, 'b').alive && !isTrapped(s, player(s, 'b')));
});

test('from 120 s scrollbars are discarded and no longer spawn', () => {
  const s = game();
  place(s, 'a', 700, 60);
  place(s, 'b', 900, 60);
  place(s, 'c', 800, 60);
  jumpTo(s, 120000);
  player(s, 'a').weapon = 'scrollbar';
  player(s, 'b').weapon = 'popup';
  s.pickups = [{ id: 1, type: 'scrollbar', x: 100, y: 60 }, { id: 2, type: 'popup', x: 200, y: 60 }];
  step(s, {}, 50);
  assert.equal(player(s, 'a').weapon, null);
  assert.equal(player(s, 'b').weapon, 'popup');
  assert.deepEqual(s.pickups.map((k) => k.type), ['popup']);
  s.pickupTimer = 0;
  for (let i = 0; i < 25; i++) {
    s.pickups = [];
    s.pickupTimer = 0;
    step(s, {}, 50);
    assert.equal(s.pickups[0].type, 'popup');
  }
});

test('both weapon types spawn early on', () => {
  const s = game();
  s.time = CONFIG.scrollbar.startMs;
  const types = new Set();
  for (let i = 0; i < 40; i++) {
    s.pickups = [];
    s.pickupTimer = 0;
    step(s, {}, 50);
    for (const k of s.pickups) types.add(k.type);
  }
  assert.deepEqual([...types].sort(), ['popup', 'scrollbar']);
});

test('the same seed and inputs give identical results', () => {
  const play = (seed) => {
    const s = createGame(seed, ['a', 'b', 'c', 'd']);
    const log = [];
    for (let i = 0; i < 1500; i++) {
      const inputs = {};
      s.players.forEach((p, n) => {
        const x = 800 + 700 * Math.sin(i / 40 + n);
        const y = 450 + 400 * Math.cos(i / 25 + n * 2);
        inputs[p.id] = { x, y, click: i % 20 === n ? { x: x + 50, y } : null };
      });
      step(s, inputs, CONFIG.stepMs);
      log.push(...s.events);
    }
    return JSON.stringify([s, log]);
  };
  assert.equal(play(42), play(42));
  assert.notEqual(play(42), play(43));
});

test('no scrollbars appear in the opening seconds', () => {
  const s = game();
  while (s.time < CONFIG.scrollbar.startMs - 50) {
    s.pickups = [];
    s.pickupTimer = 0;
    step(s, {}, 50);
    assert.ok(s.pickups.every((k) => k.type === 'popup'));
  }
});
