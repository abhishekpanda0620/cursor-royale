import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createGameServer } from '../server.js';
import { createGame, snapshot } from '../src/rules.js';

/** Raw request, because fetch would tidy up "../" before sending it. */
const get = (port, path, method = 'GET') => new Promise((resolve, reject) => {
  const req = http.request({ port, path, method, host: '127.0.0.1' }, (res) => {
    let body = '';
    res.on('data', (d) => { body += d; });
    res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
  });
  req.on('error', reject);
  req.end();
});

test('serves the game files and nothing else', async (t) => {
  const game = createGameServer();
  const port = await game.listen(0);
  t.after(() => game.close());
  const page = await get(port, '/?room=abc');
  assert.equal(page.status, 200);
  assert.match(page.type, /text\/html/);
  assert.match(page.body, /<canvas/);
  const js = await get(port, '/src/rules.js');
  assert.equal(js.status, 200);
  assert.match(js.type, /javascript/);
  for (const path of ['/server.js', '/package.json', '/.git/config', '/src/../package.json', '/..%2fpackage.json', '/%', '//', '/__proto__', '/constructor']) {
    assert.equal((await get(port, path)).status, 404, path);
  }
  assert.equal((await get(port, '/', 'POST')).status, 405);
});

test('a snapshot has what the screen needs, survives JSON and keeps the generator secret', () => {
  const s = createGame(1, ['a', 'b']);
  const v = snapshot(s);
  assert.deepEqual(JSON.parse(JSON.stringify(v)), v);
  assert.ok(!('rng' in v));
  assert.equal(v.players[0].trapped, false);
  const x = v.players[0].x;
  s.players[0].x += 100;
  assert.equal(v.players[0].x, x);
});
