import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createGame, snapshot, step } from '../src/rules.js';
import { createClock, createLead } from '../src/lead.js';
import { place, player } from './helpers.js';

const FRAME = 16;

/**
 * A player on a connection that takes `oneWay` ms in each direction. aim(now) is
 * where the mouse is. Returns what was drawn every frame.
 */
function playOver(oneWay, aim, lasts, { jitter = 0, twist = null, change = () => {} } = {}) {
  const s = createGame(1, ['a', 'b'], { twist });
  s.pickupTimer = Infinity;
  place(s, 'a', 300, 600);
  place(s, 'b', 800, 60);
  const lead = createLead();
  const clock = createClock();
  const up = [];
  const down = [];
  const drawn = [];
  let view = snapshot(s);
  let input = null;
  let heard = null;
  let n = 0;
  let sentAt = -Infinity;
  let nextTick = 7; // the two clocks do not line up
  for (let now = 0; now < lasts; now++) {
    while (up[0]?.at <= now) ({ input, n: heard } = up.shift());
    if (now >= nextTick) {
      nextTick += CONFIG.stepMs;
      change(s, now);
      step(s, { a: input }, CONFIG.stepMs);
      const late = jitter * ((now * 7919) % 100) / 100;
      down.push({ at: Math.max(down.at(-1)?.at ?? 0, now + oneWay + late), view: snapshot(s), ack: heard });
    }
    while (down[0]?.at <= now) {
      const got = down.shift();
      view = got.view;
      clock.heard(got.ack, view.time, now);
    }
    if (now % FRAME) continue;
    const to = aim(now);
    if (now - sentAt >= CONFIG.stepMs) {
      sentAt = now;
      clock.sent(++n, now);
      up.push({ at: now + oneWay, input: to, n });
    }
    drawn.push({ now, ...lead.frame(view, 'a', to, now, clock.start(view.time)) });
  }
  return { drawn, clock, s };
}

const turnAt = 1200;
const thereAndBack = (now) => ({ x: now < turnAt ? 1090 : 100, y: 600 });

test('the arrow turns on the next frame, however slow the connection is', () => {
  for (const oneWay of [0, 40, 150]) {
    const { drawn } = playOver(oneWay, (now) => ({ x: now < 400 ? 1090 : 100, y: 600 }), 1500);
    const i = drawn.findIndex((d) => d.now >= 400);
    const moved = drawn[i + 1].x - drawn[i].x;
    assert.ok(moved < -5, `${oneWay} ms: moved ${moved}`);
  }
});

test('a slow or uneven connection does not make the arrow jump', () => {
  const most = (CONFIG.maxSpeed * FRAME) / 1000;
  for (const jitter of [0, 40]) {
    const { drawn } = playOver(150, thereAndBack, 3000, { jitter });
    for (let i = 1; i < drawn.length; i++) {
      const jump = Math.hypot(drawn[i].x - drawn[i - 1].x, drawn[i].y - drawn[i - 1].y);
      assert.ok(jump < most * 1.8, `jitter ${jitter}, at ${drawn[i].now}: ${jump}`);
    }
  }
});

test('the arrow ends up exactly where the server has it', () => {
  const { drawn, s } = playOver(150, (now) => ({ x: now < 500 ? 900 : 400, y: 700 }), 3000);
  assert.deepEqual([player(s, 'a').x, player(s, 'a').y], [400, 700]);
  assert.ok(Math.hypot(drawn.at(-1).x - 400, drawn.at(-1).y - 700) < 0.5);
});

test('when the server says the player is trapped, the arrow comes back to the trap', () => {
  const { drawn, s } = playOver(100, () => ({ x: 1090, y: 600 }), 1400, {
    change(g, now) {
      if (now < 300 || g.popups.length) return;
      const { x, y } = player(g, 'a');
      g.popups.push({ id: 1, owner: 'b', x: x - 100, y: y - 80, w: 220, h: 160, landed: true, ms: 5000, trapped: ['a'] });
    },
  });
  assert.ok(Math.abs(drawn.at(-1).x - player(s, 'a').x) < 0.5);
});

test('a ghost answers the mouse at once too', () => {
  const { drawn } = playOver(150, (now) => ({ x: now < 900 ? 900 : 100, y: 300 }), 1500, {
    change(g) { Object.assign(player(g, 'a'), { alive: false, outAt: 0, outCause: 'removed' }); g.over = false; },
  });
  const i = drawn.findIndex((d) => d.now >= 900);
  assert.ok(drawn[i + 2].x < drawn[i].x - 5);
});

test('the clock measures the round trip', () => {
  const { clock } = playOver(150, thereAndBack, 2000);
  assert.ok(Math.abs(clock.delay() - 300) < 40, String(clock.delay()));
  assert.equal(createClock().delay(), null);
});
