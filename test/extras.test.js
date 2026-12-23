import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG, createGame, isTrapped, pageRects, predict, reorder, snapshot, sofas, step, voteChoices,
} from '../src/rules.js';
import { botInputs, createBots } from '../src/bots.js';
import { SITES } from '../src/sites.js';
import { click, jumpTo, place, player, run } from './helpers.js';

const STEP = (CONFIG.maxSpeed * CONFIG.stepMs) / 1000; // px an arrow covers in one step

function game(options, ids = ['a', 'b', 'c']) {
  const s = createGame(1, ids, options);
  s.pickupTimer = Infinity;
  place(s, 'a', 300, 600);
  place(s, 'b', 900, 600);
  place(s, 'c', 300, 200);
  return s;
}
const outline = (ms = 50) => ({ id: 9, owner: 'c', x: 200, y: 500, w: 220, h: 160, landed: false, ms, trapped: [] });
const types = (events) => events.map((e) => e.type);

// ------------------------------------------------------------- close calls

test('leaving an outline just before it lands is a close call and gives a short speed boost', () => {
  const s = game();
  s.popups = [outline(150)];
  place(s, 'a', 340, 600); // still under it after one step, out after two
  const events = run(s, 150, { a: { x: 1000, y: 600 } });
  assert.deepEqual(events.filter((e) => e.type === 'closeCall').map((e) => [e.id, e.how]), [['a', 'window']]);
  const x = player(s, 'a').x;
  step(s, { a: { x: 1500, y: 600 } }, 50);
  assert.ok(Math.abs(player(s, 'a').x - x - STEP * CONFIG.closeCall.boost) < 1e-6);
  run(s, CONFIG.closeCall.boostMs);
  const later = player(s, 'a').x;
  step(s, { a: { x: 1500, y: 600 } }, 50);
  assert.ok(Math.abs(player(s, 'a').x - later) <= STEP + 1e-6);
});

test('an outline left early, or never entered, is no close call, and neither is your own', () => {
  const early = game();
  early.popups = [outline(400)];
  place(early, 'a', 370, 600);
  assert.ok(!types(run(early, 400, { a: { x: 1000, y: 600 } })).includes('closeCall'));
  const own = game();
  own.popups = [{ ...outline(150), owner: 'a' }];
  place(own, 'a', 370, 600);
  assert.ok(!types(run(own, 150, { a: { x: 1000, y: 600 } })).includes('closeCall'));
});

test('leaving a section in its last moments is a close call', () => {
  const s = game();
  jumpTo(s, 29850);
  place(s, 'a', 300, 900);
  place(s, 'b', 900, 600);
  const events = run(s, 300, { a: { x: 300, y: 500 } });
  assert.deepEqual(events.filter((e) => e.type === 'closeCall').map((e) => [e.id, e.how]), [['a', 'section']]);
});

// ------------------------------------------------------------- new weapons

test('new weapons only appear when a match asks for them', () => {
  const seen = (options) => {
    const s = game(options);
    s.time = CONFIG.scrollbar.startMs;
    const kinds = new Set();
    for (let i = 0; i < 200; i++) {
      s.pickups = [];
      s.pickupTimer = 0;
      step(s, {}, 50);
      for (const k of s.pickups) kinds.add(k.type);
    }
    return [...kinds].sort();
  };
  assert.deepEqual(seen({ extras: true }), ['blocker', 'popup', 'scrollbar', 'spinner']);
  assert.deepEqual(seen(), ['popup', 'scrollbar']);
});

test('an ad blocker leaves the hand free, stops one window and is used up', () => {
  const s = game();
  s.pickups = [{ id: 1, type: 'blocker', x: 300, y: 600 }];
  player(s, 'a').weapon = 'popup';
  step(s, {}, 50);
  assert.equal(player(s, 'a').shield, true);
  assert.equal(player(s, 'a').weapon, 'popup');
  s.popups = [outline()];
  const events = run(s, 50);
  assert.ok(types(events).includes('block'));
  assert.ok(!isTrapped(s, player(s, 'a')));
  assert.equal(player(s, 'a').shield, false);
  s.popups = [outline()];
  run(s, 50);
  assert.ok(isTrapped(s, player(s, 'a')));
});

