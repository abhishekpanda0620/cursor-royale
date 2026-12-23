import {
  CODE_LENGTH, CONFIG, clamp, closeButton, createGame, flashingSection, lastSpot, orderOf, pageRects, random, readCode, snapshot,
  sofas, step, voteChoices,
} from './rules.js';
import {
  BODY, HEAD, INK, MARIGOLD, SURFACE, box, fitted, outline, para, text,
} from './paint.js';
import { SITES, paintSite } from './sites.js';
import { BOT_NAMES, botInputs, createBots } from './bots.js';
import { bestTarget, hint } from './hints.js';
import { createClock, createLead } from './lead.js';
import { isMuted, setAway, setMuted, sound } from './sound.js';
import { TOUCH, aim, liftFor, magnet, snapTap, tapWords, windowAt, xInReach } from './touch.js';
import { ORDINAL, nameList, readStats, record, standings, titleFor } from './stats.js';

const $ = (id) => document.getElementById(id);
const canvas = $('canvas');
const arena = canvas.getContext('2d');
let ctx = arena; // where the drawing functions draw; the how-to scenes borrow them
const { w: W, h: H } = CONFIG.world;
const ALARM = '#d92d3a';
const COLOURS = ['#2457d6', '#e8590c', '#c2188b', '#1f8a3b', '#7a35e0', '#0b8fa8', '#8a5422', '#3c4654'];
const SECTION_NAMES = {
  footer: 'Footer', sidebar: 'Sidebar', article: 'Article', hero: 'Main photo', header: 'Header',
};
const WEAPONS = { popup: 'Pop-up', scrollbar: 'Scrollbar', spinner: 'Spinner', blocker: 'Ad blocker' };
const phone = matchMedia('(pointer: coarse)'); // a finger is the main way to point
const wording = (words) => (phone.matches ? tapWords(words) : words);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- game loop

const mouse = { x: W / 2, y: H / 2, moved: false };
let touched = false; // the last input was a finger
let finger = null; // the steering finger: { id, x, y, clientX, clientY, at, moved }
let chase = null; // the id of the window that was clicked or tapped: the arrow runs to its X
let goal = null; // where the finger last pointed, in the world
let here = { x: W / 2, y: H / 2 }; // where this player's arrow was last drawn
let demo = null; // a bots-only match shown behind the start screen and lobby
let session = null; // the running match: { prev, cur, me, people, frame(now), click(at) }
let effects = [];
let hudFor = null; // the state the HUD shows now; it only changes 20 times a second

/** One human against bots, simulated right here. Without a name, only bots play. */
function offlineSession(name = null) {
  const human = name !== null;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const ids = Array.from({ length: CONFIG.match.fillTo }, (_, i) => `p${i}`);
  const look = otherSite();
  const state = createGame(seed, ids, { twist: SITES[look].twist.id, extras: true, shuffle: true });
  const bots = createBots(human ? ids.slice(1) : ids, seed, human ? savedLevel() : 'normal');
  const people = {};
  ids.forEach((id, i) => {
    people[id] = { name: human && i === 0 ? name : BOT_NAMES[human ? i - 1 : i], colour: COLOURS[i] };
  });
  let last = null;
  let owed = 0; // simulated time still to run
  let click = null;
  const s = {
    look,
    lead: createLead(),
    start: 0, // this screen's time of cur
    me: human ? ids[0] : null,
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
        if (human) inputs[s.me] = { ...target(s), click };
        click = null;
        step(state, inputs, CONFIG.stepMs);
        advance(s, snapshot(state), now);
      }
      s.start = now - owed;
      return owed / CONFIG.stepMs;
    },
  };
  return s;
}

let reports = 0; // mouse reports sent, over all matches

/** A match run by the server. This only draws it and reports the mouse. */
function onlineSession(match) {
  const people = {};
  for (const p of match.people) people[p.id] = { name: p.name, colour: COLOURS[p.colour] };
  let sentAt = 0;
  let sent = '';
  const clock = createClock();
  const report = (now) => {
    if (!mouse.moved && !touched) return;
    const { x, y } = target(s);
    const at = `${Math.round(x)} ${Math.round(y)}`;
    if (at === sent) return;
    reports += 1;
    sendOnline({ t: 'in', x: Math.round(x), y: Math.round(y), n: reports });
    clock.sent(reports, now);
    sent = at;
    sentAt = now;
  };
  const s = {
    online: true,
    lead: createLead(),
    clock,
    start: -Infinity,
    look: match.look,
    me: online.me,
    people,
    prev: match.s,
    cur: match.s,
    at: performance.now(), // when cur arrived
    recorded: !match.s.players.find((p) => p.id === online.me)?.alive, // back after going out
    click(at) {
      report(performance.now()); // the server judges the click from where the arrow is now
      sendOnline({ t: 'click', ...at });
    },
    frame(now) {
      if (now - sentAt >= CONFIG.stepMs) report(now);
      s.start = clock.start(s.cur.time);
      return clamp((now - s.at) / CONFIG.stepMs, 0, 1);
    },
  };
  return s;
}

function target(s) {
  const chased = chase && s.cur.popups.find((w) => w.id === chase);
  if (chased) {
    goal = closeButton(chased);
    return goal;
  }
  chase = null;
  if (touched) {
    if (finger && (finger.moved || performance.now() - finger.at > TOUCH.holdMs)) {
      const at = toWorld({ clientX: finger.clientX, clientY: finger.clientY - liftFor(finger.clientY, innerHeight) });
      const under = windowAt(s.cur, s.me, [toWorld(finger), at]);
      goal = under ? closeButton(under) : magnet(s.cur, s.me, at, TOUCH.magnet / fit);
    }
    if (goal) return goal;
  } else if (mouse.moved) return { x: mouse.x, y: mouse.y };
  const p = s.cur.players.find((q) => q.id === s.me);
  return { x: p.x, y: p.y };
}

function advance(s, next, now) {
  s.prev = s.cur;
  s.cur = next;
  for (const e of next.events) {
    addEffect(s, e, now);
    react(s, e, now);
  }
  if (next.over && !s.finished) {
    s.finished = true;
    saveResult(s);
    if (next.winner && next.winner === s.me) {
      addEffect(s, { type: 'confetti', id: s.me }, now);
      callOut('Last cursor standing!', MARIGOLD, now, 1300);
      sound(winsSeries(s) ? 'champion' : 'win');
    } else if (s.me !== null) sound('over');
    setTimeout(() => { if (session === s) showResults(s); }, 1200);
  }
}

/** Whether winning this match also settles the best of five. */
function winsSeries(s) {
  if (!s.online) return false;
  const { of, wins } = online.series;
  return (wins[s.me] ?? 0) + 1 > of / 2;
}

let shout = null; // the big line across the arena: { label, colour, start, ms }
let shake = null; // { start, power }

function callOut(label, colour, now, ms = 1500) {
  shout = { label, colour, start: now, ms };
}

/** Turns an event into the big line, a jolt and a line in the feed. */
function react(s, e, now) {
  if (e.type === 'remove') shake = { start: now, power: 17, ms: 750 };
  if (e.type === 'swat') shake = { start: now, power: 7 };
  if (e.type === 'out') addFeed(s, e);
  if (s.me === null) return;
  const mine = e.id === s.me;
  if (phone.matches && ((e.type === 'land' && e.trapped.includes(s.me)) || (e.type === 'out' && (mine || e.by === s.me)))) {
    navigator.vibrate?.(e.type === 'land' ? 60 : 160);
  }
  if (e.type === 'land') sound(e.trapped.includes(s.me) ? 'trapped' : 'land');
  else if (e.type === 'closeCall' && mine) {
    s.closeCalls = (s.closeCalls ?? 0) + 1;
    callOut('Close call!', MARIGOLD, now, 900);
    sound('closeCall');
  } else if (e.type === 'voted') {
    callOut(`Ghosts chose: ${SECTION_NAMES[e.section]}`, ALARM, now);
    sound('voted');
  } else if (['remove', 'swat', 'scroll', 'slow', 'drop', 'close'].includes(e.type)) sound(e.type);
  else if (e.type === 'erase') sound('scroll');
  else if (mine && (e.type === 'pickup' || e.type === 'block')) sound(e.type);
  if (e.type !== 'out') return;
  const left = s.cur.players.filter((p) => p.alive).length;
  if (e.id === s.me) {
    shake = { start: now, power: 18 };
    const ends = { deleted: 'You were deleted', pushed: 'Scrolled off the page', removed: 'Gone with the page', swatted: 'Swatted!' };
    callOut(ends[e.cause], ALARM, now, 2200);
    sound('out');
    saveResult(s);
  } else if (e.by === s.me) {
    shake = { start: now, power: 10 };
    // Several at once, or in quick succession, share one line.
    const names = shout?.names && now - shout.start < shout.ms ? [...shout.names, nameOf(s, e.id)] : [nameOf(s, e.id)];
    callOut(`Deleted ${nameList(names)}!`, s.people[s.me].colour, now, 1500 + 400 * (names.length - 1));
    shout.names = names;
    sound('knockout', matchResult(s).kills);
  } else if (left === 2 && s.cur.players.find((p) => p.id === s.me).alive) {
    callOut('Final two', INK, now);
    sound('finalTwo');
  }
}

/** One line in the corner per knockout. Names go in as text, never as HTML. */
function addFeed(s, e) {
  const line = document.createElement('li');
  const add = (label, colour) => {
    const part = document.createElement('span');
    part.textContent = label;
    if (colour) part.style.background = colour;
    line.append(part);
  };
  const how = { deleted: 'deleted', pushed: 'scrolled off' };
  if (e.by) add(nameOf(s, e.by), s.people[e.by]?.colour);
  add(e.by ? how[e.cause] : e.cause === 'swatted' ? 'The cat swatted' : 'The page took');
  add(nameOf(s, e.id), s.people[e.id].colour);
  $('feed').append(line);
  while ($('feed').children.length > 6) $('feed').firstChild.remove();
  setTimeout(() => line.remove(), 5000);
}

function clearStage() {
  effects = [];
  shout = null;
  shake = null;
  $('feed').replaceChildren();
}

/** The mouse is a real cursor and not a drawing, so nothing the game does can hold it up. */
function showPointer(colour) {
  const ring = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="6.5" fill="white" stroke="#141a23" stroke-width="7"/><circle cx="12" cy="12" r="6.5" fill="white" stroke="${colour}" stroke-width="4"/></svg>`;
  canvas.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(ring)}") 12 12, crosshair`;
}

function play(next) {
  leaving = 0;
  session = next;
  finger = null;
  chase = null;
  goal = null;
  demo = null;
  setSite(next.look);
  showPointer(next.people[next.me].colour);
  clearStage();
  if (next.cur.time < 1000) {
    callOut(SITES[site].twist.name, MARIGOLD, performance.now(), 1800);
    sound('start');
  }
  show(null);
}

let idleAt = 0; // when the scene behind the menus was last drawn

function loop(now) {
  requestAnimationFrame(loop);
  if (session) {
    const t = session.frame(now);
    draw(session, t, now);
    updateHud(session);
    closeNearX(session, now);
  } else {
    if (now - idleAt < 30) return; // half speed is plenty behind a menu
    idleAt = now;
    if (calm.matches) {
      drawIdle();
    } else {
      if (!demo || demo.finished) {
        demo = offlineSession();
        setSite(demo.look);
        clearStage();
      }
      draw(demo, demo.frame(now), now);
      if (hudFor !== demo.cur) updatePanels(demo);
      hudFor = demo.cur;
    }
    if (!$('start').hidden && !$('basics').hidden) drawScenes(now);
  }
}

