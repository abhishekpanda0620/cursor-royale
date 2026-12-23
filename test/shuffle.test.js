import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG, contains, createGame, lastSpot, pageRects, snapshot, step, touch, voteChoices,
} from '../src/rules.js';
import { botInputs, createBots } from '../src/bots.js';
import { hint } from '../src/hints.js';
import { jumpTo, place, player } from './helpers.js';

const shuffled = (seed, ids = ['a', 'b']) => createGame(seed, ids, { shuffle: true });
const games = Array.from({ length: 300 }, (_, seed) => shuffled(seed));

test('a shuffled match ends in any section, in many different orders', () => {
  assert.deepEqual(new Set(games.map((s) => s.order.at(-1))), new Set(Object.keys(CONFIG.sections)));
  assert.ok(new Set(games.map((s) => s.order.join())).size > 20);
  assert.deepEqual(createGame(1, ['a']).order, CONFIG.removalOrder, 'only when asked');
});

test('whatever the order, the page stays in one piece and the last spot is on the last section', () => {
  for (const { order } of games) {
    assert.deepEqual([...order].sort(), Object.keys(CONFIG.sections).sort());
    for (let removed = 0; removed < 5; removed++) {
      const rects = pageRects({ order, removed, time: 0 });
      const joined = [rects[0]];
      for (const r of joined) for (const q of rects) if (!joined.includes(q) && touch(r, q)) joined.push(q);
      assert.equal(joined.length, rects.length, `${order} splits after ${removed}`);
      if (removed < 4) assert.ok(!voteChoices({ order, removed, time: removed * 30000 }).includes(order.at(-1)));
    }
    const spot = lastSpot({ order });
    const home = CONFIG.sections[order.at(-1)];
    assert.ok(contains(home, spot.x, spot.y) && contains(home, spot.x + spot.w, spot.y + spot.h));
  }
});

test('the last spot survives its section, then shrinks to nothing', () => {
  for (const last of Object.keys(CONFIG.sections)) {
    const s = games.find((g) => g.order.at(-1) === last);
    const spot = lastSpot(s);
    jumpTo(s, 150000);
    s.removed = 4;
    const middle = { x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 };
    place(s, 'a', middle.x, middle.y);
    place(s, 'b', middle.x + 20, middle.y);
    step(s, {}, 50);
    assert.deepEqual(s.players.map((p) => p.alive), [true, true], last);
    const at = (time) => pageRects({ ...s, time })[0];
    assert.equal(at(180000).w, spot.w);
    assert.equal(at(190000).w, spot.w / 2);
    assert.deepEqual(pageRects({ ...s, time: 200000 }), []);
  }
});

test('the advice fits wherever the last spot is', () => {
  for (const s of games.slice(0, 60)) {
    for (let removed = 0; removed < 5; removed++) {
      const g = structuredClone(s);
      g.removed = removed;
      g.time = (removed + 1) * 30000 - 2000;
      const r = CONFIG.sections[g.order[removed]];
      place(g, 'a', r.x + 5, r.y + 5);
      const { tone, text } = hint(snapshot(g), 'a', () => 'Bob');
      assert.equal(tone, 'danger');
      assert.match(text, removed === 4 ? /Get inside the/ : /Go (up|down|left|right)!/, `${g.order} ${removed}: ${text}`);
    }
  }
});

test('bots cope: most reach the later stages of shuffled matches', () => {
  let lateSections = 0;
  for (let seed = 0; seed < 40; seed++) {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const s = shuffled(seed, ids);
    const bots = createBots(ids, seed);
    while (!s.over) step(s, botInputs(bots, s), CONFIG.stepMs);
    if (s.players.filter((p) => p.outCause === 'removed' && p.outAt <= 30000).length > 1) lateSections++;
  }
  assert.ok(lateSections <= 4, `${lateSections} of 40 matches lost several bots to the first removal`);
});
