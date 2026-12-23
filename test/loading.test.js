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

test('a shared link has a title, a text and a picture that loads', async (t) => {
  const game = createGameServer();
  const base = `http://127.0.0.1:${await game.listen(0)}`;
  t.after(() => game.close());
  const page = await (await fetch(base)).text();
  const tag = (name) => page.match(new RegExp(`<meta property="og:${name}" content="([^"]+)">`))?.[1];
  assert.ok(tag('title') && tag('description') && tag('url'));
  const picture = new URL(tag('image')); // must be a full address, sites do not accept a short one
  const res = await fetch(base + picture.pathname);
  assert.deepEqual([res.status, res.headers.get('content-type')], [200, 'image/jpeg']);
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  assert.ok(bytes.length < 1_000_000);
});
