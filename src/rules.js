// All game logic. Shared by the browser and the server, so nothing here may
// touch the DOM, the network, the wall clock or Math.random.

export const CONFIG = {
  stepMs: 50,
  world: { w: 1600, h: 1000 },
  maxSpeed: 1400, // px per second

  sections: {
    header: { x: 0, y: 0, w: 1600, h: 120 },
    hero: { x: 0, y: 120, w: 1100, h: 330 },
    article: { x: 0, y: 450, w: 1100, h: 430 },
    sidebar: { x: 1100, y: 120, w: 500, h: 760 },
    footer: { x: 0, y: 880, w: 1600, h: 120 },
  },
  searchBar: { x: 500, y: 20, w: 600, h: 80 },
  lastSpots: { // what survives of the section that goes last; in the header it is the search bar
    hero: { x: 250, y: 260, w: 600, h: 80 },
    article: { x: 250, y: 625, w: 600, h: 80 },
    sidebar: { x: 1130, y: 450, w: 440, h: 100 },
    footer: { x: 500, y: 900, w: 600, h: 80 },
  },
  removalOrder: ['footer', 'sidebar', 'article', 'hero', 'header'],
  removalIntervalMs: 30000,
  flashMs: 5000,
  barShrinkStartMs: 180000,
  barShrinkMs: 20000,

  firstPickupMs: 1000,
  pickupIntervalMs: 5000,
  maxPickups: 6,
  pickupRadius: 32,
  pickupMargin: 30, // keep pickups this far inside a section
  popupChance: 0.85, // otherwise a pickup is a scrollbar

  popup: {
    w: 220,
    h: 160,
    range: 300,
    outlineMs: 400,
    landedMs: 2000,
    closeInset: 16, // centre of the X, from the top right corner
    closeHit: 18, // how near the X a click must be
    closeReach: 60, // how near the X the arrow must be
  },
  scrollbar: { push: 150, pushMs: 400, startMs: 15000, stopMs: 120000 },
  spinner: { range: 300, slow: 0.4, slowMs: 3000 }, // slow is a share of normal speed
  blocker: { lastsMs: 10000 }, // gone after this, or after the first window it stops
  extraMix: { popup: 0.62, blocker: 0.13, spinner: 0.13 }, // the rest are scrollbars

  closeCall: {
    windowMs: 200, // out from under an outline this shortly before it lands
    sectionMs: 400, // off a section this shortly before it goes
    boost: 1.35,
    boostMs: 1500,
  },
  ghost: { eraseEveryMs: 10000 }, // shared by all ghosts, so the living still get weapons

  // One of these per website, see SITES. A game without a twist has none of them.
  syrup: {
    slow: 0.5,
    puddles: [
      { x: 330, y: 660, r: 130 }, { x: 860, y: 290, r: 105 },
      { x: 1350, y: 520, r: 135 }, { x: 760, y: 900, r: 90 },
    ],
  },
  sofas: { w: 250, h: 100, lanes: [{ y: 240, speed: 260 }, { y: 640, speed: -260 }] },
  gravity: { pull: 6, driftMs: 130 }, // how hard arrows home in, how slowly they turn
  cat: { startMs: 6000, everyMs: 5000, warnMs: 900, radius: 115, stopMs: 120000 },
  news: { everyMs: 15000, count: 3 },

  bot: {
    speed: 0.32, // share of maxSpeed that bots use
    reactionMs: [250, 500], // how old the picture is that a bot acts on
    thinkMs: [120, 340], // time between decisions
    aimError: 125, // px, furthest a pop-up lands from where the bot meant
    closeAimError: 36, // px, the same for clicking an X
    clickGapMs: 500,
    dodgeChance: 0.25, // chance of noticing an outline overhead
    closeRange: 320, // how far a bot will run for an occupied window
    scrollbarHoldMs: 9000, // then use it even without a sure hit
    edgeGap: 45, // px bots like to keep from the edge of safe ground
  },

  // What each level changes in the numbers above, which are the normal level.
  botLevels: {
    easy: {
      speed: 0.26, reactionMs: [400, 500], thinkMs: [250, 550], aimError: 160,
      closeAimError: 55, clickGapMs: 900, dodgeChance: 0.1, closeRange: 230,
    },
    normal: {},
    hard: {
      speed: 0.385, reactionMs: [250, 350], thinkMs: [80, 200], aimError: 80,
      closeAimError: 24, clickGapMs: 350, dodgeChance: 0.6, closeRange: 420,
    },
  },

  match: { fillTo: 6, maxName: 16, rounds: 5 }, // bots fill empty places up to fillTo

  net: { // online rooms, used by server.js
    maxPlayers: 8,
    maxMessageBytes: 256,
    messagesPerSecond: 40,
    rejoinMs: 10000,
    emptyRoomMs: 60000,
    maxRooms: 60,
    roomsPerAddress: 10, // an office or a school can share one address
    maxClients: 500,
    clientsPerAddress: 40,
  },
};

