import WebSocket from 'ws';
import { createGameServer } from '../server.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function start(t, options) {
  const game = createGameServer(options);
  const port = await game.listen(0);
  t.after(() => game.close());
  return { game, port };
}

/** A real WebSocket client that remembers everything it was sent. */
export async function connect(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const c = { ws, log: [], closed: null };
  let wake = () => {};
  ws.on('message', (data) => { c.log.push(JSON.parse(data)); wake(); });
  ws.on('close', (code) => { c.closed = code; wake(); });
  ws.on('error', () => {});
  c.send = (msg) => ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  /** First message matching the test, old or new, from index `from`. */
  c.wait = async (test, { from = 0, ms = 15000 } = {}) => {
    const end = Date.now() + ms;
    for (let i = from; ;) {
      for (; i < c.log.length; i++) if (test(c.log[i])) return c.log[i];
      if (Date.now() > end) throw new Error(`timed out waiting for ${test}; got ${JSON.stringify(c.log.slice(-3))}`);
      await new Promise((r) => { wake = r; setTimeout(r, 50); });
    }
  };
  c.next = (test, opts) => c.wait(test, { ...opts, from: c.log.length });
  c.gone = async () => { while (c.closed === null) await sleep(5); return c.closed; };
  await new Promise((r, no) => { ws.on('open', r); ws.on('error', no); });
  return c;
}

export const is = (type) => (m) => m.t === type;

export async function host(port, name = 'Hana') {
  const c = await connect(port);
  c.send({ t: 'create', name });
  Object.assign(c, { me: await c.wait(is('joined')) });
  return c;
}

export async function join(port, room, name = 'Gus') {
  const c = await connect(port);
  c.send({ t: 'join', room, name });
  c.me = await c.wait(is('joined'));
  return c;
}
