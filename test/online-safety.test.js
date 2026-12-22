import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/rules.js';
import { connect, host, is, join, sleep, start } from './online-helpers.js';

test('names are cut to 16 characters and cleaned, but kept as typed text', async (t) => {
  const { port } = await start(t);
  const a = await host(port, '<img src=x onerror=alert(1)>');
  const b = await join(port, a.me.room, '  \u0000\u202e ');
  const room = await b.wait((m) => m.t === 'room' && m.members.length === 2);
  assert.deepEqual(room.members.map((m) => m.name), ['<img src=x onerr', 'Player']);
});

test('a second connection with the same token replaces the first', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const twin = await connect(port);
  twin.send({ t: 'rejoin', room: a.me.room, token: a.me.token });
  await twin.wait(is('joined'));
  a.send({ t: 'leave' }); // too late: this connection no longer speaks for the player
  assert.equal(await a.gone(), 4000);
  await sleep(30);
  const room = twin.log.filter(is('room')).at(-1);
  assert.deepEqual(room.members.map((m) => m.connected), [true]);
});

test('invalid messages are refused and never crash the server', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  a.send({ t: 'start' });
  await b.wait(is('state'));
  const bad = [
    '', 'hello', '{', 'null', '[]', '42', '"in"', '{}', '{"t":null}', '{"t":["in"]}',
    '{"t":"nope"}', '{"t":"__proto__"}', '{"t":"constructor"}',
    '{"t":"in"}', '{"t":"in","x":"5","y":5}', '{"t":"in","x":1e999,"y":0}', '{"t":"in","x":null,"y":0}',
    '{"t":"click","x":{},"y":[]}', '{"t":"create","name":"x"}', '{"t":"join","room":{},"name":5}',
    '{"t":"rejoin","room":[],"token":{}}',
  ];
  for (const text of bad) {
    const refused = b.next(is('error'));
    b.send(text);
    await refused;
  }
  const refused = b.next(is('error'));
  b.ws.send(Buffer.from([0, 255, 1]));
  await refused;
  const fresh = await connect(port);
  for (const text of ['{"t":"create","name":{}}', '{"t":"join","room":{},"name":"x"}', '{"t":"start"}', '{"t":"in","x":1,"y":1}', '{"t":"leave"}']) {
    const no = fresh.next(is('error'));
    fresh.send(text);
    await no;
  }
  await a.next(is('state'));
  await b.next(is('state'));
});

test('a message over 256 bytes is rejected, one of 256 bytes is not', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  const base = '{"t":"nope","pad":""}';
  const sized = (n) => base.replace('""', `"${'x'.repeat(n - base.length)}"`);
  b.send(sized(256));
  assert.equal((await b.wait(is('error'))).code, 'bad-message');
  b.send(sized(257));
  assert.equal(await b.gone(), 1009);
  await a.wait((m) => m.t === 'room' && m.members.some((p) => !p.connected));
  a.send({ t: 'start' });
  await a.wait(is('state'));
});

test('a client is limited to 40 messages a second', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room); // joining used 1 of the 40
  for (let i = 0; i < 100; i++) b.send({ t: 'nope' });
  await sleep(300);
  assert.equal(b.log.filter(is('error')).length, 39);
  await sleep(900);
  const heard = b.next(is('error'));
  b.send({ t: 'nope' });
  await heard;
});

test('two rooms never see or disturb each other', async (t) => {
  const { port, game } = await start(t);
  const a = await host(port, 'RoomA');
  const b = await host(port, 'RoomB');
  a.send({ t: 'start' });
  await a.wait(is('state'));
  await sleep(100);
  assert.equal(b.log.filter((m) => m.t === 'state' || m.t === 'match').length, 0);
  assert.ok(!JSON.stringify(b.log).includes('RoomA'));
  const stolen = await connect(port);
  stolen.send({ t: 'rejoin', room: b.me.room, token: a.me.token });
  assert.equal((await stolen.wait(is('error'))).code, 'no-seat');
  b.send({ t: 'start' });
  await b.wait(is('state'));
  // Break room A from the inside. Only A may go down.
  t.mock.method(console, 'error', () => {});
  game.rooms.get(a.me.room).game = null;
  assert.equal((await a.wait(is('error'))).code, 'room-failed');
  assert.ok(!game.rooms.has(a.me.room));
  await b.next(is('state'));
});

test('a room is deleted some time after its last player leaves, not before', async (t) => {
  const { port, game } = await start(t, { net: { emptyRoomMs: 300, rejoinMs: 50 } });
  const a = await host(port);
  a.ws.close();
  await sleep(150);
  assert.ok(game.rooms.has(a.me.room));
  const b = await join(port, a.me.room); // the link still works, and saves the room
  assert.equal((await b.wait(is('room'))).host, b.me.you);
  await sleep(350);
  assert.ok(game.rooms.has(a.me.room));
  b.send({ t: 'start' });
  await b.wait(is('state'));
  b.send({ t: 'leave' });
  await sleep(150);
  assert.ok(game.rooms.has(a.me.room));
  await sleep(300);
  assert.ok(!game.rooms.has(a.me.room));
  assert.equal(CONFIG.net.emptyRoomMs, 60000);
});

test('a deleted room cannot be started again by a late message', async (t) => {
  const { port, game } = await start(t);
  const a = await host(port);
  const room = game.rooms.get(a.me.room);
  a.send({ t: 'nope' });
  await a.wait(is('error'));
  a.ws.pause(); // keep the connection half open while the room goes
  room.delete();
  a.send({ t: 'start' });
  await sleep(50);
  assert.equal(room.playing, false);
  a.ws.resume();
  await a.gone();
  await sleep(20);
  assert.equal(room.emptyTimer, null);
});