test('an ad blocker runs out by itself, and another can then be picked up', () => {
  const s = game();
  const drop = () => { s.pickups = [{ id: 1, type: 'blocker', x: 300, y: 600 }]; };
  drop();
  step(s, {}, 50);
  assert.equal(snapshot(s).players[0].shieldMs, CONFIG.blocker.lastsMs);
  run(s, CONFIG.blocker.lastsMs - 50);
  assert.equal(player(s, 'a').shield, true);
  run(s, 50);
  assert.equal(player(s, 'a').shield, false);
  assert.equal(snapshot(s).players[0].shieldMs, 0);
  s.popups = [outline()];
  run(s, 50);
  assert.ok(isTrapped(s, player(s, 'a')));
  s.popups = [];
  drop();
  step(s, {}, 50);
  assert.equal(player(s, 'a').shieldMs, CONFIG.blocker.lastsMs);
});

test('a second ad blocker is left on the page', () => {
  const s = game();
  player(s, 'a').shield = true;
  s.pickups = [{ id: 1, type: 'blocker', x: 300, y: 600 }];
  step(s, {}, 50);
  assert.equal(s.pickups.length, 1);
});

test('a loading spinner slows rivals in range for a while, and nobody else', () => {
  const s = game();
  place(s, 'b', 500, 600);
  place(s, 'c', 300, 150);
  player(s, 'a').weapon = 'spinner';
  click(s, 'a', 300, 600);
  assert.equal(player(s, 'a').weapon, null);
  assert.deepEqual(s.events.find((e) => e.type === 'slow').ids, ['b']);
  const move = () => {
    const was = s.players.map((p) => p.x);
    step(s, { a: { x: 1500, y: 600 }, b: { x: 1500, y: 600 }, c: { x: 1500, y: 150 } }, 50);
    return s.players.map((p, i) => Math.round((p.x - was[i]) * 10) / 10);
  };
  assert.deepEqual(move(), [STEP, STEP * CONFIG.spinner.slow, STEP]);
  for (const id of ['a', 'b', 'c']) player(s, id).x = 200;
  run(s, CONFIG.spinner.slowMs);
  assert.deepEqual(move(), [STEP, STEP, STEP]);
});

// ------------------------------------------------------------------ ghosts

const ghostGame = (options) => {
  const s = game(options, ['a', 'b', 'c', 'd']);
  place(s, 'd', 1300, 400);
  Object.assign(player(s, 'a'), { alive: false, outAt: 0, outCause: 'removed' });
  return s;
};

test('a ghost flies freely and cannot collect or fight', () => {
  const s = ghostGame();
  player(s, 'a').weapon = 'popup';
  run(s, 500, { a: { x: 320, y: 600, click: { x: 900, y: 600 } } });
  assert.equal(s.popups.length, 0);
  run(s, 3000, { a: { x: 1600, y: 1000 } });
  assert.deepEqual([player(s, 'a').x, player(s, 'a').y], [1600, 1000]);
  assert.equal(snapshot(s).players[0].ghost, true);
  assert.equal(snapshot(s).players[1].ghost, false);
});

