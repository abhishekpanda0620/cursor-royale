import {
  CONFIG, clamp, closeButton, createGame, flashingSection, pageRects, snapshot, step,
} from './rules.js';
import { botInputs, createBots } from './bots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const { w: W, h: H } = CONFIG.world;
const SLAB = 'Rockwell, "Roboto Slab", "Bitstream Charter", "DejaVu Serif", Georgia, serif';
const BODY = 'Verdana, "DejaVu Sans", Geneva, sans-serif';
const INK = '#1d2733';
const MUTED = '#55636f';
const PINE = '#12544b';
const MARIGOLD = '#f4b731';
const ALARM = '#d92d3a';
const COLOURS = ['#2457d6', '#e8590c', '#c2188b', '#1f8a3b', '#7a35e0', '#0b8fa8', '#8a5422', '#3c4654'];
const BOT_NAMES = ['Clickbert', 'Tabitha', 'Lagatha', 'Cookie', 'Captcha', 'Dot Matrix', 'Buffering', 'Alt Delete'];
const SECTION_NAMES = {
  footer: 'Footer', sidebar: 'Sidebar', article: 'Article', hero: 'Main photo', header: 'Header',
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- game loop

const mouse = { x: W / 2, y: H / 2, moved: false };
let session = null; // the running match: { prev, cur, me, people, frame(now), click(at) }
let effects = [];

/** One human against bots, simulated right here. */
function offlineSession(name) {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const ids = Array.from({ length: CONFIG.match.fillTo }, (_, i) => `p${i}`);
  const state = createGame(seed, ids);
  const bots = createBots(ids.slice(1), seed);
  const people = {};
  ids.forEach((id, i) => {
    people[id] = { name: i ? BOT_NAMES[i - 1] : name, colour: COLOURS[i] };
  });
  let last = null;
  let owed = 0; // simulated time still to run
  let click = null;
  const s = {
    me: ids[0],
    people,
    prev: snapshot(state),
    cur: snapshot(state),
    click(at) { click = at; },
    /** Runs any steps that are due. Returns how far to draw between prev and cur. */
    frame(now) {
      owed += Math.min(now - (last ?? now), 250); // a hidden tab pauses the match
      last = now;
      while (owed >= CONFIG.stepMs) {
        owed -= CONFIG.stepMs;
        if (state.over) continue;
        const inputs = botInputs(bots, state);
        inputs[s.me] = { ...target(s), click };
        click = null;
        step(state, inputs, CONFIG.stepMs);
        advance(s, snapshot(state), now);
      }
      return owed / CONFIG.stepMs;
    },
  };
  return s;
}

function target(s) {
  if (mouse.moved) return { x: mouse.x, y: mouse.y };
  const p = s.cur.players.find((q) => q.id === s.me);
  return { x: p.x, y: p.y };
}

function advance(s, next, now) {
  s.prev = s.cur;
  s.cur = next;
  for (const e of next.events) addEffect(s, e, now);
  if (next.over && !s.finished) {
    s.finished = true;
    setTimeout(() => { if (session === s) showResults(s); }, 1200);
  }
}

function play(next) {
  session = next;
  effects = [];
  show(null);
}

function loop(now) {
  if (session) {
    const t = session.frame(now);
    draw(session, t, now);
    updateHud(session);
  } else {
    drawIdle();
  }
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------- input

function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: clamp(((e.clientX - r.left) / r.width) * W, 0, W),
    y: clamp(((e.clientY - r.top) / r.height) * H, 0, H),
  };
}

