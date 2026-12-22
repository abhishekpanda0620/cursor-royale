import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createGame, closeButton, isTrapped, step } from '../src/rules.js';
import { botInputs, createBots } from '../src/bots.js';
import { place, player } from './helpers.js';

const IDS = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];

/** Only b1 is a bot. The others stand still. */
function solo(seed, ids = ['b1', 'dummy']) {
  const s = createGame(seed, ids);
  s.pickupTimer = Infinity;
  return { s, bots: createBots(['b1'], seed) };
}
const tick = ({ s, bots }) => step(s, botInputs(bots, s), CONFIG.stepMs);

function match(seed) {
  const s = createGame(seed, IDS);
  const bots = createBots(IDS, seed);
  while (!s.over && s.time < 300000) step(s, botInputs(bots, s), CONFIG.stepMs);
  return s;
}

test('bots speak the same input format as humans', () => {
  const s = createGame(1, IDS);
  const bots = createBots(IDS, 1);
  for (let i = 0; i < 400; i++) {
    const inputs = botInputs(bots, s);
    for (const [id, input] of Object.entries(inputs)) {
      assert.ok(IDS.includes(id));
      assert.deepEqual(Object.keys(input), ['x', 'y', 'click']);
      assert.ok(Number.isFinite(input.x) && Number.isFinite(input.y));
      assert.ok(input.click === null || Number.isFinite(input.click.x + input.click.y));
    }
    step(s, inputs, CONFIG.stepMs);
  }
});

test('bots leave a flashing section, but only after a 250 to 500 ms reaction', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const g = solo(seed);
    place(g.s, 'b1', 300, 940);
    place(g.s, 'dummy', 800, 60);
    g.s.time = 24000;
    // A far pickup keeps the bot heading along the footer until it reacts.
    g.s.pickups = [{ id: 1, type: 'popup', x: 1550, y: 940 }];
    let reactedAt = null;
    while (g.s.time < 30000) {
      const inputs = botInputs(g.bots, g.s);
      if (reactedAt === null && g.s.time >= 25000 && inputs.b1.y < 940) reactedAt = g.s.time - 25000;
      if (reactedAt === null) inputs.b1 = { x: 300, y: 940, click: null };
      step(g.s, inputs, CONFIG.stepMs);
    }
    assert.ok(player(g.s, 'b1').alive, `seed ${seed} died`);
    assert.ok(reactedAt >= 250, `seed ${seed} reacted after ${reactedAt}`);
    assert.ok(reactedAt <= 500 + CONFIG.bot.thinkMs[1], `seed ${seed} reacted after ${reactedAt}`);
  }
});

test('bots collect weapons', () => {
  const g = solo(4);
  place(g.s, 'b1', 200, 600);
  place(g.s, 'dummy', 1500, 60);
  g.s.pickups = [{ id: 1, type: 'popup', x: 700, y: 500 }];
  for (let i = 0; i < 60 && !player(g.s, 'b1').weapon; i++) tick(g);
  assert.equal(player(g.s, 'b1').weapon, 'popup');
});

test('bots attack nearby players, then click the X on whoever they trapped', () => {
  let kills = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const h = solo(seed);
    place(h.s, 'b1', 400, 600);
    place(h.s, 'dummy', 650, 600);
    player(h.s, 'b1').weapon = 'popup';
    let fired = false;
    for (let i = 0; i < 120 && !h.s.over; i++) {
      tick(h);
      fired ||= h.s.popups.length > 0;
    }
    assert.ok(fired, `seed ${seed} never fired`);
    if (h.s.winner === 'b1') kills++;
  }
  assert.ok(kills >= 5, `only ${kills} kills on a still target`);
  assert.ok(kills < 20, 'aim should be imperfect');
});

test('bots go for the X on a pop-up someone else placed', () => {
  let kills = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = solo(seed);
    place(g.s, 'dummy', 700, 600);
    g.s.popups.push({ id: 9, owner: 'z', x: 600, y: 520, w: 220, h: 160, landed: true, ms: 2000, trapped: ['dummy'] });
    const x = closeButton(g.s.popups[0]);
    place(g.s, 'b1', x.x + 250, x.y);
    assert.ok(isTrapped(g.s, player(g.s, 'dummy')));
    while (!g.s.over && g.s.time < 2000) tick(g);
    if (g.s.winner === 'b1') kills++;
  }
  assert.ok(kills >= 10, `only ${kills} of 20`);
});

test('bots use a scrollbar to push a rival off the page', () => {
  const g = solo(2);
  place(g.s, 'b1', 400, 600);
  place(g.s, 'dummy', 800, 80);
  player(g.s, 'b1').weapon = 'scrollbar';
  for (let i = 0; i < 100 && !g.s.over; i++) tick(g);
  assert.equal(g.s.winner, 'b1');
  assert.equal(player(g.s, 'dummy').outCause, 'pushed');
});

test('a bot match replays identically from its seed', () => {
  assert.equal(JSON.stringify(match(11)), JSON.stringify(match(11)));
});

test('100 bot-only matches each end within 200 s of game time', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = match(seed);
    assert.ok(s.over, `seed ${seed} never ended`);
    assert.ok(s.time <= 200000, `seed ${seed} took ${s.time}`);
  }
});

test('bots run slower than a player who keeps the mouse ahead of the arrow', () => {
  const top = (CONFIG.maxSpeed * CONFIG.stepMs) / 1000;
  const s = createGame(5, ['human', ...IDS.slice(1)]);
  const bots = createBots(IDS.slice(1), 5);
  place(s, 'human', 100, 600);
  let fastestBot = 0;
  for (let i = 0; i < 20; i++) {
    const before = s.players.map((p) => ({ x: p.x, y: p.y }));
    step(s, { ...botInputs(bots, s), human: { x: 1500, y: 600 } }, CONFIG.stepMs);
    s.players.forEach((p, n) => {
      const d = Math.hypot(p.x - before[n].x, p.y - before[n].y);
      if (p.id === 'human') assert.ok(Math.abs(d - top) < 1e-6);
      else fastestBot = Math.max(fastestBot, d);
    });
  }
  assert.ok(fastestBot > 0 && fastestBot <= top * CONFIG.bot.speed + 1e-6);
  assert.ok(CONFIG.bot.speed < 1);
});
