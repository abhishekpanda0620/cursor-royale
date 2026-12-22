// All game logic. Shared by the browser and the server, so nothing here may
// touch the DOM, the network, the wall clock or Math.random.

export const CONFIG = {
  stepMs: 50,
  world: { w: 1600, h: 1000 },
  maxSpeed: 600, // px per second

  sections: {
    header: { x: 0, y: 0, w: 1600, h: 120 },
    hero: { x: 0, y: 120, w: 1100, h: 330 },
    article: { x: 0, y: 450, w: 1100, h: 430 },
    sidebar: { x: 1100, y: 120, w: 500, h: 760 },
    footer: { x: 0, y: 880, w: 1600, h: 120 },
  },
  searchBar: { x: 500, y: 20, w: 600, h: 80 },
  removalOrder: ['footer', 'sidebar', 'article', 'hero', 'header'],
  removalIntervalMs: 30000,
  flashMs: 5000,
  barShrinkStartMs: 180000,
  barShrinkMs: 20000,

  firstPickupMs: 1000,
  pickupIntervalMs: 6000,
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

  bot: {
    reactionMs: [250, 500], // how old the picture is that a bot acts on
    thinkMs: [100, 300], // time between decisions
    aimError: 120, // px, furthest a pop-up lands from where the bot meant
    closeAimError: 34, // px, the same for clicking an X
    clickGapMs: 250,
    dodgeChance: 0.7, // chance of noticing an outline overhead
    closeRange: 450, // how far a bot will run for an occupied window
    scrollbarHoldMs: 9000, // then use it even without a sure hit
    edgeGap: 45, // px bots like to keep from the edge of safe ground
  },

  match: { fillTo: 6, maxName: 16 }, // bots fill empty places up to fillTo

  net: { // online rooms, used by server.js
    maxPlayers: 8,
    maxMessageBytes: 256,
    messagesPerSecond: 40,
    rejoinMs: 10000,
    emptyRoomMs: 60000,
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

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const contains = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const project = (r, x, y) => ({ x: clamp(x, r.x, r.x + r.w), y: clamp(y, r.y, r.y + r.h) });

export function createGame(seed, playerIds) {
  const state = {
    rng: seed >>> 0,
    time: 0,
    removed: 0, // how many entries of CONFIG.removalOrder are gone
    players: [],
    pickups: [], // { id, type, x, y }
    pickupTimer: CONFIG.firstPickupMs,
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
      weapon: null, // 'popup', 'scrollbar' or null
      push: 0, // px of scroll still to come, negative is up
      pushing: false, // moved by a scroll in the latest step
      pushedBy: null,
      outAt: null,
      outBy: null,
      outCause: null,
    };
  });
  return state;
}

/** The parts of the page that still exist, as { id, x, y, w, h }. */
export function pageRects(state) {
  const { sections, removalOrder, searchBar, barShrinkStartMs, barShrinkMs } = CONFIG;
  if (state.removed < removalOrder.length) {
    return removalOrder.slice(state.removed).map((id) => ({ id, ...sections[id] }));
  }
  const left = 1 - clamp((state.time - barShrinkStartMs) / barShrinkMs, 0, 1);
  if (left === 0) return [];
  const w = searchBar.w * left;
  return [{ id: 'searchBar', ...searchBar, x: searchBar.x + (searchBar.w - w) / 2, w }];
}

/** The section about to be removed, during its warning, or null. */
export function flashingSection(state) {
  const id = CONFIG.removalOrder[state.removed];
  const left = (state.removed + 1) * CONFIG.removalIntervalMs - state.time;
  return id && left <= CONFIG.flashMs ? id : null;
}

export function isOnPage(state, x, y) {
  return pageRects(state).some((r) => contains(r, x, y));
}

function walk(state, p, input, dtMs) {
  const ok = Number.isFinite(input?.x) && Number.isFinite(input?.y);
  const dx = ok ? input.x - p.x : 0;
  const dy = ok ? input.y - p.y : 0;
  const reach = (CONFIG.maxSpeed * dtMs) / 1000;
  const dist = Math.hypot(dx, dy);
  const k = dist > reach ? reach / dist : 1;
  const goal = k === 1 && ok ? { x: input.x, y: input.y } : { x: p.x + dx * k, y: p.y + dy * k };

  const rects = pageRects(state);
  if (rects.some((r) => contains(r, goal.x, goal.y))) {
    Object.assign(p, goal);
    return;
  }
  // Off the page: slide along the edge of a section the player stands on. If
  // the search bar just narrowed past them, its edge carries them inward.
  const under = rects.filter((r) => contains(r, p.x, p.y));
  let best = null;
  for (const r of under.length ? under : rects) {
    const spot = project(r, goal.x, goal.y);
    const miss = Math.hypot(spot.x - goal.x, spot.y - goal.y);
    const travel = Math.hypot(spot.x - p.x, spot.y - p.y);
    if (travel <= reach + 1e-9 && (!best || miss < best.miss)) best = { ...spot, miss };
  }
  if (best) Object.assign(p, { x: best.x, y: best.y });
}