// ------------------------------------------------------------------- stats

const STATS_KEY = 'cursor-royale-stats';

function loadStats() {
  try {
    return readStats(localStorage.getItem(STATS_KEY));
  } catch {
    return readStats(null); // storage can be blocked
  }
}

/** This player's match in numbers, so far. */
function matchResult(s) {
  const me = s.cur.players.find((p) => p.id === s.me);
  const beaten = s.cur.players.filter((p) => p.outBy === s.me);
  return {
    won: s.cur.over && s.cur.winner === s.me,
    kills: beaten.length,
    scrolled: beaten.filter((p) => p.outCause === 'pushed').length,
    closeCalls: s.closeCalls ?? 0,
    survivedMs: me.outAt ?? s.cur.time,
    cause: me.outCause,
  };
}

/** Counts the match once, as soon as this player is out or has won. */
function saveResult(s) {
  if (s.me === null || s.recorded) return;
  s.recorded = true;
  const old = loadStats();
  const now = record(old, matchResult(s));
  if (old.matches && now.bestMs > old.bestMs) s.news = 'New longest life!';
  if (now.bestStreak > old.bestStreak && now.streak > 1) s.news = `New best streak: ${now.streak} wins!`;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(now));
  } catch { /* played, but not remembered */ }
}

const LEVEL_KEY = 'cursor-royale-level';
let level = null; // the last choice, also when storage is blocked

function savedLevel() {
  try {
    level ??= localStorage.getItem(LEVEL_KEY);
  } catch { /* fall through to normal */ }
  return level !== null && Object.hasOwn(CONFIG.botLevels, level) ? level : 'normal';
}

function saveLevel(choice) {
  level = choice;
  try {
    localStorage.setItem(LEVEL_KEY, choice);
  } catch { /* it still works for this visit */ }
}

/** In a room only the host can change it, but everyone sees it. */
function showLevel(current, canChange) {
  for (const group of document.querySelectorAll('[data-levels]')) group.disabled = !canChange;
  for (const radio of document.querySelectorAll('[data-levels] input')) radio.checked = radio.value === current;
}

function showStats() {
  const { matches, wins, streak, bestStreak, bestMs, kills } = loadStats();
  $('record').hidden = !matches;
  $('record').textContent = `Won ${wins} of ${matches}. Streak ${streak} (best ${bestStreak}). `
    + `Longest life ${clock(bestMs)}. Rivals deleted: ${kills}.`;
}

// ------------------------------------------------------------------- input

function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: clamp(((e.clientX - r.left) / r.width) * W, 0, W),
    y: clamp(((e.clientY - r.top) / r.height) * H, 0, H),
  };
}

function fire(at, close = false) {
  session.click({ x: at.x, y: at.y, close });
  addEffect(session, { type: 'tap', id: session.me, x: at.x, y: at.y }, performance.now());
}
/** The latest update with this player's arrow where it is drawn, which is where the server will soon have it. */
function asDrawn(s) {
  return { ...s.cur, players: s.cur.players.map((p) => (p.id === s.me && p.alive && !s.cur.over ? { ...p, ...here } : p)) };
}

/** A clicked window closes when the arrow reaches its X. On a touch screen reaching any X is enough. */
let closedAt = 0;
function closeNearX(s, now) {
  if ((!touched && !chase) || s.cur.over || now - closedAt < 200) return;
  const x = xInReach(asDrawn(s), s.me, touched ? null : chase);
  if (!x) return;
  closedAt = now;
  fire(x, true);
}

/** The attack button for the other thumb. It says what it will do, and aims by itself. */
function updateFire(s) {
  if (!roomToFire) return;
  const me = s.cur.players.find((p) => p.id === s.me);
  const { weapon, ids, at } = aim(asDrawn(s), s.me);
  const push = weapon === 'scrollbar';
  $('fire').hidden = !me.alive || s.cur.over;
  document.body.classList.toggle('firing', !$('fire').hidden);
  $('fireDown').hidden = !push;
  $('fireUp').disabled = !push && !at;
  let label = 'No weapon yet';
  if (push) label = 'Shove up';
  else if (weapon === 'popup') label = at ? `Trap ${nameOf(s, ids[0])}` : 'Get closer to trap';
  else if (weapon === 'spinner') label = at ? `Slow ${ids.length} ${ids.length === 1 ? 'rival' : 'rivals'}` : 'Get closer to slow';
  setText('fireUp', label);
}

function pressFire(e, dir) {
  e.preventDefault(); // no focus, no zoom, and the steering finger stays in charge
  if (!session) return;
  const { weapon, at } = aim(asDrawn(session), session.me);
  if (weapon === 'scrollbar') fire({ x: here.x, y: dir < 0 ? 0 : H });
  else if (at) fire(at);
}
$('fireUp').addEventListener('pointerdown', (e) => pressFire(e, -1));
$('fireDown').addEventListener('pointerdown', (e) => pressFire(e, 1));

/** A tap on a window with a rival under it goes and closes it. Any other tap uses the weapon. */
function fireTap(e) {
  const at = toWorld(e);
  const tapped = windowAt(session.cur, session.me, [at], TOUCH.edge / fit);
  if (tapped) chase = tapped.id;
  else fire(snapTap(session.cur, session.me, at, TOUCH.snap / fit));
}

addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') {
    touched = false;
    Object.assign(mouse, toWorld(e), { moved: true });
    return;
  }
  if (finger?.id !== e.pointerId) return;
  Object.assign(finger, { clientX: e.clientX, clientY: e.clientY });
  if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > TOUCH.tapMove) finger.moved = true;
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') {
    touched = true;
    if (!session) return;
    if (finger) fireTap(e); // a second finger fires at once
    else {
      const { clientX, clientY } = e;
      finger = { id: e.pointerId, x: clientX, y: clientY, clientX, clientY, at: performance.now(), moved: false };
    }
    return;
  }
  touched = false;
  Object.assign(mouse, toWorld(e), { moved: true });
  if (e.button !== 0 || !session) return;
  chase = windowAt(session.cur, session.me, [mouse])?.id ?? null;
  if (!chase) fire(mouse);
});
for (const type of ['pointerup', 'pointercancel']) {
  addEventListener(type, (e) => {
    if (finger?.id !== e.pointerId) return;
    const tap = type === 'pointerup' && !finger.moved && performance.now() - finger.at < TOUCH.tapMs;
    finger = null;
    if (tap && session) fireTap(e);
  });
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ----------------------------------------------------------------- screens

const IDLE_HINT = {
  start: phone.matches
    ? 'Best on a computer with a mouse. On a phone, turn it sideways for a bigger page.'
    : 'Pick a name and start. You need a mouse and about two minutes.',
  lobby: 'Waiting in the room. The match has not started yet.',
};

function show(id) {
  for (const screen of document.querySelectorAll('.screen')) screen.hidden = screen.id !== id;
  if (id !== 'start') freeScenes();
  $('quit').hidden = true;
  $('exit').hidden = true;
  $('weapon').hidden = !session;
  $('left').hidden = !session;
  if (!session) $('coming').hidden = true;
  $('lag').hidden = true;
  if (session) return;
  showHint(IDLE_HINT[id] ?? '');
  showAddress();
  setText('countdown', '');
  $('loading').style.transform = 'scaleX(0)';
  $('address').classList.remove('warn');
}

const myName = () => $('name').value.trim().slice(0, CONFIG.match.maxName) || 'Player';

$('startForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const pressed = e.submitter?.id ?? (linkedRoom() ? 'joinRoom' : 'playBots'); // old Safari does not say
  if (pressed === 'joinCode') {
    joinTyped();
  } else if (pressed === 'joinRoom' && linkedRoom()) {
    enterRoom({ t: 'join', room: linkedRoom(), name: myName() });
  } else {
    play(offlineSession(myName()));
  }
});
$('code').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault(); // or it would press the form's first button, which plays against bots
  joinTyped();
});
$('haveCode').addEventListener('click', () => {
  askForCode(true);
  $('code').focus();
});
$('noCode').addEventListener('click', () => {
  askForCode(false);
  $('haveCode').focus();
});

/** Swaps the room buttons for a box to type a code in, or back. */
function askForCode(on) {
  const { offsetHeight } = $('haveCode');
  if (on && offsetHeight) $('byCode').style.setProperty('--button', `${offsetHeight}px`);
  $('byCode').hidden = !on;
  $('createRoom').hidden = on;
  $('haveCode').hidden = on;
  tell('');
}

function joinTyped() {
  const room = readCode($('code').value);
  if (room) {
    enterRoom({ t: 'join', room, name: myName() });
    return;
  }
  $('code').select();
  tell(`A room code has ${CODE_LENGTH} letters and numbers. The host sees it.`);
}

function tell(notice) {
  $('roomHelp').hidden = Boolean(notice); // the notice takes its place, so the window keeps its size
  $('notice').textContent = notice;
  $('notice').hidden = !notice;
  if (notice) $('notice').scrollIntoView({ block: 'nearest' }); // it can be below the fold on a phone
}

$('createRoom').addEventListener('click', () => enterRoom({ t: 'create', name: myName(), level: savedLevel() }));
$('quit').addEventListener('click', () => play(offlineSession(myName())));
$('exit').addEventListener('click', () => {
  const me = session?.cur.players.find((p) => p.id === session.me);
  if (me?.alive && !session.cur.over && !leaving) { // still playing: ask once more
    leaving = performance.now();
    hudFor = null;
    return;
  }
  leaveRoom();
});
$('again').addEventListener('click', () => {
  if (online) sendOnline({ t: 'start' });
  else play(offlineSession(myName()));
});
$('startMatch').addEventListener('click', () => sendOnline({ t: 'start' }));
$('menu').addEventListener('click', leaveRoom);
$('leave').addEventListener('click', leaveRoom);

const SURE_MS = 3000;
let leaving = 0; // when a living player first pressed Leave

/** Back to the start screen, giving up the place in a room if there is one. */
function leaveRoom() {
  if (online) {
    sendOnline({ t: 'leave' });
    forgetRoom();
  }
  goHome();
}

$('copy').addEventListener('click', async () => {
  if (phone.matches && navigator.share) {
    navigator.share({ title: 'Cursor Royale', url: $('link').value }).catch(() => {}); // closed without sharing
    return;
  }
  $('link').select();
  try {
    await navigator.clipboard.writeText($('link').value);
  } catch {
    document.execCommand('copy'); // plain http on a local network has no clipboard API
  }
  $('copy').textContent = 'Copied';
  setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1500);
});

function goHome(notice = '') {
  dropConnection();
  session = null;
  const invited = Boolean(linkedRoom());
  $('joinRoom').hidden = !invited;
  askForCode(!invited && $('code').value !== '' && Boolean(notice)); // still there to correct
  if (invited) for (const id of ['createRoom', 'haveCode']) $(id).hidden = true;
  $('roomHelp').textContent = invited
    ? 'You were invited to a room. Join it to play against whoever sent you the link.'
    : 'A room gives you a code and a link, so up to 7 friends can join.';
  $('playBots').classList.toggle('primary', !invited);
  tell(notice);
  showStats();
  showLevel(savedLevel(), true);
  show('start');
}

// ------------------------------------------------------------------ online

/** The room this tab is in: { ws, room, token, me, host, members, playing, entering, lostAt }. */
let online = null;

