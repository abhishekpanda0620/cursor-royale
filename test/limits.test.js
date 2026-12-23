import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import WebSocket from 'ws';
import { CONFIG } from '../src/rules.js';
import { connect, host, is, join, sleep, start } from './online-helpers.js';

const small = (net) => ({ net: { ...CONFIG.net, ...net } });

test('one address cannot fill the server with rooms, and joining still works', async (t) => {
  const { game, port } = await start(t, small({ roomsPerAddress: 3 }));
  const greedy = await connect(port);
  for (let i = 0; i < 8; i++) {
    greedy.send({ t: 'create', name: 'G' });
    greedy.send({ t: 'leave' });
  }
  assert.equal((await greedy.wait(is('error'))).code, 'busy');
  await sleep(100);
  assert.equal(game.rooms.size, 3);
  const [room] = game.rooms.keys();
  assert.equal((await join(port, room)).me.room, room);
});

test('the server stops making rooms when it is full', async (t) => {
  const { game, port } = await start(t, small({ maxRooms: 2 }));
  await host(port);
  await host(port);
  const third = await connect(port);
  third.send({ t: 'create', name: 'C' });
  assert.equal((await third.wait(is('error'))).code, 'busy');
  assert.equal(game.rooms.size, 2);
});

test('connections are limited in all and per address', async (t) => {
  for (const net of [{ maxClients: 2 }, { clientsPerAddress: 2 }]) {
    const { port } = await start(t, small(net));
    const first = await connect(port);
    await connect(port);
    assert.equal(await (await connect(port)).gone(), 1013);
    first.ws.close();
    await first.gone();
    await sleep(50);
    const next = await connect(port);
    next.send({ t: 'create', name: 'N' });
    await next.wait(is('joined'));
  }
});

test('behind the proxy, players count by their own address', async (t) => {
  const { port } = await start(t, small({ clientsPerAddress: 1 }));
  const from = (address) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'cf-connecting-ip': address } });
    ws.on('close', () => resolve('refused'));
    ws.on('open', () => setTimeout(resolve, 100, 'in'));
    t.after(() => ws.terminate());
  });
  assert.deepEqual([await from('10.0.0.1'), await from('10.0.0.2'), await from('10.0.0.1')], ['in', 'in', 'refused']);
});

test('the page only runs its own scripts and cannot be framed', async (t) => {
  const { port } = await start(t);
  const res = await fetch(`http://127.0.0.1:${port}/`);
  const policy = res.headers.get('content-security-policy');
  const inline = [...(await res.text()).matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(inline.length, 1);
  const scripts = policy.split('; ').find((p) => p.startsWith('script-src'));
  assert.equal(scripts, `script-src 'self' 'sha256-${createHash('sha256').update(inline[0][1]).digest('base64')}'`);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /default-src 'none'/);
  assert.match(res.headers.get('strict-transport-security'), /max-age=\d+/);
});