function removeSections(state) {
  const { removalOrder, removalIntervalMs, sections } = CONFIG;
  while (
    state.removed < removalOrder.length &&
    state.time >= (state.removed + 1) * removalIntervalMs
  ) {
    const id = removalOrder[state.removed++];
    state.events.push({ type: 'remove', section: id, ...sections[id] });
    for (const p of state.players) {
      if (p.alive && !isOnPage(state, p.x, p.y)) eliminate(state, p, 'removed');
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
    if (p.pushing) eliminate(state, p, 'pushed', p.pushedBy);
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
  if (p.weapon === 'popup') {
    p.weapon = null;
    placePopup(state, p, at);
  } else if (p.weapon === 'scrollbar') {
    p.weapon = null;
    useScrollbar(state, p, at);
  }
}

function updatePopups(state, dtMs) {
  for (const w of state.popups) {
    w.ms -= dtMs;
    if (w.landed || w.ms > 0) continue;
    w.landed = true;
    w.ms = CONFIG.popup.landedMs;
    w.trapped = state.players
      .filter((p) => p.alive && contains(w, p.x, p.y))
      .map((p) => p.id);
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

function updatePickups(state, dtMs) {
  state.pickups = state.pickups.filter((k) => {
    if (!isOnPage(state, k.x, k.y)) return false;
    let taker = null;
    let nearest = CONFIG.pickupRadius;
    for (const p of state.players) {
      if (!p.alive || p.weapon || isTrapped(state, p)) continue;
      const d = Math.hypot(p.x - k.x, p.y - k.y);
      if (d <= nearest) [taker, nearest] = [p, d];
    }
    if (!taker) return true;
    taker.weapon = k.type;
    state.events.push({ type: 'pickup', id: taker.id, weapon: k.type, x: k.x, y: k.y });
    return false;
  });

  state.pickupTimer -= dtMs;
  if (state.pickupTimer > 0) return;
  state.pickupTimer += CONFIG.pickupIntervalMs;
  if (state.pickups.length >= CONFIG.maxPickups || !pageRects(state).length) return;
  const { startMs, stopMs } = CONFIG.scrollbar;
  const scrollbar =
    random(state) >= CONFIG.popupChance && state.time >= startMs && state.time < stopMs;
  state.pickups.push({
    id: state.nextId++,
    type: scrollbar ? 'scrollbar' : 'popup',
    ...randomSpot(state),
  });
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
  removeSections(state);
  dropScrollbars(state);
  for (const p of state.players) {
    if (!p.alive) continue;
    p.pushing = p.push !== 0;
    if (p.pushing) scroll(p, dtMs);
    else if (!isTrapped(state, p)) walk(state, p, inputs[p.id], dtMs);
  }
  checkFooting(state);
  updatePopups(state, dtMs); // before clicks, so a new outline gets its full 0.4 s
  for (const p of state.players) {
    const at = inputs[p.id]?.click;
    if (p.alive && at) handleClick(state, p, at);
  }
  updatePickups(state, dtMs);
  checkWinner(state);
  return state;
}

/** Everything a screen needs to draw this moment. Safe to send to clients. */
export function snapshot(state) {
  const round = (n) => Math.round(n * 10) / 10;
  return {
    time: state.time,
    removed: state.removed,
    over: state.over,
    winner: state.winner,
    draw: state.draw,
    players: state.players.map((p) => ({
      id: p.id,
      x: round(p.x),
      y: round(p.y),
      alive: p.alive,
      weapon: p.weapon,
      trapped: p.alive && isTrapped(state, p),
      outAt: p.outAt,
      outBy: p.outBy,
      outCause: p.outCause,
    })),
    pickups: state.pickups.map((k) => ({ ...k, x: round(k.x), y: round(k.y) })),
    popups: state.popups.map(({ trapped, ...w }) => ({ ...w, x: round(w.x), y: round(w.y) })),
    events: state.events,
  };
}