const linkedRoom = () => new URLSearchParams(location.search).get('room');
const seatKey = (room) => `cursor-royale:${room}`; // the token, kept for this tab only

function forgetRoom() {
  if (online?.room) sessionStorage.removeItem(seatKey(online.room));
  history.replaceState(null, '', location.pathname);
}

function dropConnection() {
  const old = online;
  online = null;
  old?.ws.close();
}

function sendOnline(msg) {
  if (online?.ws.readyState !== WebSocket.OPEN) return;
  online.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
}

function enterRoom(first) {
  dropConnection();
  online = { room: first.room, token: first.token, entering: true };
  dial(first);
}

function dial(first) {
  const room = online;
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  room.ws = ws;
  ws.addEventListener('open', () => ws.send(JSON.stringify(first)));
  ws.addEventListener('message', (e) => {
    if (online !== room || room.ws !== ws) return;
    const msg = JSON.parse(e.data);
    RECEIVE[msg.t]?.(msg);
  });
  ws.addEventListener('close', (e) => {
    if (online !== room || room.ws !== ws) return;
    if (e.code === 4000) {
      goHome('You opened this room in another tab.');
      return;
    }
    if (!room.token) {
      goHome('Could not reach the server.');
      return;
    }
    room.lostAt ??= performance.now();
    if (performance.now() - room.lostAt > CONFIG.net.rejoinMs) {
      forgetRoom();
      goHome('Connection lost. Your place in the room is gone.');
      return;
    }
    show('lost');
    setTimeout(() => {
      if (online === room) dial({ t: 'rejoin', room: room.room, token: room.token });
    }, 500);
  });
}

const RECEIVE = {
  joined(msg) {
    Object.assign(online, { room: msg.room, me: msg.you, token: msg.token, lostAt: null, entering: true });
    sessionStorage.setItem(seatKey(msg.room), msg.token);
    history.replaceState(null, '', `?room=${encodeURIComponent(msg.room)}`);
    $('link').value = location.href;
    $('roomCode').textContent = msg.room;
    $('code').value = '';
  },
  room(msg) {
    const { host, members, playing, series, level } = msg;
    const most = Math.max(1, ...Object.values(series.wins));
    const leaders = Object.keys(series.wins).filter((id) => series.wins[id] === most);
    Object.assign(online, { host, members, playing, series, level, crown: leaders.length === 1 ? leaders[0] : null });
    if (online.entering && !msg.playing) {
      session = null;
      show('lobby');
    }
    online.entering = false;
    updateRoom();
  },
  match(msg) {
    play(onlineSession(msg));
  },
  state(msg) {
    if (!session?.online) return;
    session.at = performance.now();
    session.clock.heard(msg.heard[session.me], msg.s.time, session.at);
    advance(session, msg.s, session.at);
  },
  error(msg) {
    if (msg.code === 'no-room' || msg.code === 'room-failed') {
      forgetRoom();
      goHome(msg.message);
    } else if (msg.code === 'no-seat') {
      sessionStorage.removeItem(seatKey(online.room));
      goHome(session ? msg.message : '');
    } else if (!online.me) {
      goHome(msg.message); // could not get in: full, or already playing
    }
  },
};

/** Refreshes whatever depends on who is in the room and who hosts it. */
function updateRoom() {
  const hosting = online.host === online.me;
  const hostName = online.members.find((m) => m.id === online.host)?.name;
  const empty = Math.max(0, CONFIG.match.fillTo - online.members.length);
  const seats = empty ? [{
    name: empty === 1 ? '1 empty place' : `${empty} empty places`, colour: '#cfd6dc', note: 'bots fill them', kind: 'empty',
  }] : [];
  listPeople($('members'), online.members.map((m) => ({
    name: m.name,
    kind: m.id === online.me ? 'mine' : '',
    colour: COLOURS[m.colour],
    note: [m.id === online.me && 'you', m.id === online.host && 'host', !m.connected && 'reconnecting']
      .filter(Boolean).join(', '),
  })).concat(seats));
  const waiting = hosting ? '' : `Waiting for ${hostName} to start.`;
  $('again').textContent = online.series.champions ? 'New series' : 'Next round';
  showLevel(online.level, hosting);
  $('startMatch').hidden = !hosting;
  $('lobbyNotice').textContent = waiting;
  $('again').hidden = !hosting;
  $('resultNotice').textContent = waiting;
}

const TIPS = {
  deleted: 'Tip: a dashed box means a window lands there in under half a second. Keep moving so you are never under one.',
  pushed: 'Tip: a scrollbar moves you 150 px. Until 2:00 on the clock, stay clear of the top and bottom edges.',
  removed: 'Tip: when a section flashes red you have 5 seconds. The page map shows what goes next, and where the last safe spot is.',
  swatted: 'Tip: the cat shows its paw for almost a second first. Near the top or bottom edge, get well clear.',
};
const nameOf = (s, id) => s.people[id]?.name ?? 'Someone';

function fate(s, p) {
  if (p.alive) return 'last one standing';
  if (p.outCause === 'deleted') return `deleted by ${nameOf(s, p.outBy)}`;
  if (p.outCause === 'pushed') return `scrolled off by ${nameOf(s, p.outBy)}`;
  if (p.outCause === 'swatted') return 'swatted off by the cat';
  return 'went down with the page';
}

