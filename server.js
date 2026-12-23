import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { BOT_NAMES, addBot, botInputs, createBots } from './src/bots.js';
import { SITES } from './src/sites.js';
import {
  CODE_LENGTH, CODE_LETTERS, CONFIG, clamp, createGame, readCode, snapshot, step,
} from './src/rules.js';

const HTML = 'text/html; charset=utf-8';
const JS = 'text/javascript; charset=utf-8';

// Only these files are ever served, so no request path reaches the disk.
const FILES = new Map([
  ['/', ['index.html', HTML]],
  ['/index.html', ['index.html', HTML]],
  ['/preview.jpg', ['docs/preview.jpg', 'image/jpeg']], // shown when the link is shared
  ['/src/rules.js', ['src/rules.js', JS]],
  ['/src/bots.js', ['src/bots.js', JS]],
  ['/src/paint.js', ['src/paint.js', JS]],
  ['/src/gazette.js', ['src/gazette.js', JS]],
  ['/src/lead.js', ['src/lead.js', JS]],
  ['/src/recipes.js', ['src/recipes.js', JS]],
  ['/src/bargains.js', ['src/bargains.js', JS]],
  ['/src/orbit.js', ['src/orbit.js', JS]],
  ['/src/pawfile.js', ['src/pawfile.js', JS]],
  ['/src/sites.js', ['src/sites.js', JS]],
  ['/src/hints.js', ['src/hints.js', JS]],
  ['/src/touch.js', ['src/touch.js', JS]],
  ['/src/stats.js', ['src/stats.js', JS]],
  ['/src/sound.js', ['src/sound.js', JS]],
  ['/src/client.js', ['src/client.js', JS]],
]);

