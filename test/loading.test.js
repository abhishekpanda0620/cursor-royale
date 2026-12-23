import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createGameServer } from '../server.js';

const ROOT = new URL('../', import.meta.url);

test('the page asks for every script at once, not one after another', async () => {
  const page = await readFile(new URL('index.html', ROOT), 'utf8');
  for (const file of await readdir(new URL('src/', ROOT))) {
    assert.ok(page.includes(`<link rel="modulepreload" href="/src/${file}">`), file);
  }
});

test('a file the browser already has is not sent again, and an old copy is', async (t) => {
  const game = createGameServer();
  const url = `http://127.0.0.1:${await game.listen(0)}/src/client.js`;
  t.after(() => game.close());
  const first = await fetch(url);
  await first.text();
  const etag = first.headers.get('etag');
  assert.ok(etag);
  const ask = async (tag) => {
    const res = await fetch(url, { headers: { 'If-None-Match': tag } });
    return [res.status, (await res.text()).length > 0];
  };
  assert.deepEqual(await ask(etag), [304, false]);
  assert.deepEqual(await ask(`W/${etag}`), [304, false]); // a proxy that compresses adds the W/
  assert.deepEqual(await ask('"old"'), [200, true]);
});