/** Rows for the results and lobby lists. Names go in as text, never as HTML. */
function listPeople(list, rows) {
  list.replaceChildren(...rows.map(({ colour, name, note, kind }) => {
    const li = document.createElement('li');
    if (kind) li.className = kind;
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

function roundsWon(s, id) {
  const n = s.online ? online.series.wins[id] ?? 0 : 0;
  return n ? `${n} ${n === 1 ? 'round' : 'rounds'} won` : '';
}

function make(tagName, className, words = '') {
  const el = document.createElement(tagName);
  el.className = className;
  el.textContent = words;
  return el;
}

/** One player's match as a trail: it stops where they were deleted, and dots show them haunting the rest. */
function rankRow(s, p, time) {
  const li = make('li', [p.id === s.me && 'mine', p.alive ? 'won' : 'out'].filter(Boolean).join(' '));
  li.style.setProperty('--who', s.people[p.id].colour);
  li.style.setProperty('--lasted', clamp(p.lastedMs / (time || 1), 0, 1));
  const who = make('div', 'who', nameOf(s, p.id));
  who.append(make('small', 'rounds', roundsWon(s, p.id)), make('small', 'fate', fate(s, p)));
  const track = make('div', 'track');
  track.append(make('i', 'trail'), make('i', 'arrow'), make('i', p.ghost ? 'haunt' : ''));
  li.append(make('b', 'place', p.place), who, track, make('span', 'lasted', clock(p.lastedMs)));
  return li;
}

/** How the best of five stands. */
function seriesText(s) {
  const { round, of, wins, champions } = online.series;
  const names = (ids) => ids.map((id) => (id === s.me ? 'you' : nameOf(s, id))).join(' and ');
  const lead = Math.max(0, ...Object.values(wins));
  const rounds = `${lead} ${lead === 1 ? 'round' : 'rounds'}`;
  if (champions?.length === 1) {
    return champions[0] === s.me ? `You win the series with ${rounds}!` : `${nameOf(s, champions[0])} wins the series with ${rounds}.`;
  }
  if (champions) return champions.length ? `The series is shared by ${names(champions)}, ${rounds} each.` : 'Nobody wins the series.';
  const top = Object.keys(wins).filter((id) => wins[id] === lead);
  return `Round ${round} of ${of}. ${top.length ? `Most rounds won: ${names(top)}, with ${lead}.` : 'No winner yet.'}`;
}

function showResults(s) {
  const { players, winner, draw: tied, time } = s.cur;
  const kills = players.filter((p) => p.outBy === s.me).length;
  if (tied) $('verdict').textContent = 'Nobody wins';
  else $('verdict').textContent = winner === s.me ? 'You win' : `${nameOf(s, winner)} wins`;
  const ranked = standings(players, time);
  const me = ranked.find((p) => p.id === s.me);
  const rivals = `${kills || 'no'} ${kills === 1 ? 'rival' : 'rivals'}`;
  $('summary').textContent = me.alive
    ? `You outlasted everyone in ${clock(time)} and deleted ${rivals}.`
    : `You came ${ORDINAL[me.place]} of ${players.length} and deleted ${rivals}. Your place was set when you went out at ${clock(me.outAt)}.`;
  $('award').textContent = `Your title: ${titleFor(matchResult(s))}. ${s.news ?? ''}`;
  $('series').textContent = s.online ? seriesText(s) : '';
  $('tip').textContent = TIPS[me.outCause] ?? '';
  $('ranking').replaceChildren(...ranked.map((p) => rankRow(s, p, time)));
  if (s.online) {
    updateRoom();
  } else {
    $('again').hidden = false;
    $('again').textContent = 'Play again';
    showLevel(savedLevel(), true);
    $('resultNotice').textContent = '';
  }
  $('menu').textContent = s.online ? 'Leave room' : 'Back to start';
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
  const { removalIntervalMs, barShrinkStartMs, barShrinkMs } = CONFIG;
  const id = orderOf(view)[view.removed];
  if (id) {
    const left = (view.removed + 1) * removalIntervalMs - view.time;
    return { path: SECTION_NAMES[id], when: 'deleted in', left, total: removalIntervalMs };
  }
  if (view.time < barShrinkStartMs) {
    return { path: orderOf(view).at(-1) === 'header' ? 'Search bar' : 'Last safe spot', when: 'shrinks in', left: barShrinkStartMs - view.time, total: removalIntervalMs };
  }
  return { path: '', when: 'page gone in', left: barShrinkStartMs + barShrinkMs - view.time, total: barShrinkMs };
}

/** The message strip. The first sentence is what matters, so it is the loud one. */
let hinted = '';
function showHint(words, tone = '') {
  $('hint').className = tone;
  if (words === hinted) return;
  hinted = words;
  const [, first, rest] = words.match(/^(.*?[.!:?])(?:\s+(.*))?$/) ?? [null, words];
  const line = make('p', '');
  line.append(make('b', '', first), rest ? ` ${rest}` : '');
  $('hint').replaceChildren(line);
}

/** The address bar holds the address of whatever is deleted next. */
function showAddress(path = '', when = '') {
  setText('host', `${SITES[site].url}/`);
  setText('path', path.toLowerCase().replaceAll(' ', '-'));
  setText('when', when);
}

const SLOW_MS = 200; // a round trip that players notice

const iconShown = {};
function showIcon(id, type) {
  if (type === iconShown[id]) return;
  iconShown[id] = type;
  const g = $(id).getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, 68, 60);
  $(id).hidden = !type;
  if (type) drawOn(g, () => drawIcon(type, 34, 30, 1.4));
}

let rosterShown = '';
function drawRoster(s, alive) {
  const key = `${alive} ${s.cur.players.map((p) => s.people[p.id].colour + p.alive).join()}`;
  if (key === rosterShown) return;
  rosterShown = key;
  $('roster').replaceChildren(...s.cur.players.map((p) => {
    const mark = document.createElement('span');
    mark.style.background = s.people[p.id].colour;
    if (p.id === s.me) mark.classList.add('me');
    if (!p.alive) mark.classList.add('out');
    return mark;
  }));
}

/** Rebuilds part of the page only when what it shows has changed. */
const shown = {};
function refresh(id, key, build) {
  if (shown[id] === key) return;
  shown[id] = key;
  build();
}

function lineItem(className, ...parts) {
  const li = document.createElement('li');
  li.className = className;
  for (const part of parts) {
    const span = document.createElement('span');
    span.textContent = part;
    li.append(span);
  }
  return li;
}

/** Ahead of everyone else in the room's series. */
const isLeader = (s, id) => Boolean(s.online && online?.crown === id);

/** The panels beside the arena: who is in, and what goes when. */
function updatePanels(s) {
  if ($('sidePlayers').hidden) return;
  const doing = { popup: 'Pop-up', scrollbar: 'Scrollbar', spinner: 'Spinner' };
  const rows = s.cur.players.map((p) => {
    let state = doing[p.weapon] ?? '';
    if (!p.alive) state = 'Out';
    else if (p.trapped) state = 'Trapped';
    const kind = [!p.alive && 'gone', p.trapped && 'stuck', p.id === s.me && 'mine'].filter(Boolean).join(' ');
    const { name, colour } = s.people[p.id];
    return { name: isLeader(s, p.id) ? `♛ ${name}` : name, colour, state, kind };
  });
  refresh('players', JSON.stringify(rows), () => {
    $('playerList').replaceChildren(...rows.map((r) => {
      const li = lineItem(r.kind, r.name, r.state);
      li.style.setProperty('--who', r.colour);
      return li;
    }));
  });
  if ($('sidePage').hidden) return;

  const { removalIntervalMs, barShrinkStartMs } = CONFIG;
  const removalOrder = orderOf(s.cur);
  const { time, removed } = s.cur;
  const flashing = flashingSection(s.cur);
  const steps = removalOrder.map((id, i) => ({
    name: SECTION_NAMES[id],
    left: clock((i + 1) * removalIntervalMs - time),
    kind: i < removed ? 'gone' : i > removed ? '' : flashing ? 'stuck' : 'mine',
  }));
  steps.push({
    name: 'Last safe spot',
    left: time < barShrinkStartMs ? clock(barShrinkStartMs - time) : 'shrinking',
    kind: removed === removalOrder.length ? 'stuck' : '',
  });
  const size = mapSize();
  refresh('page', JSON.stringify([steps, size, site, scale]), () => {
    $('sectionList').replaceChildren(...steps.map((x) => lineItem(x.kind, x.name, x.kind === 'gone' ? 'deleted' : x.left)));
    drawMap(s.cur, steps, flashing, size);
  });
}

/** How large the page map can be in its panel, in CSS px. */
function mapSize() {
  const panel = $('sidePage');
  const w = $('map').clientWidth;
  const room = panel.clientHeight - $('map').offsetTop - 10;
  return { w, h: Math.max(80, Math.min(w * 1.05, room)) };
}

// Where each section is on the map, as shares of it. Thin sections are drawn thicker, to hold their labels.
const MAP = {
  header: [0, 0, 1, 0.17], hero: [0, 0.17, 0.66, 0.29], article: [0, 0.46, 0.66, 0.37], sidebar: [0.66, 0.17, 0.34, 0.66], footer: [0, 0.83, 1, 0.17],
};

/** The page itself, small: every part carries the time it goes, and the parts that went are missing. */
function drawMap(view, steps, flashing, { w, h }) {
  const canvasEl = $('map');
  const dense = devicePixelRatio || 1;
  canvasEl.width = Math.round(w * dense);
  canvasEl.height = Math.round(h * dense);
  canvasEl.style.height = `${h}px`;
  const g = canvasEl.getContext('2d');
  g.scale(dense, dense);
  const order = orderOf(view);
  const last = order.at(-1);
  const size = clamp(w / 19, 10, 14);
  const spotTime = steps.at(-1).left;
  order.forEach((id, i) => {
    const [x, y, wide, high] = MAP[id].map((n, k) => n * (k % 2 ? h : w));
    const r = { x: x + 2, y: y + 2, w: wide - 4, h: high - 4 };
    const final = id === last && view.removed >= order.length;
    if (i < view.removed && !final) {
      g.setLineDash([4, 5]);
      outline(g, r.x + 1, r.y + 1, r.w - 2, r.h - 2, '#33415a', 1.5);
      g.setLineDash([]);
      return;
    }
    // Fill the shape with the middle of the real section, without stretching it.
    const from = CONFIG.sections[id];
    const k = Math.min(from.w / r.w, from.h / r.h);
    const cut = { w: r.w * k, h: r.h * k };
    g.drawImage(page, (from.x + (from.w - cut.w) / 2) * scale, (from.y + (from.h - cut.h) / 2) * scale, cut.w * scale, cut.h * scale, r.x, r.y, r.w, r.h);
    const next = i === view.removed || final;
    const accent = id === flashing || final ? ALARM : MARIGOLD;
    box(g, r.x, r.y, r.w, r.h, next ? 'rgb(16 21 29 / 0.15)' : 'rgb(16 21 29 / 0.68)');
    if (next) outline(g, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, accent, 3);
    if (id === last && !final) { // the piece that outlives it
      const spot = lastSpot(view);
      const at = (n, a, b, c, d) => c + ((n - a) / b) * d;
      g.setLineDash([5, 4]);
      outline(g, at(spot.x, from.x, from.w, r.x, r.w), at(spot.y, from.y, from.h, r.y, r.h), (spot.w / from.w) * r.w, (spot.h / from.h) * r.h, MARIGOLD, 2);
      g.setLineDash([]);
    }
    // Name and time: side by side on a flat section, else one above the other.
    const flat = high < size * 4;
    const ink = next && accent === MARIGOLD ? INK : '#ffffff';
    const time = final ? spotTime : steps[i].left;
    const bar = flat ? r.h : size * 3.3;
    if (next && !flat) box(g, r.x, r.y, r.w, bar, accent);
    if (next && flat) for (const [bx, bw] of [[r.x, w * 0.29], [r.x + r.w - w * 0.2, w * 0.2]]) box(g, bx, r.y, bw, r.h, accent);
    const mid = r.y + r.h / 2 + size * 0.36;
    fitted(g, final ? 'Last spot' : steps[i].name, r.x + 7, flat ? mid : r.y + size * 1.3, (flat ? w * 0.29 : r.w) - 12, size, 'bold', BODY, ink);
    fitted(g, time, flat ? r.x + r.w - 7 : r.x + 7, flat ? mid + size * 0.1 : r.y + size * 2.8, flat ? w * 0.2 - 10 : r.w - 12, size * 1.4, '800', HEAD, ink, flat ? 'right' : 'left');
  });
}

function updateHud(s) {
  if (hudFor === s.cur) return;
  hudFor = s.cur;
  updatePanels(s);
  updateFire(s);
  const me = s.cur.players.find((p) => p.id === s.me);
  const next = nextRemoval(s.cur);
  setText('weaponName', (WEAPONS[me.weapon] ?? 'No weapon') + (me.shield ? ` + ad blocker ${Math.ceil(me.shieldMs / 1000)}s` : ''));
  showIcon('weaponIcon', me.weapon);
  const coming = s.cur.over ? null : s.cur.next;
  $('coming').hidden = !coming;
  if (coming) {
    showIcon('comingIcon', coming);
    setText('comingName', WEAPONS[coming]);
  }
  $('weapon').hidden = !me.alive;
  const now = hint(asDrawn(s), s.me, (id) => nameOf(s, id));
  s.tone = now.tone;
  showHint(wording(now.text), now.tone);
  showAddress(next.path, next.when);
  setText('countdown', clock(next.left));
  const alive = s.cur.players.filter((p) => p.alive).length;
  setText('leftText', `${alive} ${alive === 1 ? 'player' : 'players'} left`);
  drawRoster(s, alive);
  const delay = s.clock?.delay() ?? null;
  $('lag').hidden = delay === null;
  if (delay !== null) setText('lagMs', `${Math.round(delay / 10) * 10} ms`);
  $('lag').classList.toggle('slow', delay > SLOW_MS);
  $('loading').style.transform = `scaleX(${clamp(1 - next.left / next.total, 0, 1)})`;
  $('address').classList.toggle('warn', next.left <= CONFIG.flashMs);
  const watching = !me.alive && $('results').hidden;
  $('quit').hidden = !watching || Boolean(s.online);
  $('exit').hidden = !$('results').hidden;
  if (leaving && performance.now() - leaving > SURE_MS) leaving = 0;
  setText('exitText', leaving ? 'Really leave?' : watching && !s.online ? 'Back to start' : s.online ? 'Leave room' : 'Leave');
  $('exit').classList.toggle('sure', Boolean(leaving));
  $('left').classList.toggle('squeezed', Boolean(leaving));
  $('exit').classList.toggle('brief', me.alive && !leaving);
  const second = Math.ceil(next.left / 1000);
  if (me.alive && !s.cur.over && next.left <= CONFIG.flashMs && second !== s.ticked) sound('tick', second);
  s.ticked = second;
}

// --------------------------------------------------------------- the page

/** The whole website as one picture. Sections are cut out of it when drawing. */
const page = document.createElement('canvas');
const MAX_SCALE = 1; // canvas memory grows with the square of this
let scale = 1;
let fit = 1; // screen px per world px
let roomToFire = false; // there is a panel to put the attack button in
let big = 1; // arrows, names and weapons are drawn larger when the page is small on a phone
let site = 0; // index in SITES

/** A random website, but not the one on screen. */
function otherSite() {
  return (site + 1 + Math.floor(Math.random() * (SITES.length - 1))) % SITES.length;
}

function setSite(look) {
  site = look % SITES.length;
  if (!session) showAddress();
  printPage();
}

function printPage() {
  const g = page.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  paintSite(g, SITES[site]);
}

/** Fits the arena, and gives any room left beside it to the side panels. */
function fitStage() {
  const stage = $('stage').getBoundingClientRect();
  fit = Math.max(0.1, Math.min(stage.width / W, stage.height / H)); // the whole page always shows
  big = phone.matches ? clamp(0.5 / fit, 1, 2) : 1;
  const spare = stage.width - W * fit;
  const below = stage.height - H * fit;
  const under = spare < 130 && below >= 180; // upright phone: the panels go under the page
  const both = spare >= (phone.matches ? 240 : 400) || under;
  const one = spare >= 130 || under;
  const left = one && !both ? spare : spare / 2;
  for (const [id, shown, width] of [['sidePlayers', one, left], ['sidePage', both, spare - left]]) {
    $(id).hidden = !shown;
    $(id).style.width = under ? '50%' : `${width}px`;
    $(id).style.top = under ? `${H * fit}px` : '';
  }
  roomToFire = phone.matches && both;
  $('fire').hidden = true; // updateFire shows it during a match
  $('fire').style.width = under ? '100%' : `${spare - left}px`;
  document.body.classList.toggle('stacked', under);
  document.body.classList.toggle('roomy', one);

  canvas.style.width = `${W * fit}px`;
  canvas.style.height = `${H * fit}px`;
  canvas.style.left = `${left}px`;
  canvas.style.top = under ? '0px' : `${below / 2}px`;
  hudFor = null; // a panel may just have appeared
  return Math.min(fit * (devicePixelRatio || 1), MAX_SCALE);
}

/** Gives the canvases new pixels, but only when they need a different number of them. */
function sharpen(wanted) {
  const width = Math.round(W * wanted);
  if (canvas.width === width) return;
  scale = wanted;
  for (const c of [canvas, page]) {
    c.width = width;
    c.height = Math.round(H * scale);
  }
  idleAt = 0;
  printPage();
}

// ----------------------------------------------------------------- drawing

/** Cheap repeatable noise: the same n always gives the same 0 <= value < 1. */
const noise = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A soft round cloud, painted once and then stamped wherever it is needed. */
function makePuff(rgb) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const soft = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  soft.addColorStop(0, `rgb(${rgb} / 1)`);
  soft.addColorStop(0.5, `rgb(${rgb} / 0.4)`);
  soft.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = soft;
  g.fillRect(0, 0, 128, 128);
  return c;
}
const STORM = makePuff('126 87 255');
const SMOKE = makePuff('196 205 218');
const EMBER = makePuff('255 120 60');

function puff(sprite, x, y, size, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = 1;
}

const DOTS = new Path2D();
for (let y = 20; y < H; y += 40) {
  for (let x = 20; x < W; x += 40) DOTS.rect(x, y, 3, 3);
}

/** What is left when the page is gone: a storm over an empty canvas. */
function drawVoid(now, removed) {
  box(ctx, 0, 0, W, H, '#0b0f17');
  ctx.fillStyle = '#263042';
  ctx.fill(DOTS);
  if (!removed) return;
  const clock = calm.matches ? 0 : now;
  for (let i = 0; i < 18; i++) {
    const drift = (noise(i) * 2300 + clock * (0.02 + noise(i + 50) * 0.05)) % 2300;
    const y = noise(i + 90) * H + 40 * Math.sin(clock / 2600 + i);
    puff(STORM, drift - 350, y, 420 + noise(i + 20) * 420, 0.13 + noise(i + 70) * 0.12);
  }
}

/** The glowing wall where solid page meets the storm. */
function drawStormEdge(ground, now) {
  const pulse = calm.matches ? 0.6 : 0.6 + 0.25 * Math.sin(now / 260);
  ctx.lineJoin = 'round';
  for (const [width, alpha] of [[46, 0.16], [28, 0.3], [14, 0.8]]) {
    ctx.globalAlpha = alpha * pulse;
    ctx.lineWidth = width;
    ctx.strokeStyle = '#9b7bff';
    for (const r of ground) ctx.strokeRect(r.x, r.y, r.w, r.h + 9);
  }
  ctx.globalAlpha = 1;
}

/** Jagged lines that start at a section's edges and split as they run inward. */
const cracks = {};
function cracksIn(r) {
  if (cracks[r.id]) return cracks[r.id];
  const dice = { rng: r.w * 31 + r.h * 7 + r.x };
  const lines = [];
  const grow = (x, y, angle, steps, born) => {
    const line = { born, points: [[x, y]] };
    lines.push(line);
    for (let i = 0; i < steps; i++) {
      angle += (random(dice) - 0.5) * 1.7;
      const length = 10 + random(dice) * 46;
      x = clamp(x + Math.cos(angle) * length, r.x, r.x + r.w);
      y = clamp(y + Math.sin(angle) * length, r.y, r.y + r.h);
      line.points.push([x, y]);
      if (steps > 4 && random(dice) < 0.3) grow(x, y, angle + (random(dice) < 0.5 ? -0.9 : 0.9), 4, born + i);
    }
  };
  const count = Math.round((r.w + r.h) / 150);
  for (let i = 0; i < count; i++) {
    const x = r.x + ((i + random(dice)) / count) * r.w;
    const top = i % 2 === 0;
    grow(x, top ? r.y : r.y + r.h, top ? Math.PI / 2 : -Math.PI / 2, 6 + Math.floor(random(dice) * 8), 0);
  }
  for (const side of [0, 1]) {
    grow(r.x + side * r.w, r.y + r.h * (0.3 + 0.4 * random(dice)), side ? Math.PI : 0, 14, 0);
  }
  cracks[r.id] = lines;
  return lines;
}

/** The warning on a doomed section: storm creeps in, ground cracks, embers rise. k runs 0 to 1. */
function drawDoom(r, k, now) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  const fromRight = r.id === 'sidebar';
  const wall = fromRight
    ? ctx.createLinearGradient(r.x + r.w, 0, r.x, 0)
    : ctx.createLinearGradient(0, r.y + r.h, 0, r.y);
  wall.addColorStop(0, `rgb(66 28 150 / ${0.35 + 0.5 * k})`);
  wall.addColorStop(clamp(0.15 + 0.75 * k, 0, 1), 'rgb(66 28 150 / 0)');
  box(ctx, r.x, r.y, r.w, r.h, wall);

  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  for (const [colour, width] of [['#1a0f1f', 5], ['#ffb08a', 1.2]]) {
    ctx.strokeStyle = colour;
    ctx.beginPath();
    for (const { born, points } of cracksIn(r)) {
      const reach = k * 17 - born; // how many points of this line show
      if (reach <= 0) continue;
      ctx.moveTo(...points[0]);
      for (let i = 1; i < points.length && i <= reach; i++) ctx.lineTo(...points[i]);
    }
    ctx.lineWidth = width * (0.5 + k);
    ctx.stroke();
  }
  if (!calm.matches) {
    for (let i = 0; i < 40 * k; i++) {
      const life = (now / (1100 + 900 * noise(i)) + noise(i + 5)) % 1;
      const x = r.x + noise(i + 9) * r.w + 20 * Math.sin(now / 300 + i);
      puff(EMBER, x, r.y + r.h - life * r.h, 12 + 18 * noise(i + 3), 0.9 * (1 - life));
    }
  }
  ctx.restore();
}

/** Copy part of the page picture, optionally shifted. */
function drawPiece(r, dx = 0, dy = 0) {
  if (r.w <= 0) return;
  ctx.drawImage(page, r.x * scale, r.y * scale, r.w * scale, r.h * scale, r.x + dx, r.y + dy, r.w, r.h);
}

function drawOn(target, paint) {
  ctx = target;
  try { paint(); } finally { ctx = arena; }
}

function drawIdle() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawPiece({ x: 0, y: 0, w: W, h: H });
}

