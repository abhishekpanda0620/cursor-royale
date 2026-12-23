import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/rules.js';
import { SITES } from '../src/sites.js';
import { connect, host, is, join, sleep, start } from './online-helpers.js';

test('a room link code is long and random, and lets a second player in', async (t) => {
  const { port } = await start(t);
  const a = await host(port, 'Hana');
  const other = await host(port);
  assert.match(a.me.room, /^[2-9A-HJ-NP-Z]{6}$/); // short enough to read out loud
  assert.notEqual(a.me.room, other.me.room);
  const b = await join(port, a.me.room, 'Gus');
  for (const c of [a, b]) {
    const room = await c.wait((m) => m.t === 'room' && m.members.length === 2);
    assert.deepEqual(room.members.map((m) => m.name), ['Hana', 'Gus']);
    assert.equal(room.host, a.me.you);
    assert.ok(!JSON.stringify(room).includes(a.me.token));
  }
  const lost = await connect(port);
  lost.send({ t: 'join', room: 'nope', name: 'x' });
  assert.equal((await lost.wait(is('error'))).code, 'no-room');
});

test('only the host can start, and bots fill the match up to 6', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  b.send({ t: 'start' });
  assert.equal((await b.wait(is('error'))).code, 'not-host');
  a.send({ t: 'start' });
  const match = await b.wait(is('match'));
  assert.equal(match.people.length, 6);
  assert.equal(match.people.filter((p) => p.bot).length, 4);
  assert.equal(new Set(match.people.map((p) => p.colour)).size, 6);
  const late = await connect(port);
  late.send({ t: 'join', room: a.me.room, name: 'Late' });
  assert.equal((await late.wait(is('error'))).code, 'playing');
});

test('a room takes 8 people and no more, and then has no bots', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  for (let i = 0; i < 7; i++) await join(port, a.me.room, `P${i}`);
  const ninth = await connect(port);
  ninth.send({ t: 'join', room: a.me.room, name: 'Nine' });
  assert.equal((await ninth.wait(is('error'))).code, 'full');
  a.send({ t: 'start' });
  const match = await a.wait(is('match'));
  assert.equal(match.people.length, 8);
  assert.ok(match.people.every((p) => !p.bot));
});

test('the server moves players, at the speed cap, 20 times a second', async (t) => {
  const { game, port } = await start(t);
  const a = await host(port);
  game.rooms.get(a.me.room).look = -1; // the next site is the first, where nothing changes speeds
  a.send({ t: 'start' });
  await a.wait(is('state'));
  const first = a.log.length;
  a.send({ t: 'in', x: 800, y: 500, speed: 9999, alive: true });
  await sleep(1000);
  const states = a.log.slice(first).filter(is('state')).map((m) => m.s);
  assert.ok(states.length >= 17 && states.length <= 22, `${states.length} updates in 1 s`);
  const path = states.map((s) => s.players.find((p) => p.id === a.me.you));
  assert.ok(Math.hypot(path.at(-1).x - path[0].x, path.at(-1).y - path[0].y) > 60, 'did not move');
  for (let i = 1; i < path.length; i++) {
    assert.ok(Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) <= CONFIG.maxSpeed / 20 + 0.2);
  }
});

test('two clients finish a full match through one link and can play another', async (t) => {
  const { port } = await start(t, { tickMs: 1 });
  const a = await host(port);
  const b = await join(port, a.me.room);
  a.send({ t: 'start' });
  const wander = setInterval(() => {
    for (const c of [a, b]) {
      c.send({ t: 'in', x: Math.random() * 1600, y: Math.random() * 120 });
      c.send({ t: 'click', x: Math.random() * 1600, y: Math.random() * 120 });
    }
  }, 60);
  t.after(() => clearInterval(wander));
  const over = (m) => m.t === 'state' && m.s.over;
  const [endA, endB] = await Promise.all([a.wait(over, { ms: 30000 }), b.wait(over, { ms: 30000 })]);
  assert.deepEqual(endA.s, endB.s);
  assert.ok(endA.s.draw || endA.s.players.some((p) => p.alive && p.id === endA.s.winner));
  assert.ok(endA.s.time <= 200000);
  await a.wait((m) => m.t === 'room' && !m.playing, { from: a.log.indexOf(endA) });
  const again = b.next(is('match'));
  a.send({ t: 'start' });
  assert.equal((await again).s.over, false);
  await sleep(50);
  const looks = [a, b].map((c) => c.log.filter(is('match')).map((m) => m.look % SITES.length));
  assert.deepEqual(looks[0], looks[1], 'everyone in the room sees the same website');
  assert.equal(new Set(looks[0]).size, 2, 'the next match is on another website');
});