/** Seeded generator (mulberry32). Advances holder.rng and returns 0 <= n < 1. */
export function random(holder) {
  holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Letters and digits of a room code, without the ones that look alike (0 and O, 1 and I). */
export const CODE_LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;

/** The room code in what somebody typed or pasted, which may be the whole link, or null. */
export function readCode(typed) {
  if (typeof typed !== 'string') return null;
  const code = (typed.match(/[?&]room=([^&#]*)/)?.[1] ?? typed).replace(/[\s-]/g, '').toUpperCase();
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c)) ? code : null;
}

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const contains = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const project = (r, x, y) => ({ x: clamp(x, r.x, r.x + r.w), y: clamp(y, r.y, r.y + r.h) });

/**
 * twist is the id of a website's special rule. extras adds the ad blocker and
 * the loading spinner to the weapons that appear. shuffle picks a random order
 * for the sections to go in, and so a random last safe spot.
 */
export function createGame(seed, playerIds, { twist = null, extras = false, shuffle = false } = {}) {
  const state = {
    twist,
    extras,
    order: [...CONFIG.removalOrder], // ghosts can change it by voting
    votes: {}, // ghost id -> section
    settled: null, // the removal whose vote has been counted
    paw: null, // where the cat is about to swat: { x, y, ms }
    pawTimer: 0,
    rng: seed >>> 0,
    time: 0,
    removed: 0, // how many entries of order are gone
    players: [],
    pickups: [], // { id, type, x, y }
    pickupTimer: CONFIG.firstPickupMs,
    eraseMs: 0, // until a ghost can erase a weapon again
    next: null, // the kind of weapon that drops when the timer ends
    popups: [], // { id, owner, x, y, w, h, landed, ms, trapped }
    nextId: 1,
    events: [], // what happened in the latest step, for effects and messages
    over: false,
    winner: null,
    draw: false,
  };
  const { w, h } = CONFIG.world;
  const turn = random(state) * Math.PI * 2;
  state.players = playerIds.map((id, i) => {
    const angle = turn + (i / playerIds.length) * Math.PI * 2;
    return {
      id,
      x: w / 2 + Math.cos(angle) * w * 0.3,
      y: h / 2 + Math.sin(angle) * h * 0.3,
      alive: true,
      weapon: null, // 'popup', 'scrollbar', 'spinner' or null
      shield: false, // has an ad blocker
      shieldMs: 0, // how much longer it lasts
      slowMs: 0,
      boostMs: 0,
      vx: 0, // px per second, only used in low gravity
      vy: 0,
      doomedAt: null, // when they last stood on a section that was about to go
      ghost: false, // out, but still flying about
      push: 0, // px of scroll still to come, negative is up
      pushing: false, // moved by a scroll in the latest step
      pushedBy: null,
      outAt: null,
      outBy: null,
      outCause: null,
    };
  });
  if (shuffle) state.order = shuffledOrder(state);
  return state;
}

/** Sections in the order they go. */
export const orderOf = (state) => state.order ?? CONFIG.removalOrder;

/** The part of the last section that outlives it. */
export function lastSpot(state) {
  const id = orderOf(state).at(-1);
  return id === 'header' ? CONFIG.searchBar : CONFIG.lastSpots[id];
}

/** The parts of the page that still exist, as { id, x, y, w, h }. */
export function pageRects(state) {
  const { sections, barShrinkStartMs, barShrinkMs } = CONFIG;
  const order = orderOf(state);
  if (state.removed < order.length) {
    return order.slice(state.removed).map((id) => ({ id, ...sections[id] }));
  }
  const left = 1 - clamp((state.time - barShrinkStartMs) / barShrinkMs, 0, 1);
  if (left === 0) return [];
  const spot = lastSpot(state);
  const w = spot.w * left;
  return [{ id: 'searchBar', ...spot, x: spot.x + (spot.w - w) / 2, w }];
}

/** The section about to be removed, during its warning, or null. */
export function flashingSection(state) {
  const id = orderOf(state)[state.removed];
  const left = (state.removed + 1) * CONFIG.removalIntervalMs - state.time;
  return id && left <= CONFIG.flashMs ? id : null;
}

export function isOnPage(state, x, y) {
  return pageRects(state).some((r) => contains(r, x, y));
}

// ------------------------------------------------------------------ voting

export function touch(a, b) {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return (x === 0 && y > 0) || (y === 0 && x > 0);
}

/** Whether every one of these sections can be reached from the first. */
function inOnePiece(ids) {
  const reached = [ids[0]];
  for (const a of reached) {
    for (const b of ids) {
      if (!reached.includes(b) && touch(CONFIG.sections[a], CONFIG.sections[b])) reached.push(b);
    }
  }
  return reached.length === ids.length;
}

/** Sections that may go next. Never the one with the last safe spot, and never one that splits the page. */
function removable(rest, last) {
  return rest.filter((id) => id !== last && inOnePiece(rest.filter((x) => x !== id)));
}

/** What ghosts can vote for right now. */
export function voteChoices(state) {
  const order = orderOf(state);
  return flashingSection(state) ? [] : removable(order.slice(state.removed), order.at(-1));
}

function shuffledOrder(state) {
  let rest = Object.keys(CONFIG.sections);
  const pick = (from) => from[Math.floor(random(state) * from.length)];
  const last = pick(rest);
  const order = [];
  while (rest.length > 1) {
    const next = pick(removable(rest, last));
    order.push(next);
    rest = rest.filter((id) => id !== next);
  }
  return [...order, last];
}

/** The order with id moved up to be next, and the rest kept free of splits. */
export function reorder(order, removed, id) {
  const next = [...order.slice(0, removed), id];
  let rest = order.slice(removed).filter((x) => x !== id);
  while (rest.length) {
    const pick = removable(rest, order.at(-1))[0] ?? rest[0];
    next.push(pick);
    rest = rest.filter((x) => x !== pick);
  }
  return next;
}

/** Counts the votes at the moment the warning starts, so the warning is always right. */
function countVotes(state) {
  if (state.settled === state.removed) return;
  const planned = state.order[state.removed];
  const left = (state.removed + 1) * CONFIG.removalIntervalMs - state.time;
  if (!planned || left > CONFIG.flashMs) return;
  state.settled = state.removed;
  const votes = tally(state);
  state.votes = {};
  if (!Object.keys(votes).length) return;
  const most = Math.max(...Object.values(votes));
  const section = state.order.find((id) => votes[id] === most); // a tie goes to the earliest
  state.order = reorder(state.order, state.removed, section);
  state.events.push({ type: 'voted', section });
}

function tally(state) {
  const count = {};
  for (const id of Object.values(state.votes)) count[id] = (count[id] ?? 0) + 1;
  return count;
}

// ---------------------------------------------------------------- movement

/** Where the shop's sofas are. They depend only on the time, so every screen agrees. */
export function sofas(time) {
  const { w, h, lanes } = CONFIG.sofas;
  const loop = CONFIG.world.w + w;
  return lanes.map(({ y, speed }) => {
    const gone = ((Math.abs(speed) * time) / 1000) % loop;
    return { x: speed > 0 ? gone - w : CONFIG.world.w - gone, y, w, h, speed };
  });
}

/** Share of the normal top speed this player has where they stand. */
function pace(state, p) {
  let k = 1;
  if (p.slowMs > 0) k *= CONFIG.spinner.slow;
  if (p.boostMs > 0) k *= CONFIG.closeCall.boost;
  const sticky = state.twist === 'syrup'
    && CONFIG.syrup.puddles.some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= c.r);
  return sticky ? k * CONFIG.syrup.slow : k;
}

/** Low gravity: the mouse pulls on the arrow, which takes a while to turn. */
function drift(p, dx, dy, top, dtMs) {
  const { pull, driftMs } = CONFIG.gravity;
  const dist = Math.hypot(dx, dy);
  const k = dist ? Math.min(top, dist * pull) / dist : 0;
  const turn = 1 - Math.exp(-dtMs / driftMs);
  p.vx += (dx * k - p.vx) * turn;
  p.vy += (dy * k - p.vy) * turn;
  return { x: p.x + (p.vx * dtMs) / 1000, y: p.y + (p.vy * dtMs) / 1000 };
}

function walk(state, p, input, dtMs) {
  const ok = Number.isFinite(input?.x) && Number.isFinite(input?.y);
  const dx = ok ? input.x - p.x : 0;
  const dy = ok ? input.y - p.y : 0;
  const top = CONFIG.maxSpeed * pace(state, p);
  let reach = (top * dtMs) / 1000;
  const dist = Math.hypot(dx, dy);
  const k = dist > reach ? reach / dist : 1;
  let goal = k === 1 && ok ? { x: input.x, y: input.y } : { x: p.x + dx * k, y: p.y + dy * k };
  if (state.twist === 'gravity') {
    goal = drift(p, dx, dy, top, dtMs);
    reach = Math.max(reach, Math.hypot(goal.x - p.x, goal.y - p.y));
  } else if (state.twist === 'sofas') {
    const under = sofas(state.time).find((r) => contains(r, p.x, p.y));
    const carry = under ? (under.speed * dtMs) / 1000 : 0;
    goal = { x: goal.x + carry, y: goal.y };
    reach += Math.abs(carry);
  }

  const was = { x: p.x, y: p.y };
  const rects = pageRects(state);
  if (rects.some((r) => contains(r, goal.x, goal.y))) {
    Object.assign(p, goal);
    return;
  }
  // Off the page: slide along the edge of a section the player stands on. If
  // the last spot just narrowed past them, its edge carries them inward.
  const under = rects.filter((r) => contains(r, p.x, p.y));
  let best = null;
  for (const r of under.length ? under : rects) {
    const spot = project(r, goal.x, goal.y);
    const miss = Math.hypot(spot.x - goal.x, spot.y - goal.y);
    const travel = Math.hypot(spot.x - p.x, spot.y - p.y);
    if (travel <= reach + 1e-9 && (!best || miss < best.miss)) best = { ...spot, miss };
  }
  if (best) Object.assign(p, { x: best.x, y: best.y });
  // An edge stops a drifting arrow in the direction it blocks.
  if (p.x !== goal.x) p.vx = ((p.x - was.x) * 1000) / dtMs;
  if (p.y !== goal.y) p.vy = ((p.y - was.y) * 1000) / dtMs;
}

function fly(p, input, dtMs) {
  const reach = (CONFIG.maxSpeed * dtMs) / 1000;
  const dist = Math.hypot(input.x - p.x, input.y - p.y);
  const k = dist > reach ? reach / dist : 1;
  p.x = clamp(p.x + (input.x - p.x) * k, 0, CONFIG.world.w);
  p.y = clamp(p.y + (input.y - p.y) * k, 0, CONFIG.world.h);
}

/** Players who are out fly anywhere, erase weapons by touch and vote. */
function haunt(state, p, input, dtMs) {
  p.ghost = Number.isFinite(input?.x) && Number.isFinite(input?.y);
  if (!p.ghost) return;
  fly(p, input, dtMs);
  const touched = state.eraseMs > 0 ? null
    : state.pickups.find((k) => Math.hypot(k.x - p.x, k.y - p.y) <= CONFIG.pickupRadius);
  if (touched) {
    state.pickups = state.pickups.filter((k) => k !== touched);
    state.eraseMs = CONFIG.ghost.eraseEveryMs;
    state.events.push({ type: 'erase', id: p.id, x: touched.x, y: touched.y });
  }
  const at = input.click;
  if (!at) return;
  const pick = voteChoices(state).find((id) => contains(CONFIG.sections[id], at.x, at.y));
  if (pick) state.votes[p.id] = pick;
}

// ----------------------------------------------------------------- dangers

function closeCall(state, p, how) {
  p.boostMs = CONFIG.closeCall.boostMs;
  state.events.push({ type: 'closeCall', id: p.id, how, x: p.x, y: p.y });
}

/** Remembers who stands on a section that is about to go. */
function noteDoomed(state) {
  const id = flashingSection(state);
  if (!id) return;
  const safe = id === orderOf(state).at(-1) ? [lastSpot(state)] : pageRects(state).filter((r) => r.id !== id);
  for (const p of state.players) {
    if (p.alive && !safe.some((r) => contains(r, p.x, p.y))) p.doomedAt = state.time;
  }
}

function removeSections(state) {
  const { removalIntervalMs, sections } = CONFIG;
  while (
    state.removed < state.order.length &&
    state.time >= (state.removed + 1) * removalIntervalMs
  ) {
    const id = state.order[state.removed++];
    state.events.push({ type: 'remove', section: id, ...sections[id] });
    for (const p of state.players) {
      if (!p.alive) continue;
      if (!isOnPage(state, p.x, p.y)) eliminate(state, p, 'removed');
      else if (p.doomedAt !== null && state.time - p.doomedAt <= CONFIG.closeCall.sectionMs) {
        closeCall(state, p, 'section');
      }
      p.doomedAt = null;
    }
  }
}

/** Move a player by a scroll in progress. They have no control until it ends. */
function scroll(p, dtMs) {
  const { push, pushMs } = CONFIG.scrollbar;
  const most = (push / pushMs) * dtMs;
  const dy = clamp(p.push, -most, most);
  p.y += dy;
  p.push -= dy;
}

/** The cat picks a spot near someone, shows its paw there, then shoves whoever is under it. */
function updateCat(state, dtMs) {
  const { startMs, stopMs, everyMs, warnMs, radius } = CONFIG.cat;
  if (state.paw) {
    state.paw.ms -= dtMs;
    if (state.paw.ms > 0) return;
    const { x, y } = state.paw;
    const hit = state.players.filter((p) => p.alive && Math.hypot(p.x - x, p.y - y) <= radius);
    for (const p of hit) {
      p.push += (p.y < y ? -1 : 1) * CONFIG.scrollbar.push;
      p.pushedBy = 'cat';
    }
    state.events.push({ type: 'swat', x, y, ids: hit.map((p) => p.id) });
    state.paw = null;
    state.pawTimer = everyMs;
    return;
  }
  if (state.time < startMs || state.time >= stopMs) return;
  state.pawTimer -= dtMs;
  if (state.pawTimer > 0) return;
  const alive = state.players.filter((p) => p.alive);
  if (!alive.length) return;
  const near = alive[Math.floor(random(state) * alive.length)];
  state.paw = {
    x: clamp(near.x + (random(state) - 0.5) * 160, 0, CONFIG.world.w),
    y: clamp(near.y + (random(state) - 0.5) * 160, 0, CONFIG.world.h),
    ms: warnMs,
  };
}

function useSpinner(state, p) {
  const { range, slowMs } = CONFIG.spinner;
  const hit = state.players.filter(
    (v) => v !== p && v.alive && Math.hypot(v.x - p.x, v.y - p.y) <= range,
  );
  if (!hit.length) return; // nobody near: keep it
  p.weapon = null;
  for (const v of hit) v.slowMs = slowMs;
  state.events.push({ type: 'slow', id: p.id, ids: hit.map((v) => v.id), x: p.x, y: p.y });
}

function useScrollbar(state, p, at) {
  const dir = at.y < p.y ? -1 : 1;
  for (const v of state.players) {
    if (v === p || !v.alive) continue;
    v.push += dir * CONFIG.scrollbar.push;
    v.pushedBy = p.id;
  }
  state.events.push({ type: 'scroll', id: p.id, dir });
}

function dropScrollbars(state) {
  if (state.time < CONFIG.scrollbar.stopMs) return;
  for (const p of state.players) if (p.weapon === 'scrollbar') p.weapon = null;
  state.pickups = state.pickups.filter((k) => k.type !== 'scrollbar');
}

function checkFooting(state) {
  for (const p of state.players) {
    if (!p.alive || isOnPage(state, p.x, p.y)) continue;
    if (p.pushing && p.pushedBy === 'cat') eliminate(state, p, 'swatted');
    else if (p.pushing) eliminate(state, p, 'pushed', p.pushedBy);
    else eliminate(state, p, 'removed');
  }
}

/** Centre of a window's X. */
export function closeButton(w) {
  return { x: w.x + w.w - CONFIG.popup.closeInset, y: w.y + CONFIG.popup.closeInset };
}

/** Held by a landed window, and still underneath it. */
export function isTrapped(state, p) {
  return state.popups.some((w) => holds(w, p));
}

const holds = (w, p) => w.landed && w.trapped.includes(p.id) && contains(w, p.x, p.y);

function eliminate(state, p, cause, by = null) {
  p.alive = false;
  p.weapon = null;
  p.outAt = state.time;
  p.outBy = by;
  p.outCause = cause;
  state.events.push({ type: 'out', id: p.id, cause, by, x: p.x, y: p.y });
}

function placePopup(state, p, at) {
  const { w, h, range, outlineMs } = CONFIG.popup;
  const dist = Math.hypot(at.x - p.x, at.y - p.y);
  const k = dist > range ? range / dist : 1;
  const cx = p.x + (at.x - p.x) * k;
  const cy = p.y + (at.y - p.y) * k;
  state.popups.push({
    id: state.nextId++,
    owner: p.id,
    x: clamp(cx - w / 2, 0, CONFIG.world.w - w),
    y: clamp(cy - h / 2, 0, CONFIG.world.h - h),
    w,
    h,
    landed: false,
    ms: outlineMs,
    trapped: [],
    near: {}, // who was under the outline, and when last
  });
}

function closePopup(state, p, popup) {
  state.popups = state.popups.filter((w) => w !== popup);
  const inside = state.players.filter((v) => v.alive && holds(popup, v));
  state.events.push({ type: 'close', id: p.id, x: popup.x, y: popup.y, w: popup.w, h: popup.h });
  for (const v of inside) eliminate(state, v, 'deleted', p.id);
}

function handleClick(state, p, at) {
  if (!Number.isFinite(at?.x) || !Number.isFinite(at?.y)) return;
  if (isTrapped(state, p)) return;
  const { closeHit, closeReach } = CONFIG.popup;
  const aimed = state.popups.filter((w) => {
    const x = closeButton(w);
    return w.landed && Math.hypot(x.x - at.x, x.y - at.y) <= closeHit;
  });
  if (aimed.length) {
    // A click on an X never fires a weapon, even when the X is out of reach.
    const popup = aimed.find((w) => {
      const x = closeButton(w);
      return Math.hypot(x.x - p.x, x.y - p.y) <= closeReach;
    });
    if (popup) closePopup(state, p, popup);
    return;
  }
  if (at.close) return; // meant for an X that has just gone, not for the weapon
  if (p.weapon === 'popup') {
    p.weapon = null;
    placePopup(state, p, at);
  } else if (p.weapon === 'scrollbar') {
    p.weapon = null;
    useScrollbar(state, p, at);
  } else if (p.weapon === 'spinner') {
    useSpinner(state, p);
  }
}

function updatePopups(state, dtMs) {
  for (const w of state.popups) {
    w.ms -= dtMs;
    if (w.landed) continue;
    const rivals = state.players.filter((p) => p.alive && p.id !== w.owner);
    const under = rivals.filter((p) => contains(w, p.x, p.y));
    if (w.ms > 0) {
      w.near ??= {};
      for (const p of under) w.near[p.id] = state.time;
      continue;
    }
    w.landed = true;
    w.ms = CONFIG.popup.landedMs;
    w.trapped = under.filter((p) => !p.shield).map((p) => p.id);
    for (const p of under) {
      if (!p.shield) continue;
      p.shield = false;
      p.shieldMs = 0;
      state.events.push({ type: 'block', id: p.id, x: p.x, y: p.y });
    }
    for (const p of rivals) {
      const last = w.near?.[p.id] ?? -Infinity;
      if (!under.includes(p) && state.time - last <= CONFIG.closeCall.windowMs) closeCall(state, p, 'window');
    }
    state.events.push({ type: 'land', trapped: w.trapped, x: w.x, y: w.y, w: w.w, h: w.h });
  }
  state.popups = state.popups.filter((w) => w.ms > 0);
}

/** A random spot on the remaining page, each section weighted by its area. */
function randomSpot(state) {
  const rects = pageRects(state);
  let n = random(state) * rects.reduce((sum, r) => sum + r.w * r.h, 0);
  const r = rects.find((q) => (n -= q.w * q.h) < 0) ?? rects[rects.length - 1];
  const mx = Math.min(CONFIG.pickupMargin, r.w / 2);
  const my = Math.min(CONFIG.pickupMargin, r.h / 2);
  return {
    x: r.x + mx + random(state) * (r.w - 2 * mx),
    y: r.y + my + random(state) * (r.h - 2 * my),
  };
}

const scrollbarsAt = (time) => time >= CONFIG.scrollbar.startMs && time < CONFIG.scrollbar.stopMs;

function randomWeapon(state, at = state.time) {
  const roll = random(state);
  let type = 'scrollbar';
  if (state.extras) {
    let upTo = 0;
    for (const [name, share] of Object.entries(CONFIG.extraMix)) {
      upTo += share;
      if (roll < upTo) {
        type = name;
        break;
      }
    }
  } else if (roll < CONFIG.popupChance) type = 'popup';
  return type === 'scrollbar' && !scrollbarsAt(at) ? 'popup' : type;
}

function newPickup(state, type = randomWeapon(state)) {
  state.pickups.push({ id: state.nextId++, type, ...randomSpot(state) });
}

/** Picks the kind of the next drop ahead of time, so that the top bar can name it. */
function planDrop(state) {
  if (!Number.isFinite(state.pickupTimer)) return;
  const at = state.time + Math.max(0, state.pickupTimer);
  state.next ??= randomWeapon(state, at);
  if (state.next === 'scrollbar' && !scrollbarsAt(at)) state.next = 'popup';
}

/** The news site's twist: several weapons at once, at fixed times. */
function dropNews(state) {
  const { everyMs, count } = CONFIG.news;
  if (state.time % everyMs !== 0 || !pageRects(state).length) return;
  if (state.pickups.length >= CONFIG.maxPickups) return;
  for (let i = 0; i < count; i++) newPickup(state);
  state.events.push({ type: 'drop' });
}

function updatePickups(state, dtMs) {
  state.pickups = state.pickups.filter((k) => {
    if (!isOnPage(state, k.x, k.y)) return false;
    let taker = null;
    let nearest = CONFIG.pickupRadius;
    for (const p of state.players) {
      if (!p.alive || isTrapped(state, p)) continue;
      if (k.type === 'blocker' ? p.shield : p.weapon) continue; // no room for it
      const d = Math.hypot(p.x - k.x, p.y - k.y);
      if (d <= nearest) [taker, nearest] = [p, d];
    }
    if (!taker) return true;
    if (k.type === 'blocker') Object.assign(taker, { shield: true, shieldMs: CONFIG.blocker.lastsMs });
    else taker.weapon = k.type;
    state.events.push({ type: 'pickup', id: taker.id, weapon: k.type, x: k.x, y: k.y });
    return false;
  });

  state.pickupTimer -= dtMs;
  planDrop(state);
  if (state.pickupTimer > 0) return;
  state.pickupTimer += CONFIG.pickupIntervalMs;
  if (state.pickups.length >= CONFIG.maxPickups || !pageRects(state).length) return;
  newPickup(state, state.next);
  state.next = null;
  planDrop(state);
}

function checkWinner(state) {
  const alive = state.players.filter((p) => p.alive);
  if (alive.length > 1) return;
  state.over = true;
  state.winner = alive[0]?.id ?? null;
  state.draw = alive.length === 0;
}

/**
 * Advance the game by dtMs, changing state in place.
 * inputs: { [playerId]: { x, y, click?: { x, y } } } with the real mouse
 * position and, if the player clicked since the last step, where.
 */
export function step(state, inputs, dtMs) {
  state.events = [];
  if (state.over) return state;
  state.time += dtMs;
  state.eraseMs = Math.max(0, state.eraseMs - dtMs);
  countVotes(state);
  removeSections(state);
  dropScrollbars(state);
  noteDoomed(state);
  for (const p of state.players) {
    if (!p.alive) {
      haunt(state, p, inputs[p.id], dtMs);
      continue;
    }
    p.pushing = p.push !== 0;
    if (p.pushing) scroll(p, dtMs);
    else if (!isTrapped(state, p)) walk(state, p, inputs[p.id], dtMs);
    p.slowMs = Math.max(0, p.slowMs - dtMs);
    if (p.shieldMs > 0) {
      p.shieldMs = Math.max(0, p.shieldMs - dtMs);
      if (!p.shieldMs) p.shield = false;
    }
    p.boostMs = Math.max(0, p.boostMs - dtMs);
  }
  checkFooting(state);
  if (state.twist === 'cat') updateCat(state, dtMs);
  if (state.twist === 'news') dropNews(state);
  updatePopups(state, dtMs); // before clicks, so a new outline gets its full 0.4 s
  for (const p of state.players) {
    const at = inputs[p.id]?.click;
    if (p.alive && at) handleClick(state, p, at);
  }
  updatePickups(state, dtMs);
  checkWinner(state);
  return state;
}

/** Where a snapshot's player will be ms from now, so a screen can draw without delay. */
export function predict(view, id, input, ms) {
  const p = { ...view.players.find((q) => q.id === id) };
  travel({ ...view, time: view.time + ms }, p, input, ms);
  return { x: p.x, y: p.y };
}

/** Moves one player of a snapshot as a step would, changing p. view.time is the end of the move. */
export function travel(view, p, input, ms) {
  if (ms <= 0) return;
  if (!p.alive) fly(p, input, ms);
  else if (p.push) scroll(p, ms);
  else if (!p.trapped) walk(view, p, input, ms);
}

/** Everything a screen needs to draw this moment. Safe to send to clients. */
export function snapshot(state) {
  const round = (n) => Math.round(n * 10) / 10;
  return {
    time: state.time,
    removed: state.removed,
    order: state.order,
    votes: tally(state),
    twist: state.twist,
    paw: state.paw && { ...state.paw },
    over: state.over,
    winner: state.winner,
    draw: state.draw,
    players: state.players.map((p) => ({
      id: p.id,
      x: round(p.x),
      y: round(p.y),
      alive: p.alive,
      weapon: p.weapon,
      shield: p.shield,
      shieldMs: p.shieldMs,
      slowMs: p.slowMs,
      boostMs: p.boostMs,
      vx: round(p.vx),
      vy: round(p.vy),
      ghost: p.ghost,
      push: p.push,
      trapped: p.alive && isTrapped(state, p),
      outAt: p.outAt,
      outBy: p.outBy,
      outCause: p.outCause,
    })),
    pickups: state.pickups.map((k) => ({ ...k, x: round(k.x), y: round(k.y) })),
    eraseMs: state.eraseMs,
    next: state.next, // the kind only: where and when stay secret
    popups: state.popups.map(({ trapped, near, ...w }) => ({ ...w, x: round(w.x), y: round(w.y) })),
    events: state.events,
  };
}