/** Only one section is left: this is the part of it that will stay a little longer. */
function drawLastSpot(r) {
  ctx.lineWidth = 12;
  ctx.strokeStyle = INK;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.lineWidth = 6;
  ctx.strokeStyle = MARIGOLD;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.font = `800 ${20 * big}px ${HEAD}`;
  const w = ctx.measureText('Last safe spot').width + 24;
  const h = 32 * big;
  const y = r.y < 200 ? r.y + r.h : r.y - h;
  box(ctx, r.x - 6, y, w, h, INK);
  text(ctx, 'Last safe spot', r.x + 6, y + h * 0.7, ctx.font, MARIGOLD);
}

/** The warning painted on a section that is about to go. */
function drawCountdown(r, left, spot) {
  const label = `Deleting in ${Math.max(1, Math.ceil(left / 1000))}`;
  const flat = r.id === 'header' || r.id === 'footer';
  const x = spot && flat ? 1350 : r.x + r.w / 2; // keep clear of the last safe spot
  const y = spot && !flat ? spot.y - 70 : r.y + r.h / 2;
  const size = flat ? 46 : 64;
  ctx.font = `800 ${size}px ${HEAD}`;
  const w = ctx.measureText(label).width + 56;
  box(ctx, x - w / 2, y - size * 0.8, w, size * 1.6, ALARM, 10);
  text(ctx, label, x, y + size * 0.33, ctx.font, '#ffffff', 'center');
}

const mix = (a, b, t) => a + (b - a) * t;