test('a ghost erases a weapon by touching it, then all ghosts have to wait', () => {
  const s = ghostGame();
  Object.assign(player(s, 'd'), { alive: false, outAt: 0, outCause: 'removed' });
  const drop = () => { s.pickups = [{ id: 1, type: 'popup', x: 400, y: 600 }, { id: 2, type: 'spinner', x: 900, y: 500 }]; };
  place(s, 'a', 300, 600);
  place(s, 'd', 900, 300);
  drop();
  const events = step(s, { a: { x: 300, y: 600 } }, 50).events;
  assert.deepEqual([s.pickups.length, events.length], [2, 0], 'not from a distance');
  const erased = run(s, 200, { a: { x: 400, y: 600 } }).filter((e) => e.type === 'erase');
  assert.deepEqual(erased.map((e) => [e.id, e.x, e.y]), [['a', 400, 600]]);
  assert.deepEqual(s.pickups.map((k) => k.id), [2]);
  assert.ok(snapshot(s).eraseMs > 0);
  drop();
  run(s, 1000, { a: { x: 400, y: 600 }, d: { x: 900, y: 500 } });
  assert.equal(s.pickups.length, 2, 'both ghosts wait');
  s.pickupTimer = Infinity;
  run(s, CONFIG.ghost.eraseEveryMs, { a: { x: 400, y: 600 } });
  assert.deepEqual(s.pickups.map((k) => k.id), [2]);
});

test('ghosts vote for the next section by clicking it, and the result holds from the warning on', () => {
  const s = ghostGame();
  jumpTo(s, 20000);
  click(s, 'a', 1300, 500);
  assert.deepEqual(snapshot(s).votes, { sidebar: 1 });
  click(s, 'b', 300, 600); // the living have no vote
  assert.deepEqual(snapshot(s).votes, { sidebar: 1 });
  const events = run(s, 5100);
  assert.equal(events.find((e) => e.type === 'voted').section, 'sidebar');
  click(s, 'a', 300, 600); // too late
  place(s, 'd', 900, 500);
  const later = run(s, 5000);
  assert.equal(later.find((e) => e.type === 'remove').section, 'sidebar');
  assert.deepEqual(s.order, ['sidebar', 'footer', 'article', 'hero', 'header']);
  assert.deepEqual(pageRects(s).map((r) => r.id), ['footer', 'article', 'hero', 'header']);
});

test('a tie keeps the planned order, and no vote can cut the page in two or take the header', () => {
  const s = ghostGame();
  Object.assign(player(s, 'b'), { alive: false });
  jumpTo(s, 20000);
  click(s, 'a', 1300, 500);
  click(s, 'b', 300, 950);
  run(s, 6000);
  assert.equal(s.order[0], 'footer');

  const touches = (p, q) => {
    const x = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x);
    const y = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
    return (x === 0 && y > 0) || (y === 0 && x > 0);
  };
  const explore = (order, removed) => {
    if (removed >= 4) return;
    const choices = voteChoices({ order, removed, time: removed * 30000 });
    assert.ok(choices.includes(order[removed]) && !choices.includes('header'));
    for (const id of choices) {
      const next = reorder(order, removed, id);
      const rects = pageRects({ order: next, removed: removed + 1, time: 0 });
      const joined = [rects[0]];
      for (const r of joined) for (const q of rects) if (!joined.includes(q) && touches(r, q)) joined.push(q);
      assert.equal(joined.length, rects.length, `${next} splits the page`);
      explore(next, removed + 1);
    }
  };
  explore(CONFIG.removalOrder, 0);
});

// ------------------------------------------------------------------ twists

test('every website has its own twist, and a game without one has none', () => {
  assert.equal(new Set(SITES.map((x) => x.twist.id)).size, SITES.length);
  assert.equal(createGame(1, ['a']).twist, null);
});

test('syrup slows whoever stands in it', () => {
  const s = game({ twist: 'syrup' });
  const { x, y } = CONFIG.syrup.puddles[0];
  place(s, 'a', x - 60, y);
  step(s, { a: { x: x + 500, y } }, 50);
  assert.ok(Math.abs(player(s, 'a').x - (x - 60 + STEP * CONFIG.syrup.slow)) < 1e-6);
});

