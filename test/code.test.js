import test from 'node:test';
import assert from 'node:assert/strict';
import { readCode } from '../src/rules.js';
import { connect, host, is, start } from './online-helpers.js';

test('a room code can be typed in any case, with spaces, or pasted as the whole link', () => {
  for (const typed of ['K7M4QX', 'k7m4qx', ' k7m 4qx ', 'K7M-4QX', 'https://cursor-royale.example/?room=K7M4QX', 'http://localhost:8080/?a=1&room=k7m4qx#x']) {
    assert.equal(readCode(typed), 'K7M4QX', typed);
  }
});

test('anything that cannot be a code is null', () => {
  for (const typed of ['', 'K7M4Q', 'K7M4QXX', 'K7M4Q0', 'K7M4QI', '<b>abc', 'https://example.com/', null, 5, {}]) {
    assert.equal(readCode(typed), null, String(typed));
  }
});

test('joining works with a code typed in small letters', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const b = await connect(port);
  b.send({ t: 'join', room: a.me.room.toLowerCase(), name: 'Gus' });
  assert.equal((await b.wait(is('joined'))).room, a.me.room);
});

test('a client that keeps guessing codes is cut off, one that mistypes is not', async (t) => {
  const { port } = await start(t);
  const a = await host(port);
  const clumsy = await connect(port);
  for (let i = 0; i < 3; i++) clumsy.send({ t: 'join', room: 'AAAAA' + (i + 2), name: 'Oops' });
  clumsy.send({ t: 'join', room: a.me.room, name: 'Oops' });
  await clumsy.wait(is('joined'));
  const guesser = await connect(port);
  for (let i = 0; i < 12; i++) guesser.send({ t: 'join', room: 'BBBBB' + ((i % 8) + 2), name: 'Hm' });
  await guesser.gone();
  assert.ok(guesser.log.length <= 10);
});