addEventListener('pointermove', (e) => Object.assign(mouse, toWorld(e), { moved: true }));
canvas.addEventListener('pointerdown', (e) => {
  Object.assign(mouse, toWorld(e), { moved: true });
  if (e.button === 0) session?.click({ x: mouse.x, y: mouse.y });
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ----------------------------------------------------------------- screens

function show(id) {
  for (const screen of document.querySelectorAll('.screen')) screen.hidden = screen.id !== id;
  $('quit').hidden = true;
  $('weapon').hidden = !session;
  $('left').hidden = !session;
  if (session) return;
  setText('next', 'scrollfordgazette.example');
  setText('countdown', '');
  $('loading').style.transform = 'scaleX(0)';
  $('address').classList.remove('warn');
}

const myName = () => $('name').value.trim().slice(0, CONFIG.match.maxName) || 'Player';

$('startForm').addEventListener('submit', (e) => {
  e.preventDefault();
  play(offlineSession(myName()));
});
for (const id of ['again', 'quit']) {
  $(id).addEventListener('click', () => play(offlineSession(myName())));
}
$('menu').addEventListener('click', () => {
  session = null;
  show('start');
});

const nameOf = (s, id) => s.people[id]?.name ?? 'Someone';

function fate(s, p) {
  if (p.alive) return 'last one standing';
  if (p.outCause === 'deleted') return `deleted by ${nameOf(s, p.outBy)}`;
  if (p.outCause === 'pushed') return `scrolled off by ${nameOf(s, p.outBy)}`;
  return 'went down with the page';
}

/** Rows for the results and lobby lists. Names go in as text, never as HTML. */
function listPeople(list, rows) {
  list.replaceChildren(...rows.map(({ colour, name, note }) => {
    const li = document.createElement('li');
    const swatch = document.createElement('span');
    const who = document.createElement('span');
    const about = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = colour;
    who.className = 'who';
    who.textContent = name;
    about.className = 'note';
    about.textContent = note;
    li.append(swatch, who, about);
    return li;
  }));
}

function showResults(s) {
  const { players, winner, draw: tied, time } = s.cur;
  const kills = players.filter((p) => p.outBy === s.me).length;
  if (tied) $('verdict').textContent = 'Nobody wins';
  else $('verdict').textContent = winner === s.me ? 'You win' : `${nameOf(s, winner)} wins`;
  $('summary').textContent =
    `The match lasted ${clock(time)}. You took out ${kills} ${kills === 1 ? 'rival' : 'rivals'}.`;
  const ranked = players.slice().sort((a, b) => (b.outAt ?? Infinity) - (a.outAt ?? Infinity));
  listPeople($('ranking'), ranked.map((p) => ({
    ...s.people[p.id], note: fate(s, p),
  })));
  show('results');
  $('again').focus();
}

// --------------------------------------------------------------------- HUD

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function setText(id, text) {
  const el = $(id);
  if (el.textContent !== text) el.textContent = text;
}

/** What goes next, how long until then, and how long that wait is in total. */
function nextRemoval(view) {
  const { removalOrder, removalIntervalMs, barShrinkStartMs, barShrinkMs } = CONFIG;
  const id = removalOrder[view.removed];
  if (id) {
    const left = (view.removed + 1) * removalIntervalMs - view.time;
    return { text: `Next to go: ${SECTION_NAMES[id]}`, left, total: removalIntervalMs };
  }
  if (view.time < barShrinkStartMs) {
    return { text: 'Search bar starts to shrink', left: barShrinkStartMs - view.time, total: removalIntervalMs };
  }
  return { text: 'Page gone', left: barShrinkStartMs + barShrinkMs - view.time, total: barShrinkMs };
}

function updateHud(s) {
  const me = s.cur.players.find((p) => p.id === s.me);
  const next = nextRemoval(s.cur);
  const held = { popup: 'Holding: Pop-up', scrollbar: 'Holding: Scrollbar' };
  let weapon = held[me.weapon] ?? 'No weapon';
  if (!me.alive) weapon = `You: ${fate(s, me)}`;
  else if (me.trapped) weapon = 'Trapped!';
  setText('weapon', weapon);
  setText('next', next.text);
  setText('countdown', clock(next.left));
  const alive = s.cur.players.filter((p) => p.alive).length;
  setText('left', `${alive} ${alive === 1 ? 'player' : 'players'} left`);
  $('loading').style.transform = `scaleX(${clamp(1 - next.left / next.total, 0, 1)})`;
  $('address').classList.toggle('warn', next.left <= CONFIG.flashMs);
  $('quit').hidden = me.alive || !$('results').hidden;
}

// --------------------------------------------------------------- the page

/** The whole news page as one picture. Sections are cut out of it when drawing. */
let page = null;
let scale = 1;

function resize() {
  const box = $('stage').getBoundingClientRect();
  const fit = Math.max(0.1, Math.min(box.width / W, box.height / H));
  canvas.style.width = `${W * fit}px`;
  canvas.style.height = `${H * fit}px`;
  scale = fit * (devicePixelRatio || 1);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  page = document.createElement('canvas');
  page.width = canvas.width;
  page.height = canvas.height;
  const g = page.getContext('2d');
  g.scale(scale, scale);
  paintPage(g);
}

function box(g, x, y, w, h, fill, radius = 0) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.fill();
}

function text(g, str, x, y, font, fill, align = 'left') {
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(str, x, y);
}

/** Draws wrapped text and returns the y of the line after it. */
function para(g, str, x, y, width, lineHeight, font, fill) {
  g.font = font;
  let line = '';
  for (const word of str.split(' ')) {
    if (line && g.measureText(`${line} ${word}`).width > width) {
      text(g, line, x, y, font, fill);
      y += lineHeight;
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  text(g, line, x, y, font, fill);
  return y + lineHeight;
}

function paintPage(g) {
  box(g, 0, 0, W, H, '#ffffff');
  paintHeader(g);
  paintHero(g);
  paintArticle(g);
  paintSidebar(g);
  paintFooter(g);
}

function paintHeader(g) {
  box(g, 0, 0, W, 120, PINE);
  text(g, 'The Scrollford', 32, 52, `600 26px ${SLAB}`, '#cfe3df');
  text(g, 'Gazette', 32, 98, `bold 50px ${SLAB}`, '#ffffff');
  box(g, 252, 66, 150, 30, MARIGOLD, 4);
  text(g, 'Mostly accurate', 327, 86, `bold 14px ${BODY}`, INK, 'center');
  const b = CONFIG.searchBar;
  box(g, b.x, b.y, b.w, b.h, '#ffffff', 10);
  text(g, 'Search 140 years of parking disputes', b.x + 28, b.y + 48, `19px ${BODY}`, MUTED);
  box(g, b.x + b.w - 116, b.y + 14, 102, 52, MARIGOLD, 6);
  text(g, 'Search', b.x + b.w - 65, b.y + 47, `bold 18px ${BODY}`, INK, 'center');
  text(g, '11°, drizzle, sulking', 1568, 50, `16px ${BODY}`, '#cfe3df', 'right');
  text(g, 'Subscribe    Log in    Give up', 1568, 86, `bold 17px ${BODY}`, '#ffffff', 'right');
}

function paintHero(g) {
  // The photo: a boat on a suburban drive.
  g.save();
  g.beginPath();
  g.rect(0, 120, 640, 330);
  g.clip();
  box(g, 0, 120, 640, 330, '#a9d3e6');
  box(g, 0, 350, 640, 100, '#8fbf7a');
  box(g, 40, 200, 230, 180, '#f0dcc0');
  g.fillStyle = '#9c4a3c';
  g.beginPath();
  g.moveTo(20, 205); g.lineTo(155, 138); g.lineTo(290, 205);
  g.fill();
  box(g, 70, 235, 56, 50, '#5f8fa8');
  box(g, 185, 235, 56, 50, '#5f8fa8');
  box(g, 130, 300, 50, 80, '#6b4632');
  g.fillStyle = '#c6cbd0';
  g.beginPath();
  g.moveTo(260, 380); g.lineTo(610, 380); g.lineTo(640, 450); g.lineTo(200, 450);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(290, 325); g.lineTo(620, 312); g.lineTo(560, 405); g.lineTo(335, 405);
  g.fill();
  box(g, 303, 340, 296, 12, '#d8703a');
  box(g, 380, 268, 130, 54, '#e8edf0', 6);
  box(g, 392, 278, 46, 26, '#5f8fa8', 3);
  box(g, 450, 278, 46, 26, '#5f8fa8', 3);
  box(g, 512, 170, 6, 148, '#6b4632');
  g.fillStyle = MARIGOLD;
  g.beginPath();
  g.moveTo(520, 172); g.lineTo(584, 194); g.lineTo(520, 216);
  g.fill();
  g.restore();

  box(g, 640, 120, 460, 330, '#fdf1d2');
  text(g, 'Local news', 670, 162, `bold 16px ${BODY}`, '#8a3b12');
  const y = para(g, 'Man clicks “Accept all”, now owns boat', 670, 206, 400, 44, `bold 38px ${SLAB}`, INK);
  para(g, 'Neighbours say the 40 ft yacht arrived with a note reading “thank you for your preferences”.',
    670, y + 2, 400, 25, `17px ${BODY}`, MUTED);
}

function paintArticle(g) {
  box(g, 0, 450, 1100, 430, '#ffffff');
  let y = para(g, 'Cursor found idle for nine minutes insists it was “just thinking”',
    32, 506, 1030, 42, `bold 35px ${SLAB}`, INK);
  text(g, 'By Paige Turner, Pointer Correspondent. Updated 4 seconds ago, again', 32, y - 6, `15px ${BODY}`, MUTED);
  y += 34;
  const font = `16px ${BODY}`;
  const left = para(g, 'A cursor on Mill Lane was discovered motionless above a “Continue” button on Tuesday, prompting concern from a nearby scrollbar and at least two tabs.',
    32, y, 320, 25, font, INK);
  para(g, '“I had a plan,” the arrow told reporters. “Then the page moved.”', 32, left + 12, 320, 25, font, INK);
  box(g, 384, y - 22, 6, 176, MARIGOLD);
  para(g, '“It blinked once. We think it was a yes.”', 410, y + 18, 280, 38, `bold 29px ${SLAB}`, PINE);
  const right = para(g, 'The council has promised a full review of idle pointers, to be published in a format nobody can open.',
    730, y, 330, 25, font, INK);
  para(g, 'Residents are advised to keep moving, avoid flashing areas and never trust a window that arrives uninvited.',
    730, right + 12, 330, 25, font, INK);
}

function paintSidebar(g) {
  box(g, 1100, 120, 500, 760, '#e6efed');
  text(g, 'Most read', 1132, 170, `bold 27px ${SLAB}`, INK);
  const stories = [
    'Pigeon elected to parish council, turnout “crumbs”',
    'Wi-Fi password changed, family meets for first time',
    'Printer admits it was never out of cyan',
    'Bakery sells last bun, town enters mourning',
  ];
  stories.forEach((story, i) => {
    const y = 212 + i * 72;
    text(g, String(i + 1), 1132, y + 12, `bold 38px ${SLAB}`, PINE);
    para(g, story, 1178, y, 390, 25, `17px ${BODY}`, INK);
  });
  box(g, 1132, 500, 436, 176, '#4b2a86', 8);
  text(g, 'Advertisement', 1152, 526, `13px ${BODY}`, '#d9c9f5');
  text(g, 'Hot printers', 1152, 572, `bold 36px ${SLAB}`, '#ffffff');
  text(g, 'near you want ink', 1152, 608, `bold 28px ${SLAB}`, '#ffffff');
  box(g, 1152, 628, 150, 34, MARIGOLD, 6);
  text(g, 'Feed them', 1227, 651, `bold 16px ${BODY}`, INK, 'center');
  text(g, 'Poll: is this page getting smaller?', 1132, 724, `bold 19px ${SLAB}`, INK);
  [['Yes', 0.62, '62%'], ['Help', 0.38, '38%']].forEach(([label, share, pct], i) => {
    const y = 746 + i * 52;
    box(g, 1132, y, 436, 38, '#ffffff', 6);
    box(g, 1132, y, 436 * share, 38, '#a8d3c8', 6);
    text(g, label, 1146, y + 25, `bold 16px ${BODY}`, INK);
    text(g, pct, 1554, y + 25, `16px ${BODY}`, INK, 'right');
  });
}

function paintFooter(g) {
  box(g, 0, 880, W, 120, '#25313d');
  text(g, 'The Scrollford Gazette', 32, 930, `bold 24px ${SLAB}`, '#ffffff');
  text(g, 'Printed on recycled opinions since 1884', 32, 962, `15px ${BODY}`, '#b9c5cf');
  ['About us', 'About you', 'Complaints', 'Complaints about complaints', 'Cookies (oat)'].reduce((x, link) => {
    text(g, link, x, 944, `16px ${BODY}`, '#dfe7ed');
    return x + g.measureText(link).width + 44;
  }, 560);
}

// ----------------------------------------------------------------- drawing

function drawVoid() {
  box(ctx, 0, 0, W, H, '#2a303b');
  ctx.fillStyle = '#323a47';
  for (let y = 0; y < H; y += 40) {
    for (let x = (y / 40) % 2 ? 40 : 0; x < W; x += 80) ctx.fillRect(x, y, 40, 40);
  }
}

/** Copy part of the page picture, optionally shifted. */
function drawPiece(r, dx = 0, dy = 0) {
  if (r.w <= 0) return;
  ctx.drawImage(page, r.x * scale, r.y * scale, r.w * scale, r.h * scale, r.x + dx, r.y + dy, r.w, r.h);
}

function drawIdle() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawPiece({ x: 0, y: 0, w: W, h: H });
}

const mix = (a, b, t) => a + (b - a) * t;

function draw(s, t, now) {
  const { prev, cur } = s;
  const time = mix(prev.time, cur.time, t);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawVoid();

  const view = { time, removed: cur.removed };
  const flashing = flashingSection(view);
  const pulse = calm.matches ? 0.5 : 0.5 + 0.2 * Math.sin(time / 90);
  for (const r of pageRects(view)) {
    drawPiece(r);
    if (r.id !== flashing && !(r.id === 'searchBar' && time > CONFIG.barShrinkStartMs - CONFIG.flashMs)) continue;
    ctx.globalAlpha = r.id === 'searchBar' ? pulse * 0.6 : pulse;
    box(ctx, r.x, r.y, r.w, r.h, ALARM);
    ctx.globalAlpha = 1;
    if (r.id === 'header') { // the bar inside it is the one safe spot
      drawPiece(CONFIG.searchBar);
      ctx.strokeStyle = MARIGOLD;
      ctx.lineWidth = 5;
      ctx.strokeRect(500, 20, 600, 80);
    }
  }

  drawEffects(now, true);
  for (const k of cur.pickups) drawPickup(k, now);

  const before = new Map(prev.players.map((p) => [p.id, p]));
  const seen = cur.players.filter((p) => p.alive).map((p) => {
    const q = before.get(p.id) ?? p;
    return { ...p, x: mix(q.x, p.x, t), y: mix(q.y, p.y, t) };
  });
  const me = seen.find((p) => p.id === s.me);

  for (const w of cur.popups) if (w.landed) drawWindow(s, w, me);
  for (const p of seen) if (p !== me) drawArrow(s, p, now);
  if (me) drawArrow(s, me, now);
  for (const w of cur.popups) if (!w.landed) drawOutline(s, w);
  drawEffects(now, false);
  if (me && !cur.over) drawAim(me);

  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = s.people[s.me].colour;
  ctx.stroke();
}

function drawArrow(s, p, now) {
  const { name, colour } = s.people[p.id];
  const shake = p.trapped && !calm.matches ? Math.sin(now / 18) * 3 : 0;
  ctx.save();
  ctx.translate(p.x + shake, p.y);
  ctx.beginPath();
  for (const [x, y] of [[0, 0], [0, 38], [9, 30], [15, 44], [22, 41], [16, 27], [28, 27]]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fill();
  const label = p.id === s.me ? `${name} (you)` : name;
  ctx.font = `bold 15px ${BODY}`;
  const w = ctx.measureText(label).width + 14;
  const x = clamp(26, -p.x, W - p.x - w); // keep the label on screen
  const y = p.y > H - 80 ? -28 : 44;
  box(ctx, x, y, w, 24, colour, 5);
  text(ctx, label, x + 7, y + 17, ctx.font, '#ffffff');
  if (p.weapon) drawIcon(p.weapon, x + w + 16, y + 12, 0.6);
  ctx.restore();
}

function drawIcon(type, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  if (type === 'popup') {
    box(ctx, -20, -15, 40, 30, INK, 4);
    box(ctx, -18, -13, 36, 26, '#ffffff', 3);
    box(ctx, -18, -13, 36, 9, '#2457d6', 3);
    box(ctx, 9, -12, 8, 7, ALARM, 2);
  } else {
    box(ctx, -9, -20, 18, 40, INK, 5);
    box(ctx, -7, -18, 14, 36, '#dfe5ea', 4);
    box(ctx, -5, -7, 10, 14, '#55636f', 3);
    ctx.fillStyle = INK;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-4, d * 11); ctx.lineTo(4, d * 11); ctx.lineTo(0, d * 16);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPickup(k, now) {
  const bob = calm.matches ? 0 : Math.sin(now / 250 + k.id) * 4;
  ctx.beginPath();
  ctx.arc(k.x, k.y, 31, 0, Math.PI * 2);
  ctx.fillStyle = MARIGOLD;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  drawIcon(k.type, k.x, k.y + bob, 1);
}

const WINDOW_TEXT = [
  ['Congratulations!', 'You are visitor number 1,000,000 today'],
  ['Toolbar alert', 'You have 47 toolbars. Install 48?'],
  ['Newsletter', 'Leaving already? Take 11 emails'],
  ['Cookie notice', 'We value your privacy at £3.20'],
  ['System warning', 'Your mouse may be a real mouse'],
];

function drawWindow(s, w, me) {
  const [title, message] = WINDOW_TEXT[w.id % WINDOW_TEXT.length];
  const colour = s.people[w.owner]?.colour ?? INK;
  ctx.globalAlpha = 0.93;
  box(ctx, w.x + 6, w.y + 8, w.w, w.h, 'rgb(0 0 0 / 0.3)', 8);
  box(ctx, w.x, w.y, w.w, w.h, '#ffffff', 8);
  ctx.globalAlpha = 1;
  box(ctx, w.x, w.y, w.w, 32, colour, [8, 8, 0, 0]);
  text(ctx, title, w.x + 10, w.y + 21, `bold 14px ${BODY}`, '#ffffff');
  para(ctx, message, w.x + 14, w.y + 62, w.w - 28, 21, `15px ${BODY}`, INK);
  // Time left before the window goes away by itself.
  box(ctx, w.x, w.y + w.h - 6, w.w * clamp(w.ms / CONFIG.popup.landedMs, 0, 1), 6, colour, 3);
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.roundRect(w.x, w.y, w.w, w.h, 8);
  ctx.stroke();

  const x = closeButton(w);
  const reachable = me && !me.trapped && Math.hypot(x.x - me.x, x.y - me.y) <= CONFIG.popup.closeReach;
  box(ctx, x.x - 13, x.y - 13, 26, 26, ALARM, 5);
  if (reachable) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = MARIGOLD;
    ctx.strokeRect(x.x - 17, x.y - 17, 34, 34);
  }
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x.x - 6, x.y - 6); ctx.lineTo(x.x + 6, x.y + 6);
  ctx.moveTo(x.x + 6, x.y - 6); ctx.lineTo(x.x - 6, x.y + 6);
  ctx.stroke();
}

function drawOutline(s, w) {
  ctx.setLineDash([12, 8]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = s.people[w.owner]?.colour ?? INK;
  ctx.globalAlpha = 0.15;
  box(ctx, w.x, w.y, w.w, w.h, INK);
  ctx.globalAlpha = 1;
  ctx.strokeRect(w.x, w.y, w.w, w.h);
  ctx.setLineDash([]);
}

/** A faint hint, only for this player, of what a click would do. */
function drawAim(me) {
  if (me.trapped || !me.weapon) return;
  ctx.strokeStyle = 'rgb(29 39 51 / 0.45)';
  ctx.lineWidth = 2;
  if (me.weapon === 'popup') {
    const { w, h, range } = CONFIG.popup;
    const d = Math.hypot(mouse.x - me.x, mouse.y - me.y);
    const k = d > range ? range / d : 1;
    const x = clamp(me.x + (mouse.x - me.x) * k - w / 2, 0, W - w);
    const y = clamp(me.y + (mouse.y - me.y) * k - h / 2, 0, H - h);
    ctx.strokeRect(x, y, w, h);
  } else {
    const dir = mouse.y < me.y ? -1 : 1;
    ctx.fillStyle = MARIGOLD;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(mouse.x + 16, mouse.y - dir * 8);
    ctx.lineTo(mouse.x + 40, mouse.y - dir * 8);
    ctx.lineTo(mouse.x + 28, mouse.y + dir * 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// ----------------------------------------------------------------- effects

const LASTS = { land: 350, close: 300, out: 900, scroll: 450, remove: 800, pickup: 400 };

function addEffect(s, e, now) {
  effects.push({ ...e, start: now, colour: s.people[e.id]?.colour, name: s.people[e.id]?.name });
}

function drawEffects(now, underPlayers) {
  effects = effects.filter((e) => now - e.start < LASTS[e.type]);
  for (const e of effects) {
    if ((e.type === 'remove') !== underPlayers) continue;
    ctx.save();
    EFFECTS[e.type]?.(e, clamp((now - e.start) / LASTS[e.type], 0, 1));
    ctx.restore();
  }
}

const EFFECTS = {
  land(e, t) {
    if (!e.trapped.length) return;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 10 * (1 - t) + 1;
    ctx.strokeStyle = ALARM;
    const grow = calm.matches ? 0 : 40 * t;
    ctx.strokeRect(e.x - grow, e.y - grow, e.w + grow * 2, e.h + grow * 2);
  },
  close(e, t) { // the window is sucked into its own X
    const x = closeButton(e);
    ctx.globalAlpha = 1 - t;
    ctx.translate(x.x, x.y);
    ctx.scale(1 - t, 1 - t);
    box(ctx, e.x - x.x, e.y - x.y, e.w, e.h, '#ffffff', 8);
    box(ctx, e.x - x.x, e.y - x.y, e.w, 32, ALARM, 8);
  },
  out(e, t) { // the arrow breaks into pixels
    ctx.globalAlpha = 1 - t;
    if (!calm.matches) {
      for (let i = 0; i < 14; i++) {
        const angle = i * 2.4;
        const r = (30 + (i % 5) * 22) * Math.sqrt(t);
        box(ctx, e.x + 8 + Math.cos(angle) * r, e.y + 16 + Math.sin(angle) * r + 50 * t * t, 11, 11, e.colour);
      }
    }
    const y = clamp(e.y - 14 - 30 * t, 24, H - 10);
    const x = clamp(e.x, 130, W - 130);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.font = `bold 22px ${BODY}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const label = `${e.name} deleted`;
    ctx.strokeText(label, x, y);
    text(ctx, label, x, y, ctx.font, e.colour, 'center');
  },
  scroll(e, t) {
    ctx.globalAlpha = 0.35 * (1 - t);
    ctx.fillStyle = e.colour;
    const shift = calm.matches ? 0 : e.dir * 150 * t;
    for (let i = 0; i < 8; i++) {
      const x = 100 + i * 200;
      const y = H / 2 + (i % 2 ? 160 : -160) + shift;
      ctx.beginPath();
      ctx.moveTo(x - 50, y); ctx.lineTo(x + 50, y); ctx.lineTo(x, y + e.dir * 60);
      ctx.fill();
    }
  },
  remove(e, t) { // the section drops away in strips
    const strips = 8;
    ctx.globalAlpha = 1 - t;
    for (let i = 0; i < strips; i++) {
      const h = e.h / strips;
      const slide = calm.matches ? 0 : (i % 2 ? 1 : -1) * 220 * t * t;
      drawPiece({ x: e.x, y: e.y + i * h, w: e.w, h }, slide, calm.matches ? 0 : 90 * t * t);
    }
  },
  pickup(e, t) {
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 5;
    ctx.strokeStyle = e.colour;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 31 + 30 * t, 0, Math.PI * 2);
    ctx.stroke();
  },
};

addEventListener('resize', resize);
resize();
requestAnimationFrame(loop);