test('sofas carry players along, but never off the page', () => {
  const s = game({ twist: 'sofas' });
  while (!sofas(s.time)[0] || sofas(s.time)[0].x < 300) s.time += 50;
  s.time %= 20000;
  const sofa = sofas(s.time)[0];
  place(s, 'a', sofa.x + 100, sofa.y + 50);
  const x = player(s, 'a').x;
  step(s, {}, 50);
  assert.ok(Math.abs(player(s, 'a').x - x - sofa.speed * 0.05) < 1e-6);
  for (let i = 0; i < 400; i++) step(s, { a: { x: sofas(s.time)[0].x + 100, y: sofa.y + 50 } }, 50);
  assert.ok(player(s, 'a').x >= 0 && player(s, 'a').x <= 1600);
});

test('low gravity lets arrows drift on, never above the speed cap', () => {
  const s = game({ twist: 'gravity' });
  let x = player(s, 'a').x;
  for (let i = 0; i < 20; i++) {
    step(s, { a: { x: 1500, y: 600 } }, 50);
    assert.ok(player(s, 'a').x - x <= STEP + 1e-6);
    x = player(s, 'a').x;
  }
  step(s, { a: { x: 0, y: 600 } }, 50);
  assert.ok(player(s, 'a').x > x, 'still sliding right');
  run(s, 1500, { a: { x: 500, y: 600 } });
  run(s, 3000, { a: { x: 500, y: 600 } });
  assert.ok(Math.abs(player(s, 'a').x - 500) < 5, 'and settles');
});

test('the cat shows its paw first, then shoves whoever is under it', () => {
  const s = game({ twist: 'cat' });
  s.time = CONFIG.cat.startMs;
  while (!s.paw) step(s, {}, 50);
  Object.assign(s.paw, { x: 300, y: 560 });
  assert.deepEqual([snapshot(s).paw.x, snapshot(s).paw.y], [300, 560]);
  const events = run(s, CONFIG.cat.warnMs);
  assert.deepEqual(events.find((e) => e.type === 'swat').ids, ['a']);
  run(s, 500);
  assert.ok(Math.abs(player(s, 'a').y - 750) < 1e-6);
  assert.equal(player(s, 'b').y, 600);
});

test('being swatted off the page is nobody\'s kill', () => {
  const s = game({ twist: 'cat' });
  place(s, 'a', 300, 950);
  s.paw = { x: 300, y: 900, ms: 50 };
  run(s, 600);
  assert.deepEqual([player(s, 'a').alive, player(s, 'a').outCause, player(s, 'a').outBy], [false, 'swatted', null]);
});

test('breaking news drops three weapons at once', () => {
  const s = game({ twist: 'news' });
  const events = run(s, CONFIG.news.everyMs);
  assert.ok(types(events).includes('drop'));
  assert.equal(s.pickups.length, CONFIG.news.count);
});

test('drawing ahead matches the next step under every twist, slowed or boosted', () => {
  for (const { twist } of SITES) {
    const s = game({ twist: twist.id });
    Object.assign(player(s, 'a'), { slowMs: 600, boostMs: 1500 });
    for (let i = 0; i < 60; i++) {
      const input = { x: 800 + 700 * Math.sin(i / 9), y: 500 + 300 * Math.cos(i / 7) };
      const ahead = predict(snapshot(s), 'a', input, 50);
      step(s, { a: input }, 50);
      const p = player(s, 'a');
      assert.ok(Math.hypot(ahead.x - p.x, ahead.y - p.y) < 2.5, `${twist.id} step ${i}`);
    }
  }
});

test('bot matches with extras end in time and replay exactly, on every website', () => {
  const ids = ['1', '2', '3', '4', '5', '6'];
  const match = (seed, twist) => {
    const s = createGame(seed, ids, { twist, extras: true });
    const bots = createBots(ids, seed);
    while (!s.over && s.time <= 201000) step(s, botInputs(bots, s), 50);
    return s;
  };
  for (const { twist } of SITES) {
    for (let seed = 1; seed <= 15; seed++) assert.ok(match(seed, twist.id).time <= 200000, `${twist.id} ${seed}`);
    assert.equal(JSON.stringify(match(7, twist.id)), JSON.stringify(match(7, twist.id)));
  }
});