test('a dropped player can rejoin with the token and keeps the same arrow', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  a.send({ t: 'start' });
  await b.wait(is('state'));
  b.ws.terminate();
  const dropped = await a.wait((m) => m.t === 'room' && m.members.some((p) => !p.connected));
  const thief = await connect(port);
  thief.send({ t: 'rejoin', room: a.me.room, token: 'x'.repeat(32) });
  assert.equal((await thief.wait(is('error'))).code, 'no-seat');
  const back = await connect(port);
  back.send({ t: 'rejoin', room: a.me.room, token: b.me.token });
  assert.equal((await back.wait(is('joined'))).you, b.me.you);
  const match = await back.wait(is('match'));
  assert.equal(match.people.find((p) => p.id === b.me.you).bot, false);
  await back.wait(is('state'));
  await a.wait((m) => m.t === 'room' && m.members.every((p) => p.connected), { from: a.log.indexOf(dropped) });
});

test('after the rejoin time a bot takes over and the token stops working', async (t) => {
  const { port, game } = await start(t, { net: { rejoinMs: 150 } });
  const a = await host(port);
  const b = await join(port, a.me.room);
  a.send({ t: 'start' });
  await b.wait(is('state'));
  assert.ok(!(b.me.you in game.rooms.get(a.me.room).bots.brains));
  const only = a.next((m) => m.t === 'room' && m.members.length === 1);
  b.ws.terminate();
  await only;
  assert.ok(b.me.you in game.rooms.get(a.me.room).bots.brains);
  const back = await connect(port);
  back.send({ t: 'rejoin', room: a.me.room, token: b.me.token });
  assert.equal((await back.wait(is('error'))).code, 'no-seat');
  assert.equal(CONFIG.net.rejoinMs, 10000);
});

test('another player becomes host when the host leaves, in the lobby and mid-match', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  const c = await join(port, a.me.room);
  a.send({ t: 'leave' });
  await b.wait((m) => m.t === 'room' && m.host === b.me.you && m.members.length === 2);
  b.send({ t: 'start' });
  await c.wait(is('state'));
  b.ws.terminate();
  await c.wait((m) => m.t === 'room' && m.host === c.me.you);
});

test('a room plays best of 5: the score is shared, a champion is named, then it starts over', async (t) => {
  const { game, port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  const room = game.rooms.get(a.me.room);
  const finish = async (winner) => {
    const from = a.log.length;
    a.send({ t: 'start' });
    await a.wait(is('match'), { from });
    for (const p of room.game.players) p.alive = p.id === winner;
    return (await b.wait((m) => m.t === 'room' && !m.playing && m.series.round === room.series.round && room.game.over, { from })).series;
  };
  const [h, g] = [a.me.you, b.me.you];
  assert.deepEqual(await finish(h), { round: 1, of: 5, wins: { [h]: 1 }, champions: null });
  assert.deepEqual((await finish(null)).wins, { [h]: 1 }, 'a draw counts for nobody');
  await finish(g);
  await finish(h);
  const end = await finish(g);
  assert.equal(end.round, 5);
  assert.deepEqual(end.champions.sort(), [h, g].sort(), 'level after 5 rounds: shared');
  await finish(h);
  await finish(h);
  const short = await finish(h);
  assert.deepEqual(short, { round: 3, of: 5, wins: { [h]: 3 }, champions: [h] }, 'three wins end it early');
});

test('someone knocked out online can still haunt and vote', async (t) => {
  const { game, port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  a.send({ t: 'start' });
  await b.wait(is('state'));
  const { game: s } = game.rooms.get(a.me.room);
  s.order = [...CONFIG.removalOrder]; // any other order could make the sidebar last, which has no vote
  s.players.find((p) => p.id === b.me.you).alive = false;
  b.send({ t: 'in', x: 1300, y: 500 });
  b.send({ t: 'click', x: 1300, y: 500 });
  const seen = await a.next((m) => m.t === 'state' && m.s.votes.sidebar === 1);
  assert.equal(seen.s.players.find((p) => p.id === b.me.you).ghost, true);
});

test('every update says which mouse report it used, so the screen knows what is still on its way', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  a.send({ t: 'start' });
  await a.wait(is('state'));
  a.send({ t: 'in', x: 500, y: 500, n: 7 });
  const m = await a.next((x) => x.t === 'state' && x.heard[a.me.you] === 7);
  assert.equal(m.heard[b.me.you], null);
  a.send({ t: 'in', x: 500, y: 500, n: 'x'.repeat(50) }); // nonsense is not passed on to others
  await a.next(is('state'));
  const later = await a.next(is('state'));
  assert.equal(later.heard[a.me.you], null);
});

test('the server passes on that a click is only for closing', async (t) => {
  const { game, port } = await start(t);
  const a = await host(port);
  a.send({ t: 'start' });
  await a.wait(is('state'));
  const { game: s } = game.rooms.get(a.me.room);
  const me = s.players.find((p) => p.id === a.me.you);
  me.weapon = 'scrollbar';
  a.send({ t: 'click', x: 800, y: 0, close: true });
  await sleep(200);
  assert.equal(me.weapon, 'scrollbar');
  a.send({ t: 'click', x: 800, y: 0 });
  await sleep(200);
  assert.notEqual(me.weapon, 'scrollbar');
});