function draw(s, t, now) {
  const { prev, cur } = s;
  const time = mix(prev.time, cur.time, t);
  const mine = cur.players.find((p) => p.id === s.me);
  if (mine) {
    const was = prev.players.find((p) => p.id === s.me) ?? mine;
    here = !cur.over
      ? s.lead.frame(cur, s.me, target(s), now, s.start)
      : { x: mix(was.x, mine.x, t), y: mix(was.y, mine.y, t) };
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawVoid(now, cur.removed);
  if (shake && !calm.matches) {
    const left = 1 - (now - shake.start) / (shake.ms ?? 380);
    if (left > 0) ctx.translate(Math.sin(now / 11) * shake.power * left, Math.cos(now / 14) * shake.power * left);
  }

  const moment = { time, removed: cur.removed, order: cur.order };
  const flashing = flashingSection(moment);
  const last = cur.order.at(-1);
  const pulse = calm.matches ? 0.5 : 0.5 + 0.2 * Math.sin(time / 90);
  const ground = pageRects(moment);
  if (cur.removed) drawStormEdge(ground, now);
  for (const r of ground) box(ctx, r.x, r.y + 9, r.w, r.h, '#9aa7b8', 6);
  for (const r of ground) {
    const doom = r.id === flashing
      ? 1 - ((cur.removed + 1) * CONFIG.removalIntervalMs - time) / CONFIG.flashMs : 0;
    const rattle = calm.matches ? 0 : 6 * doom * doom;
    drawPiece(r, rattle * Math.sin(now / 23), rattle * Math.cos(now / 19));
    if (r.id !== flashing && !(r.id === 'searchBar' && time > CONFIG.barShrinkStartMs - CONFIG.flashMs)) continue;
    if (doom) drawDoom(r, doom, now);
    ctx.globalAlpha = pulse * (r.id === 'searchBar' ? 0.6 : 0.7);
    box(ctx, r.x, r.y, r.w, r.h, ALARM);
    ctx.globalAlpha = 1;
    const spot = r.id === last ? lastSpot(cur) : null;
    if (spot) drawPiece(spot);
    if (r.id === flashing) drawCountdown(r, (cur.removed + 1) * CONFIG.removalIntervalMs - time, spot);
  }
  if (cur.removed === cur.order.length - 1) drawLastSpot(lastSpot(cur));

  drawEffects(now, true);
  if (cur.twist === 'sofas') drawSofas(ground, time);
  if (mine && !mine.alive && !cur.over) drawVotes(cur);
  for (const k of cur.pickups) drawPickup(k, now);

  const before = new Map(prev.players.map((p) => [p.id, p]));
  const seen = cur.players.filter((p) => p.alive).map((p) => {
    // This player's own arrow is drawn ahead, so it answers the mouse at once.
    if (p.id === s.me && !cur.over) return { ...p, ...here };
    const q = before.get(p.id) ?? p;
    return { ...p, x: mix(q.x, p.x, t), y: mix(q.y, p.y, t) };
  });
  const me = seen.find((p) => p.id === s.me);

  const prize = me && !me.trapped ? bestTarget(cur, me) : null;
  for (const w of cur.popups) if (w.landed) drawLanding(s, w, me, now);
  if (prize) drawTarget(prize.x, now);
  for (const p of seen) drawTrail(s, p);
  for (const p of seen) if (p !== me) drawArrow(s, p, now);
  if (me) {
    if (time < 3500) drawSpotlight(s, me, now);
    drawArrow(s, me, now);
    drawGuide(s, me, prize, now);
  }
  for (const w of cur.popups) if (!w.landed) drawOutline(s, w);
  for (const p of cur.players) {
    if (p.alive || !p.ghost) continue;
    const q = before.get(p.id) ?? p;
    drawGhost(s, p.id === s.me && !cur.over ? { ...p, ...here } : { ...p, x: mix(q.x, p.x, t), y: mix(q.y, p.y, t) });
  }
  if (cur.paw) drawPawShadow(cur.paw, t);
  drawEffects(now, false);
  if (me && !cur.over) drawAim(me);

  if (s.me === null) return;
  if (me && s.tone === 'danger') drawAlarm(now);
  drawShout(now);
  if (touched) {
    const target = roomToFire && me && aim(asDrawn(s), s.me);
    if (target && target.weapon === 'popup' && target.at) {
      const p = seen.find((q) => q.id === target.ids[0]);
      if (p) ring(p.x + 12 * big, p.y + 24 * big, 44 * big, ALARM, 6 * big);
    }
    if (finger && goal) ring(goal.x, goal.y, 16 * big, s.people[s.me].colour, 5 * big);
    return;
  }
}

/** A red glow around the arena while this player is in danger. */
const GLOW = arena.createRadialGradient(W / 2, H / 2, 640, W / 2, H / 2, 1000);
GLOW.addColorStop(0, 'rgb(217 45 58 / 0)');
GLOW.addColorStop(1, 'rgb(217 45 58 / 1)');

function drawAlarm(now) {
  ctx.globalAlpha = calm.matches ? 0.45 : 0.4 + 0.15 * Math.sin(now / 90);
  box(ctx, 0, 0, W, H, GLOW);
  ctx.globalAlpha = 1;
}

/** The big line: slams in, holds, fades. */
function drawShout(now) {
  if (!shout) return;
  const age = now - shout.start;
  if (age > shout.ms) {
    shout = null;
    return;
  }
  const slam = calm.matches ? 1 : 1 + 0.5 * (1 - clamp(age / 110, 0, 1));
  ctx.save();
  ctx.globalAlpha = clamp((shout.ms - age) / 200, 0, 1);
  ctx.translate(W / 2, 270);
  ctx.font = `800 64px ${HEAD}`;
  const wide = ctx.measureText(shout.label).width + 72;
  const size = slam * Math.min(1.5, big, (W * 0.92) / wide);
  ctx.scale(size, size);
  const slab = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  slab(-wide / 2 + 9, -45, wide, 108, INK);
  slab(-wide / 2, -54, wide, 108, INK);
  slab(-wide / 2 + 5, -49, wide - 10, 98, shout.colour);
  text(ctx, shout.label, 0, 22, ctx.font, shout.colour === MARIGOLD ? INK : '#ffffff', 'center');
  ctx.restore();
}

/** Points from the player's arrow to the most useful thing that is not next to it. */
function drawGuide(s, me, prize, now) {
  if (me.trapped || s.cur.over) return;
  const near = (list) => list.slice()
    .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
  let to = prize?.x;
  if (!to && !me.weapon) to = near(s.cur.pickups.filter((k) => !(me.shield && k.type === 'blocker')));
  if (!to && (me.weapon === 'popup' || me.weapon === 'spinner')) to = near(s.cur.players.filter((p) => p.alive && p.id !== s.me));
  if (!to || Math.hypot(to.x - me.x, to.y - me.y) < 170) return;
  const hop = calm.matches ? 0 : 7 * Math.sin(now / 140);
  ctx.save();
  ctx.translate(me.x + 14, me.y + 22);
  ctx.rotate(Math.atan2(to.y - me.y, to.x - me.x));
  ctx.beginPath();
  ctx.moveTo(72 + hop, -17);
  ctx.lineTo(98 + hop, 0);
  ctx.lineTo(72 + hop, 17);
  ctx.lineTo(80 + hop, 0);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = MARIGOLD;
  ctx.fill();
  ctx.restore();
}

/** A streak behind each moving arrow. */
function drawTrail(s, p) {
  if (calm.matches) return;
  s.trails ??= {};
  const trail = (s.trails[p.id] ??= []);
  const point = trail.length < 14 ? [0, 0] : trail.shift(); // reuse the oldest
  point[0] = p.x + 11;
  point[1] = p.y + 20;
  trail.push(point);
  ctx.strokeStyle = p.boostMs > 0 ? MARIGOLD : s.people[p.id].colour;
  for (let i = 1; i < trail.length; i++) {
    ctx.globalAlpha = (i / trail.length) * 0.35;
    ctx.lineWidth = (i / trail.length) * 17;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1][0], trail[i - 1][1]);
    ctx.lineTo(trail[i][0], trail[i][1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Rings the player's own arrow while they find it. */
function drawSpotlight(s, me, now) {
  const r = calm.matches ? 80 : 80 + 10 * Math.sin(now / 130);
  ctx.beginPath();
  ctx.arc(me.x + 12, me.y + 20, r, 0, Math.PI * 2);
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = s.people[s.me].colour;
  ctx.stroke();
  const up = 58 + 20 * big;
  tag('This is you', clamp(me.x + 12, 100 * big, W - 100 * big), me.y - up > 20 * big ? me.y - up : me.y + 90 + 60 * big, s.people[s.me].colour, 20 * big);
}

/** Pulses around an X that would delete a rival. */
function drawTarget(x, now) {
  const r = calm.matches ? 30 : 28 + 7 * Math.sin(now / 90);
  ctx.beginPath();
  ctx.arc(x.x, x.y, r, 0, Math.PI * 2);
  ctx.lineWidth = 11;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = MARIGOLD;
  ctx.stroke();
}

const ARROW = [[0, 0], [0, 45], [11, 36], [18, 53], [27, 49], [19, 32], [34, 32]]; // tip at 0, 0

/** A small centred label. */
function tag(label, x, y, fill, size = 20) {
  ctx.font = `bold ${size}px ${BODY}`;
  const w = ctx.measureText(label).width + size;
  box(ctx, x - w / 2, y - size * 0.8, w, size * 1.6, fill, 6);
  text(ctx, label, x, y + size * 0.36, ctx.font, '#ffffff', 'center');
}

/** The ad blocker's ring drains as it runs out, and blinks for the last two seconds. */
function drawShield(left, now) {
  const top = -Math.PI / 2;
  ring(12, 24, 40, 'rgb(58 167 255 / 0.25)', 5);
  if (left < 2000 && !calm.matches && Math.floor(now / 150) % 2) return;
  ring(12, 24, 40, '#3aa7ff', 5, top, top + Math.PI * 2 * (left / CONFIG.blocker.lastsMs));
}

function drawArrow(s, p, now) {
  const { name, colour } = s.people[p.id];
  const wobble = p.trapped && !calm.matches ? Math.sin(now / 18) * 3 : 0;
  ctx.save();
  ctx.translate(p.x + wobble, p.y);
  ctx.scale(big, big); // from here on, sizes are in enlarged px
  const outline = (dx, dy) => {
    ctx.beginPath();
    for (const [x, y] of ARROW) ctx.lineTo(x + dx, y + dy);
    ctx.closePath();
  };
  outline(5, 8);
  ctx.fillStyle = 'rgb(0 0 0 / 0.28)';
  ctx.fill();
  outline(0, 0);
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
  const x = clamp(30, -p.x / big, (W - p.x) / big - w); // keep the label on screen
  const y = p.y > H - 84 * big ? -28 : 50;
  box(ctx, x, y, w, 24, colour, 5);
  text(ctx, label, x + 7, y + 17, ctx.font, '#ffffff');
  if (p.weapon) drawIcon(p.weapon, x + w + 16, y + 12, 0.6);
  if (isLeader(s, p.id)) drawCrown(12, -10);
  if (p.shield) drawShield(p.shieldMs, now);
  if (p.slowMs > 0) drawSpinner(12, 24, 34, 6, now);
  ctx.restore();
}

function ring(x, y, r, colour, width, from = 0, to = Math.PI * 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

/** The circle that says "loading". */
function drawSpinner(x, y, r, width, now) {
  ctx.lineCap = 'round';
  const turn = calm.matches ? 0 : now / 160;
  ring(x, y, r, 'rgb(20 26 35 / 0.25)', width);
  ring(x, y, r, '#7a35e0', width, turn, turn + 1.8);
}

function drawCrown(x, y) {
  ctx.beginPath();
  for (const [dx, dy] of [[-15, 0], [-17, -18], [-8, -9], [0, -22], [8, -9], [17, -18], [15, 0]]) ctx.lineTo(x + dx, y + dy);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = MARIGOLD;
  ctx.fill();
}

/** Someone who is out: a see-through arrow with a wavy tail. */
function drawGhost(s, p) {
  const { name, colour } = s.people[p.id];
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.translate(p.x, p.y);
  ctx.scale(big, big);
  ctx.beginPath();
  for (const [x, y] of [[0, 0], [0, 50], [8, 42], [16, 52], [24, 42], [33, 50], [36, 32]]) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = colour;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(8, 20, 5, 8);
  ctx.fillRect(18, 22, 5, 8);
  tag(p.id === s.me ? 'You (ghost)' : `${name} (ghost)`, clamp(18, 70 - p.x / big, (W - p.x) / big - 70), p.y > H - 84 * big ? -18 : 68, colour, 14);
  ctx.restore();
}

/** What a ghost can click to vote for. */
function drawVotes(view) {
  const choices = voteChoices(view);
  // Nobody can vote away the section with the last safe spot.
  const last = orderOf(view).at(-1);
  if (choices.length) {
    const r = CONFIG.sections[last];
    const flat = last === 'header' || last === 'footer';
    tag('This goes last', flat ? 1350 : r.x + r.w / 2, r.y + r.h / 2, '#5b6778', Math.min(24 * big, 34));
  }
  // Nor anything that would leave players stuck on an island.
  const stuck = choices.length ? orderOf(view).slice(view.removed).filter((id) => id !== last && !choices.includes(id)) : [];
  for (const id of stuck) {
    const r = CONFIG.sections[id];
    tag('Stays for now: the page would split in two', r.x + r.w / 2, r.y + r.h / 2, '#5b6778', Math.min(24 * big, r.w / 22));
  }
  if (choices.length < 2) return; // nothing to choose
  for (const id of choices) {
    const r = CONFIG.sections[id];
    const n = view.votes[id] ?? 0;
    ctx.setLineDash([18, 12]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = n ? ALARM : 'rgb(20 26 35 / 0.45)';
    ctx.strokeRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
    ctx.setLineDash([]);
    const label = n ? `${n} ${n === 1 ? 'vote' : 'votes'} to delete this next` : 'Click to delete this next';
    tag(wording(label), r.x + r.w / 2, r.y + r.h / 2, n ? ALARM : INK, Math.min(24 * big, r.w / 13));
  }
}

function drawSofas(ground, time) {
  ctx.save();
  ctx.beginPath();
  for (const r of ground) ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  for (const { x, y, w, h, speed } of sofas(time)) {
    box(ctx, x + 6, y + 10, w, h, 'rgb(0 0 0 / 0.22)', 24);
    box(ctx, x, y, w, h, '#c9412f', 24);
    box(ctx, x + 22, y + 22, w / 2 - 25, h - 34, '#f27a63', 14);
    box(ctx, x + w / 2 + 3, y + 22, w / 2 - 25, h - 34, '#f27a63', 14);
    text(ctx, speed > 0 ? '»' : '«', x + w / 2, y + 68, `800 54px ${HEAD}`, '#ffffff', 'center');
  }
  ctx.restore();
}

/** Where the cat is about to hit: the shadow tightens as the paw comes down. */
function drawPawShadow(paw, t) {
  const { warnMs, radius } = CONFIG.cat;
  const k = clamp(1 - (paw.ms - t * CONFIG.stepMs) / warnMs, 0, 1);
  ctx.globalAlpha = 0.15 + 0.25 * k;
  ctx.beginPath();
  ctx.arc(paw.x, paw.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.setLineDash([14, 10]);
  ring(paw.x, paw.y, radius, ALARM, 5);
  ctx.setLineDash([]);
  drawPaw(paw.x, paw.y - (calm.matches ? 0 : 260 * (1 - k)), 0.25 + 0.45 * k);
}

function drawPaw(x, y, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  box(ctx, -62, -330, 124, 330, '#f0933e', 60);
  const oval = (dx, dy, rx, ry, colour) => {
    ctx.beginPath();
    ctx.ellipse(dx, dy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  oval(0, 0, 88, 74, '#f7a24f');
  oval(0, 22, 36, 28, '#e0647a');
  for (const [dx, dy] of [[-52, -14], [-19, -36], [19, -36], [52, -14]]) oval(dx, dy, 15, 18, '#e0647a');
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
  } else if (type === 'spinner') {
    ctx.lineCap = 'round';
    ring(0, 0, 14, '#ffffff', 11);
    ring(0, 0, 14, '#c9b6ee', 6);
    ring(0, 0, 14, '#7a35e0', 6, -1.6, 1);
  } else if (type === 'blocker') {
    ctx.beginPath();
    for (const [dx, dy] of [[0, -20], [17, -13], [15, 7], [0, 20], [-15, 7], [-17, -13]]) ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.fillStyle = '#1779d1';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    text(ctx, 'AD', 0, 5, `800 14px ${BODY}`, '#ffffff', 'center');
    ctx.beginPath();
    ctx.moveTo(-11, 9); ctx.lineTo(11, -10);
    ctx.stroke();
  } else if (type === 'boost') {
    ctx.beginPath();
    for (const [dx, dy] of [[5, -20], [-13, 3], [-2, 3], [-6, 20], [13, -4], [2, -4]]) ctx.lineTo(dx, dy);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = MARIGOLD;
    ctx.fill();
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
  const size = Math.min(big, 1.6);
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.arc(0, 0, 31, 0, Math.PI * 2);
  ctx.fillStyle = MARIGOLD;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  drawIcon(k.type, 0, bob, 1);
  tag(WEAPONS[k.type], 0, k.y > H - 60 * size ? -46 : 47, INK, 14 * (big / size));
  ctx.restore();
}

const WINDOW_TEXT = [
  ['Congratulations!', 'You are visitor number 1,000,000 today'],
  ['Toolbar alert', 'You have 47 toolbars. Install 48?'],
  ['Newsletter', 'Leaving already? Take 11 emails'],
  ['Cookie notice', 'We value your privacy at £3.20'],
  ['System warning', 'Your mouse may be a real mouse'],
  ['Update ready', 'Restart now, or in 4 minutes'],
  ['Location', 'This page would like to know where you are'],
  ['Survey', 'How was your last survey?'],
  ['Low disk space', 'Delete something you love'],
];

/** A window drops in with a bounce the first moment it is seen. */
function drawLanding(s, w, me, now) {
  s.landed ??= {};
  const age = now - (s.landed[w.id] ??= now);
  const big = calm.matches ? 1 : 1 + 0.22 * (1 - clamp(age / 140, 0, 1)) - 0.05 * Math.sin(clamp((age - 140) / 120, 0, 1) * Math.PI);
  ctx.save();
  ctx.translate(w.x + w.w / 2, w.y + w.h / 2);
  ctx.scale(big, big);
  ctx.translate(-w.x - w.w / 2, -w.y - w.h / 2);
  drawWindow(s, w, me);
  ctx.restore();
}

function drawWindow(s, w, me) {
  const [title, message] = WINDOW_TEXT[(w.id + (s.look ?? 0) * 4) % WINDOW_TEXT.length]; // starts elsewhere each match
  const colour = s.people[w.owner]?.colour ?? INK;
  ctx.globalAlpha = 0.93;
  box(ctx, w.x + 6, w.y + 8, w.w, w.h, 'rgb(0 0 0 / 0.3)', 2);
  box(ctx, w.x, w.y, w.w, w.h, '#ffffff', 2);
  ctx.globalAlpha = 1;
  box(ctx, w.x, w.y, w.w, 32, colour, [2, 2, 0, 0]);
  text(ctx, title, w.x + 10, w.y + 21, `bold 14px ${BODY}`, '#ffffff');
  para(ctx, message, w.x + 14, w.y + 62, w.w - 28, 21, `15px ${BODY}`, INK);
  // Time left before the window goes away by itself.
  box(ctx, w.x, w.y + w.h - 6, w.w * clamp(w.ms / CONFIG.popup.landedMs, 0, 1), 6, colour, 3);
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.roundRect(w.x, w.y, w.w, w.h, 2);
  ctx.stroke();

  const x = closeButton(w);
  const reachable = me && !me.trapped && Math.hypot(x.x - me.x, x.y - me.y) <= CONFIG.popup.closeReach;
  box(ctx, x.x - 13, x.y - 13, 26, 26, ALARM, 1);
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
  if (phone.matches) { // nothing hovers on a touch screen: only show the reach
    if (me.weapon === 'scrollbar') return;
    ctx.setLineDash([10, 14]);
    ring(me.x, me.y, CONFIG[me.weapon].range, 'rgb(29 39 51 / 0.5)', 4);
    ctx.setLineDash([]);
  } else if (me.weapon === 'popup') {
    const { w, h, range } = CONFIG.popup;
    const d = Math.hypot(mouse.x - me.x, mouse.y - me.y);
    const k = d > range ? range / d : 1;
    const x = clamp(me.x + (mouse.x - me.x) * k - w / 2, 0, W - w);
    const y = clamp(me.y + (mouse.y - me.y) * k - h / 2, 0, H - h);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([6, 12]);
    ctx.beginPath();
    ctx.arc(me.x, me.y, range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (me.weapon === 'spinner') {
    ctx.setLineDash([6, 12]);
    ring(me.x, me.y, CONFIG.spinner.range, 'rgb(122 53 224 / 0.7)', 4);
    ctx.setLineDash([]);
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

const LASTS = { land: 350, close: 300, out: 900, scroll: 450, remove: 2000, pickup: 400, tap: 260, confetti: 9000, slow: 500, block: 500, closeCall: 700, swat: 450, erase: 700 };

function addEffect(s, e, now) {
  // Labels of players deleted side by side go one above the other.
  const row = e.type === 'out'
    ? effects.filter((o) => o.type === 'out' && now - o.start < 400 && Math.hypot(o.x - e.x, o.y - e.y) < 260).length : 0;
  effects.push({ ...e, row, start: now, colour: s.people[e.id]?.colour, name: s.people[e.id]?.name });
}

function effect(type, e, t) {
  ctx.save();
  EFFECTS[type]?.(e, t);
  ctx.restore();
}

function drawEffects(now, underPlayers) {
  effects = effects.filter((e) => now - e.start < LASTS[e.type]);
  for (const e of effects) {
    if ((e.type === 'remove') !== underPlayers) continue;
    effect(e.type, e, clamp((now - e.start) / LASTS[e.type], 0, 1));
  }
}

/** Cuts a section into uneven triangles, each falling a little later away from the storm side. */
function shardsOf(e) {
  if (e.shards) return e.shards;
  const cols = Math.max(2, Math.round(e.w / 120));
  const rows = Math.max(2, Math.round(e.h / 100));
  const corner = (c, r) => {
    const n = c * 31 + r * 17;
    const loose = (at, max) => (at === 0 || at === max ? 0 : 0.7);
    return [
      e.x + ((c + (noise(n) - 0.5) * loose(c, cols)) / cols) * e.w,
      e.y + ((r + (noise(n + 7) - 0.5) * loose(r, rows)) / rows) * e.h,
    ];
  };
  e.shards = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const [a, b, d, f] = [corner(c, r), corner(c + 1, r), corner(c + 1, r + 1), corner(c, r + 1)];
      const flip = noise(c * 5 + r * 3) < 0.5;
      for (const points of flip ? [[a, b, d], [a, d, f]] : [[a, b, f], [b, d, f]]) {
        const n = e.shards.length;
        const x = (points[0][0] + points[1][0] + points[2][0]) / 3;
        const y = (points[0][1] + points[1][1] + points[2][1]) / 3;
        const depth = e.section === 'sidebar' ? (e.x + e.w - x) / e.w : (e.y + e.h - y) / e.h;
        const xs = points.map((q) => q[0]);
        const ys = points.map((q) => q[1]);
        e.shards.push({
          x,
          y,
          points: points.map(([px, py]) => [px - x, py - y]),
          piece: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) },
          delay: depth * 0.32 + noise(n + 200) * 0.16,
          spin: (noise(n + 300) - 0.5) * 2.6,
          drift: (noise(n + 400) - 0.5) * 130,
        });
      }
    }
  }
  return e.shards;
}

function drawShard(shard, t) {
  const k = clamp((t - shard.delay) / 0.52, 0, 1);
  if (k === 1) return;
  const fall = k * k;
  const outline = (lift) => {
    ctx.beginPath();
    for (const [x, y] of shard.points) ctx.lineTo(x, y + lift);
    ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = 1 - fall * fall;
  ctx.translate(shard.x + shard.drift * fall, shard.y + 130 * fall);
  ctx.rotate(shard.spin * fall);
  ctx.scale(1 - 0.72 * fall, 1 - 0.72 * fall);
  outline(14); // the broken side of the slab
  ctx.fillStyle = '#4a5568';
  ctx.fill();
  outline(0);
  ctx.save();
  ctx.clip();
  drawPiece(shard.piece, -shard.x, -shard.y);
  ctx.restore();
  ctx.fillStyle = `rgb(20 8 50 / ${0.75 * k})`; // darker as it sinks
  ctx.fill();
  ctx.restore();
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
    const y = clamp(e.y - 14 - 30 * t - (e.row ?? 0) * 28, 24 + (e.row ?? 0) * 28, H - 10);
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
  remove(e, t) { // the ground shatters and the pieces sink into the storm
    if (calm.matches) {
      ctx.globalAlpha = 1 - t;
      drawPiece(e);
      ctx.globalAlpha = 1;
    } else {
      for (const shard of shardsOf(e)) drawShard(shard, t);
      for (let i = 0; i < 26; i++) { // dust thrown up along the break
        const k = clamp((t - noise(i) * 0.35) / 0.65, 0, 1);
        if (k === 0 || k === 1) continue;
        const x = e.x + noise(i + 30) * e.w;
        const y = e.y + noise(i + 60) * e.h - 70 * k;
        puff(SMOKE, x, y, 90 + 260 * k, 0.4 * Math.sin(k * Math.PI));
      }
      ctx.globalAlpha = clamp(1 - t * 5, 0, 1); // the crack of the break itself
      box(ctx, e.x, e.y, e.w, e.h, '#ffffff');
      ctx.globalAlpha = 1;
    }
    if (session?.cur.removed === 5 || demo?.cur.removed === 5) drawPiece(lastSpot((session ?? demo).cur)); // it stays
  },
  slow(e, t) {
    ctx.globalAlpha = 1 - t;
    ring(e.x, e.y, CONFIG.spinner.range * (calm.matches ? 1 : Math.sqrt(t)), '#7a35e0', 12);
  },
  block(e, t) {
    ctx.globalAlpha = 1 - t;
    ring(e.x + 12, e.y + 24, 40 + 50 * t, '#3aa7ff', 9);
    tag('Blocked!', clamp(e.x, 70, W - 70), Math.max(24, e.y - 24 - 26 * t), '#1779d1');
  },
  erase(e, t) { // the weapon breaks into pixels that drift off
    ctx.globalAlpha = 1 - t;
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4;
      const r = 12 + (i % 4) * 9 + (calm.matches ? 0 : 60 * t);
      box(ctx, e.x + Math.cos(angle) * r - 5, e.y + Math.sin(angle) * r - 5, 10, 10, i % 3 ? MARIGOLD : INK);
    }
    tag(`${e.name} erased it`, clamp(e.x, 110, W - 110), Math.max(24, e.y - 34 - 26 * t), e.colour);
  },
  closeCall(e, t) {
    ctx.globalAlpha = 1 - t;
    tag(`${e.name}: close call!`, clamp(e.x, 130, W - 130), Math.max(24, e.y - 24 - 34 * t), INK);
  },
  swat(e, t) {
    drawPaw(e.x, e.y - (calm.matches ? 0 : 420 * Math.max(0, t - 0.45)), 1 - t * t);
    ctx.globalAlpha = 1 - t;
    ring(e.x, e.y, CONFIG.cat.radius * (0.8 + 0.6 * t), '#ffffff', 10);
  },
  tap(e, t) {
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 5;
    ctx.strokeStyle = e.colour;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 8 + 26 * t, 0, Math.PI * 2);
    ctx.stroke();
  },
  confetti(e, t) {
    if (calm.matches) return;
    for (let i = 0; i < 140; i++) {
      const n = (i * 0.618) % 1;
      const y = -60 - ((i * 37) % 700) + t * 4200 * (0.6 + n * 0.5);
      if (y > H) continue;
      ctx.save();
      ctx.translate(((i * 173) % W) + 50 * Math.sin(t * 22 + i), y);
      ctx.rotate(t * 30 * (n - 0.5) + i);
      box(ctx, -8, -5, 16, 10, i % 3 ? COLOURS[i % COLOURS.length] : MARIGOLD, 1);
      ctx.restore();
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

// ------------------------------------------------------------ how-to scenes

// Each scene is 300 x 210 world px, loops, and is drawn with the game's own art.
const SCENE = { w: 300, h: 210, ms: 3600 };
const CAST = {
  me: null,
  people: { you: { name: 'You', colour: COLOURS[0] }, rival: { name: 'Rival', colour: COLOURS[1] } },
};
/** How far t is between two moments, eased, from 0 to 1. */
const during = (t, from, to) => {
  const k = clamp((t - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
};

function pointer(x, y, pressed = false) {
  if (pressed) {
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = COLOURS[0];
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLOURS[0];
  ctx.stroke();
}

const SCENES = {
  still: { grab: 0.35, trap: 0.75, close: 0.5, red: 0.45, scroll: 0.5 }, // for reduced motion
  grab(t, now) {
    const k = during(t, 0.1, 0.55);
    const me = { id: 'you', x: mix(20, 150, k), y: mix(140, 78, k), weapon: t > 0.55 ? 'popup' : null };
    if (t <= 0.55) drawPickup({ id: 0, type: 'popup', x: 155, y: 80 }, now);
    else if (t < 0.72) effect('pickup', { x: 155, y: 80, colour: COLOURS[0] }, (t - 0.55) / 0.17);
    drawArrow(CAST, me, now);
    pointer(mix(50, 155, during(t, 0.05, 0.35)), mix(130, 80, during(t, 0.05, 0.35)));
  },
  trap(t, now) {
    const w = { id: 1, owner: 'you', x: 72, y: 24, w: 220, h: 160 };
    const landed = t > 0.5;
    if (landed) drawWindow(CAST, { ...w, landed, ms: 2000 * (1 - during(t, 0.5, 1.4)) }, null);
    drawArrow(CAST, { id: 'rival', x: landed ? 170 : 150 + 20 * during(t, 0, 0.5), y: 96, trapped: landed }, now);
    drawArrow(CAST, { id: 'you', x: 14, y: 130, weapon: t < 0.3 ? 'popup' : null }, now);
    if (t > 0.3 && !landed) drawOutline(CAST, { ...w, landed });
    if (landed && t < 0.6) effect('land', { ...w, trapped: ['rival'] }, (t - 0.5) / 0.1);
    pointer(182, 104, t > 0.28 && t < 0.4);
  },
  close(t, now) {
    const w = { id: 1, owner: 'you', x: 8, y: 34, w: 220, h: 160, landed: true, ms: 2000 * (1 - 0.8 * t) };
    const x = closeButton(w);
    const k = during(t, 0.05, 0.45);
    const me = { id: 'you', x: mix(230, x.x + 6, k), y: mix(120, 78, k) };
    if (t < 0.6) {
      drawWindow(CAST, w, me);
      drawTarget(x, now);
      drawArrow(CAST, { id: 'rival', x: 80, y: 110, trapped: true }, now);
    } else if (t < 0.95) {
      effect('close', w, clamp((t - 0.6) / 0.12, 0, 1));
      effect('out', { x: 80, y: 110, colour: COLOURS[1], name: 'Rival' }, (t - 0.6) / 0.35);
    }
    drawArrow(CAST, me, now);
    pointer(x.x, x.y, t > 0.54 && t < 0.66);
  },
  red(t, now) {
    const gone = t > 0.62;
    if (gone) box(ctx, 150, 0, 150, 210, '#10151d');
    else {
      ctx.globalAlpha = 0.6 + 0.2 * Math.sin(now / 90);
      box(ctx, 150, 0, 150, 210, ALARM);
      ctx.globalAlpha = 1;
      text(ctx, String(3 - Math.floor(t / 0.21)), 225, 60, `800 48px ${HEAD}`, '#ffffff', 'center');
    }
    drawArrow(CAST, { id: 'you', x: mix(170, 24, during(t, 0.12, 0.5)), y: 60 }, now);
    if (!gone) drawArrow(CAST, { id: 'rival', x: 190, y: 120 }, now);
    else if (t < 0.95) effect('out', { x: 190, y: 120, colour: COLOURS[1], name: 'Rival' }, (t - 0.62) / 0.33);
  },
  scroll(t, now) {
    box(ctx, 0, 0, 300, 46, '#10151d');
    const y = 132 - 110 * during(t, 0.35, 0.75);
    if (y > 44) drawArrow(CAST, { id: 'rival', x: 180, y }, now);
    else if (t < 0.98) effect('out', { x: 150, y: 76, colour: COLOURS[1], name: 'Rival' }, clamp((t - 0.62) / 0.36, 0, 1));
    drawArrow(CAST, { id: 'you', x: 30, y: 130, weapon: t < 0.35 ? 'scrollbar' : null }, now);
    pointer(46, 84, t > 0.33 && t < 0.46);
  },
};

/** Hands back the pixels of the how-to scenes. Drawing them again sizes them again. */
function freeScenes() {
  for (const el of document.querySelectorAll('[data-scene]')) Object.assign(el, { width: 0, height: 0 });
  idleAt = 0;
}

function drawScenes(now) {
  const real = big;
  big = 1; // the scenes are close-ups already
  for (const el of document.querySelectorAll('[data-scene]')) {
    const wide = Math.round(el.clientWidth * Math.min(devicePixelRatio || 1, 1.5));
    const high = Math.round((wide * SCENE.h) / SCENE.w);
    if (el.width !== wide) Object.assign(el, { width: wide, height: high });
    const name = el.dataset.scene;
    const t = calm.matches ? SCENES.still[name] : (now % SCENE.ms) / SCENE.ms;
    const g = el.getContext('2d');
    g.setTransform(wide / SCENE.w, 0, 0, wide / SCENE.w, 0, 0);
    g.globalAlpha = 1;
    drawOn(g, () => {
      box(ctx, 0, 0, SCENE.w, SCENE.h, SURFACE);
      SCENES[name](t, now);
      ctx.globalAlpha = 1;
    });
  }
  big = real;
}

// The start screen's guide: the basics, or everything else.
$('more').addEventListener('click', () => {
  const more = $('rules').hidden;
  $('rules').hidden = !more;
  $('basics').hidden = more;
  $('more').textContent = more ? 'Back to the basics' : 'More rules';
  if (more) freeScenes();
});

// Like any bad pop-up, closing it only makes another one.
const REPLIES = ['Nice try', 'This one does not close', 'Now there are more of them', 'Trap somebody first', 'Are you sure you want to stay?'];
let tries = 0;
$('closeStart').addEventListener('click', () => {
  $('startTitle').textContent = REPLIES[tries++ % REPLIES.length];
  const copies = $('copies');
  if (copies.childElementCount < 9) copies.append(document.createElement('i'));
});

for (const el of document.querySelectorAll('[data-icon]')) {
  drawOn(el.getContext('2d'), () => drawIcon(el.dataset.icon, 34, 30, 1.35));
}
$('twists').replaceChildren(...SITES.map(({ name, twist }) => {
  const [head, ...rest] = twist.text.split(': ');
  const li = document.createElement('li');
  const title = document.createElement('h3');
  const about = document.createElement('p');
  title.textContent = `${name.join(' ')}: ${head.toLowerCase()}`;
  about.textContent = rest.join(': ').replace(/^./, (c) => c.toUpperCase());
  li.append(title, about);
  return li;
}));

// Every screen that can start a match has the same choice of bots.
for (const [i, group] of [...document.querySelectorAll('[data-levels]')].entries()) {
  for (const level of Object.keys(CONFIG.botLevels)) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    const name = document.createElement('span');
    Object.assign(radio, { type: 'radio', name: `level${i}`, value: level });
    radio.addEventListener('change', () => {
      saveLevel(level);
      if (online) sendOnline({ t: 'level', level });
      else showLevel(level, true);
    });
    name.textContent = level.replace(/^./, (c) => c.toUpperCase());
    label.append(radio, name);
    group.append(label);
  }
}

if (phone.matches) {
  document.body.classList.add('phone');
  for (const el of document.querySelectorAll('[data-touch]')) el.textContent = el.dataset.touch;
  const words = document.createTreeWalker(document.querySelector('.guide'), NodeFilter.SHOW_TEXT);
  while (words.nextNode()) words.currentNode.data = tapWords(words.currentNode.data);
  if (navigator.share) $('copy').textContent = 'Share link';
}

// Not on iPhones, where only videos can fill the screen.
if (phone.matches && document.fullscreenEnabled) {
  $('full').hidden = false;
  $('full').addEventListener('click', () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => {});
  });
}

function showSound() {
  $('sound').title = isMuted() ? 'Sound is off' : 'Sound is on';
  $('sound').setAttribute('aria-pressed', String(!isMuted()));
}
$('sound').addEventListener('click', () => {
  setMuted(!isMuted());
  showSound();
  sound('pickup');
});
showSound();
// Phones keep a page alive after switching apps or closing the tab view, and a room goes on without it.
document.addEventListener('visibilitychange', () => setAway(document.hidden));
addEventListener('pagehide', () => setAway(true));
addEventListener('pageshow', () => setAway(document.hidden));

let resizing = 0;
function refit() { // the picture stretches while dragging, and is redone after
  const wanted = fitStage();
  clearTimeout(resizing);
  resizing = setTimeout(sharpen, 150, wanted);
}
addEventListener('resize', refit);
new ResizeObserver(refit).observe($('stage')); // the bars above can change height too
sharpen(fitStage());
goHome();
const seat = linkedRoom() && sessionStorage.getItem(seatKey(linkedRoom()));
if (seat) enterRoom({ t: 'rejoin', room: linkedRoom(), token: seat }); // the page was reloaded
requestAnimationFrame(loop);

// A button pressed while this was still loading: index.html kept it.
const early = window.ready();
if (early && !online && !(early.id === 'playBots' && linkedRoom())) early.click();