/** The page may run its own files and its one inline script, and nothing from anywhere else. */
function pagePolicy(html) {
  const inline = html.toString().match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash = createHash('sha256').update(inline).digest('base64');
  return [
    "default-src 'none'",
    `script-src 'self' 'sha256-${hash}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self' ws: wss:", // older Safari does not count a WebSocket as 'self'
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

async function serveFile(req, res) {
  const reply = (status, text) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(text);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'Method not allowed');
  const file = FILES.get(req.url.split('?')[0]);
  if (!file) return reply(404, 'Not found');
  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    // Lets a browser that already has this version skip the download.
    const etag = `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`;
    const same = req.headers['if-none-match']?.replace(/^W\//, '') === etag;
    res.writeHead(same ? 304 : 200, {
      'Content-Type': file[1],
      ETag: etag,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Strict-Transport-Security': 'max-age=31536000', // ignored by browsers on plain http
      ...(file[1] === HTML && { 'Content-Security-Policy': pagePolicy(body) }),
      'Referrer-Policy': 'no-referrer',
    });
    res.end(same || req.method === 'HEAD' ? undefined : body);
  } catch {
    reply(500, 'Could not read the file');
  }
}

const HEARTBEAT_MS = 5000; // how often to check that a silent client is still there
const MAX_BACKLOG = 64 * 1024; // skip updates for a client that cannot keep up
const MAX_WRONG_CODES = 10; // then the connection is closed, so codes cannot be guessed quickly
const REPLACED = 4000; // close code: the same player connected again elsewhere

/** A message the client should be told was refused. */
class Refusal extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const secret = (bytes) => randomBytes(bytes).toString('base64url');
// 32 letters, so every byte is equally fair to each. A billion codes in all.
const newCode = () => [...randomBytes(CODE_LENGTH)].map((n) => CODE_LETTERS[n % CODE_LETTERS.length]).join('');

function cleanName(name) {
  if (typeof name !== 'string') throw new Refusal('bad-message', 'A name must be text.');
  const visible = name.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]/gu, '').trim();
  return [...visible].slice(0, CONFIG.match.maxName).join('').trim() || 'Player';
}

function readLevel(level) {
  if (typeof level === 'string' && Object.hasOwn(CONFIG.botLevels, level)) return level;
  throw new Refusal('bad-message', 'There is no such level.');
}

function readPoint(msg) {
  if (!Number.isFinite(msg.x) || !Number.isFinite(msg.y)) {
    throw new Refusal('bad-message', 'A position needs two numbers.');
  }
  return { x: clamp(msg.x, 0, CONFIG.world.w), y: clamp(msg.y, 0, CONFIG.world.h) };
}

function send(socket, msg) {
  const text = typeof msg === 'string' ? msg : JSON.stringify(msg);
  if (socket?.readyState === WebSocket.OPEN) socket.send(text);
}

const newSeries = () => ({ round: 0, of: CONFIG.match.rounds, wins: {}, champions: null });

/** One match-sized group of people. Rooms share nothing with each other. */
class Room {
  constructor(code, net, tickMs, onDelete) {
    this.net = net;
    this.tickMs = tickMs;
    this.onDelete = onDelete;
    this.code = code;
    this.members = new Map(); // id -> { id, name, colour, token, socket, input, heard, click, awayTimer }
    this.host = null;
    this.nextId = 1;
    this.game = null;
    this.bots = null;
    this.people = []; // everyone in the current match, bots included
    this.look = randomBytes(1)[0]; // which website the arena is, one further each match
    this.series = newSeries();
    this.level = 'normal'; // how good the bots are
    this.playing = false;
    this.tickTimer = null;
    this.emptyTimer = null;
  }

  broadcast(msg) {
    const text = JSON.stringify(msg);
    for (const m of this.members.values()) send(m.socket, text);
  }

  announce() {
    this.broadcast({
      t: 'room',
      host: this.host,
      playing: this.playing,
      series: this.series,
      level: this.level,
      members: [...this.members.values()].map((m) => ({
        id: m.id, name: m.name, colour: m.colour, connected: m.socket !== null,
      })),
    });
  }

  freeColours() {
    const used = new Set([...this.members.values()].map((m) => m.colour));
    return Array.from({ length: this.net.maxPlayers }, (_, i) => i).filter((c) => !used.has(c));
  }

  join(socket, name) {
    if (this.playing) throw new Refusal('playing', 'That match has already started. Try again when it ends.');
    if (this.members.size >= this.net.maxPlayers) throw new Refusal('full', 'That room is full.');
    const member = {
      id: `p${this.nextId++}`,
      name,
      colour: this.freeColours()[0],
      token: secret(24),
      socket: null,
      input: null,
      heard: null, // number of the mouse report in use
      click: null,
      awayTimer: null,
    };
    this.members.set(member.id, member);
    this.seat(member, socket);
    return member;
  }

  rejoin(socket, token) {
    const member = [...this.members.values()].find((m) => m.token === token);
    if (!member) throw new Refusal('no-seat', 'Your place in that room is gone.');
    const old = member.socket;
    this.seat(member, socket);
    old?.close(REPLACED, 'Connected somewhere else');
    return member;
  }

  seat(member, socket) {
    clearTimeout(member.awayTimer);
    clearTimeout(this.emptyTimer);
    this.emptyTimer = null;
    member.socket = socket;
    if (!this.members.get(this.host)?.socket) this.host = member.id;
    send(socket, { t: 'joined', room: this.code, you: member.id, token: member.token });
    this.announce();
    if (this.playing) send(socket, this.matchMessage());
  }

  /** The connection dropped. The seat is kept for a while. */
  disconnect(member, socket) {
    if (member.socket !== socket) return; // already replaced by a newer connection
    member.socket = null;
    member.awayTimer = setTimeout(() => this.leave(member), this.net.rejoinMs);
    this.afterExit(member);
  }

  /** Gone for good. In a match, a bot plays on with the same arrow. */
  leave(member) {
    clearTimeout(member.awayTimer);
    member.socket = null;
    this.members.delete(member.id);
    if (this.playing) addBot(this.bots, member.id);
    this.afterExit(member);
  }

  afterExit(member) {
    const present = [...this.members.values()].filter((m) => m.socket);
    if (this.host === member.id && present.length) this.host = present[0].id;
    if (!present.length) {
      this.emptyTimer ??= setTimeout(() => this.delete(), this.net.emptyRoomMs);
    }
    this.announce();
  }

  setLevel(member, level) {
    if (member.id !== this.host) throw new Refusal('not-host', 'Only the host can change the bots.');
    if (this.playing) throw new Refusal('playing', 'Change the bots after this match.');
    this.level = readLevel(level);
    this.announce();
  }

  start(member) {
    if (member.id !== this.host) throw new Refusal('not-host', 'Only the host can start the match.');
    if (this.playing) throw new Refusal('playing', 'The match is already running.');
    const colours = this.freeColours();
    this.people = [...this.members.values()].map((m) => ({
      id: m.id, name: m.name, colour: m.colour, bot: false,
    }));
    for (let i = 0; this.people.length < CONFIG.match.fillTo; i++) {
      this.people.push({ id: `bot${i + 1}`, name: BOT_NAMES[i], colour: colours[i], bot: true });
    }
    const seed = randomBytes(4).readUInt32LE();
    this.look += 1;
    const { twist } = SITES[this.look % SITES.length];
    this.game = createGame(seed, this.people.map((p) => p.id), { twist: twist.id, extras: true, shuffle: true });
    this.bots = createBots(this.people.filter((p) => p.bot).map((p) => p.id), seed, this.level);
    for (const m of this.members.values()) Object.assign(m, { input: null, heard: null, click: null });
    if (this.series.champions) this.series = newSeries();
    this.series.round += 1;
    this.playing = true;
    this.announce();
    this.broadcast(this.matchMessage());
    this.schedule(performance.now() + this.tickMs);
  }

  matchMessage() {
    return { t: 'match', look: this.look, people: this.people, s: snapshot(this.game) };
  }

  /** Timers fire a little late, so each tick aims at a due time instead of drifting. */
  schedule(due) {
    this.tickTimer = setTimeout(() => {
      try {
        this.tick();
        const now = performance.now();
        const next = due + this.tickMs;
        if (this.playing) this.schedule(next < now - 250 ? now : next);
      } catch (error) {
        console.error('A room failed and was closed:', error);
        this.broadcast({ t: 'error', code: 'room-failed', message: 'Something broke in this room. Please make a new one.' });
        this.delete();
      }
    }, Math.max(0, due - performance.now()));
  }

  tick() {
    const inputs = botInputs(this.bots, this.game);
    for (const m of this.members.values()) {
      const p = this.game.players.find((q) => q.id === m.id);
      if (p) inputs[m.id] = { ...(m.input ?? { x: p.x, y: p.y }), click: m.click };
      m.click = null;
    }
    step(this.game, inputs, CONFIG.stepMs);
    const heard = Object.fromEntries([...this.members.values()].map((m) => [m.id, m.heard]));
    const text = JSON.stringify({ t: 'state', s: snapshot(this.game), heard });
    for (const { socket } of this.members.values()) {
      if (this.game.over || (socket?.bufferedAmount ?? 0) < MAX_BACKLOG) send(socket, text);
    }
    if (this.game.over) {
      this.playing = false;
      this.score(this.game.winner);
      this.announce();
    }
  }

  /** Whoever wins most of the rounds takes the series. More than half ends it early. */
  score(winner) {
    const { round, of, wins } = this.series;
    if (winner) wins[winner] = (wins[winner] ?? 0) + 1;
    const most = Math.max(0, ...Object.values(wins));
    if (round < of && most <= of / 2) return;
    this.series.champions = Object.keys(wins).filter((id) => wins[id] === most);
  }

  delete() {
    clearTimeout(this.tickTimer);
    clearTimeout(this.emptyTimer);
    this.emptyTimer = null;
    this.playing = false;
    for (const m of this.members.values()) {
      clearTimeout(m.awayTimer);
      m.socket?.close(1000);
      m.socket = null;
    }
    this.onDelete(this);
  }
}

/** Counts a message, and says whether the client is still under its limit. */
function underLimit(client, limit) {
  const now = performance.now();
  client.recent = client.recent.filter((at) => now - at < 1000);
  if (client.recent.length >= limit) return false;
  client.recent.push(now);
  return true;
}

/**
 * options, for tests: net overrides CONFIG.net, tickMs is the real time
 * between steps (the game itself always advances CONFIG.stepMs per step).
 */
export function createGameServer(options = {}) {
  const net = { ...CONFIG.net, ...options.net };
  const tickMs = options.tickMs ?? CONFIG.stepMs;
  const rooms = new Map();
  const server = http.createServer(serveFile);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: net.maxMessageBytes, // larger messages close the connection
    perMessageDeflate: false,
  });
  wss.on('error', () => {}); // listen() already reports server errors

  const findRoom = (client, code) => {
    const room = rooms.get(readCode(code));
    if (room) return room;
    client.wrongCodes += 1;
    if (client.wrongCodes >= MAX_WRONG_CODES) client.socket.terminate();
    throw new Refusal('no-room', 'No room has that code. Check it, or ask for a new one.');
  };
  const enter = (client, room, member) => Object.assign(client, { room, member });

  const outside = new Map([ // allowed before entering a room
    ['create', (client, msg) => {
      const name = cleanName(msg.name);
      const level = msg.level === undefined ? 'normal' : readLevel(msg.level);
      const mine = [...rooms.values()].filter((r) => r.address === client.address).length;
      if (rooms.size >= net.maxRooms || mine >= net.roomsPerAddress) {
        throw new Refusal('busy', 'Too many rooms are open right now. Try again in a minute, or play against bots.');
      }
      let code = newCode();
      while (rooms.has(code)) code = newCode();
      const room = new Room(code, net, tickMs, (r) => rooms.delete(r.code));
      room.level = level;
      room.address = client.address;
      rooms.set(room.code, room);
      enter(client, room, room.join(client.socket, name));
    }],
    ['join', (client, msg) => {
      const room = findRoom(client, msg.room);
      enter(client, room, room.join(client.socket, cleanName(msg.name)));
    }],
    ['rejoin', (client, msg) => {
      const room = findRoom(client, msg.room);
      enter(client, room, room.rejoin(client.socket, msg.token));
    }],
  ]);
  const inside = new Map([ // allowed once in a room
    ['in', ({ member }, msg) => {
      member.input = readPoint(msg);
      member.heard = Number.isSafeInteger(msg.n) ? msg.n : null;
    }],
    ['click', ({ member }, msg) => { member.click = { ...readPoint(msg), close: msg.close === true }; }],
    ['level', ({ room, member }, msg) => room.setLevel(member, msg.level)],
    ['start', ({ room, member }) => room.start(member)],
    ['leave', (client) => {
      const { room, member } = client;
      enter(client, null, null);
      room.leave(member);
    }],
  ]);

  function receive(client, data, isBinary) {
    if (!underLimit(client, net.messagesPerSecond)) return;
    // Replaced by a newer connection, or the room is gone: this one is closing.
    if (client.member && client.member.socket !== client.socket) return;
    try {
      let msg = null;
      try {
        if (!isBinary) msg = JSON.parse(data.toString());
      } catch { /* refused just below */ }
      const handler = (client.room ? inside : outside).get(msg?.t);
      if (!handler) throw new Refusal('bad-message', 'That message makes no sense here.');
      handler(client, msg);
    } catch (error) {
      if (!(error instanceof Refusal)) console.error('A message failed:', error);
      const known = error instanceof Refusal;
      send(client.socket, {
        t: 'error',
        code: known ? error.code : 'failed',
        message: known ? error.message : 'That did not work.',
      });
    }
  }

  const clients = new Map(); // address -> how many connections it has
  wss.on('connection', (socket, req) => {
    // Render's proxy puts the player's address in these headers. Used for limits only, never stored.
    const address = req.headers['cf-connecting-ip'] ?? req.headers['x-forwarded-for']?.split(',')[0].trim()
      ?? req.socket.remoteAddress;
    const count = clients.get(address) ?? 0;
    if (wss.clients.size > net.maxClients || count >= net.clientsPerAddress) {
      console.warn('Refused a connection: too many are open.');
      socket.on('error', () => {});
      socket.close(1013, 'Too many connections');
      return;
    }
    clients.set(address, count + 1);
    socket.on('close', () => {
      const left = clients.get(address) - 1;
      if (left) clients.set(address, left);
      else clients.delete(address);
    });
    const client = { address, socket, room: null, member: null, recent: [], wrongCodes: 0 };
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('message', (data, isBinary) => receive(client, data, isBinary));
    socket.on('error', () => {}); // the close event follows and does the work
    socket.on('close', () => client.room?.disconnect(client.member, socket));
  });

  let heartbeat = null;
  const checkClients = () => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  };

  return {
    rooms,
    listen: (port) => new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, () => {
        heartbeat = setInterval(checkClients, HEARTBEAT_MS);
        resolve(server.address().port);
      });
    }),
    close: () => new Promise((resolve) => {
      clearInterval(heartbeat);
      for (const socket of wss.clients) {
        socket.removeAllListeners('close');
        socket.terminate();
      }
      for (const room of [...rooms.values()]) room.delete();
      wss.close();
      server.close(resolve);
    }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const wanted = Number(process.env.PORT ?? 8080);
  try {
    const port = await createGameServer().listen(wanted);
    console.log(`Cursor Royale is running at http://localhost:${port}`);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Port ${wanted} is in use. Try: PORT=8081 npm start`);
    process.exitCode = 1;
  }
}
