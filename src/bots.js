// Computer players. They see the game late, aim badly, and answer with the
// same { x, y, click } inputs that a human sends.

import {
  CONFIG, clamp, closeButton, contains, flashingSection, isTrapped, lastSpot, orderOf, pageRects, random,
} from './rules.js';

export const BOT_NAMES = ['Clickbert', 'Tabitha', 'Lagatha', 'Cookie', 'Captcha', 'Dot Matrix', 'Buffering', 'Alt Delete'];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** level is a key of CONFIG.botLevels. Anything else plays as normal. */
export function createBots(ids, seed, level = 'normal') {
  const changes = Object.hasOwn(CONFIG.botLevels, level) ? CONFIG.botLevels[level] : {};
  const bots = {
    skill: { ...CONFIG.bot, ...changes },
    rng: (seed ^ 0x5bd1e995) >>> 0,
    history: [],
    brains: {},
  };
  for (const id of ids) addBot(bots, id);
  return bots;
}

export function addBot(bots, id) {
  bots.brains[id] = {
    thinkAt: 0,
    goal: null,
    clickAt: 0, // no clicking before this time
    armedAt: null, // when the held weapon was first noticed
    roam: null,
    noticed: {}, // popup id -> whether this bot saw it coming
  };
}

export function removeBot(bots, id) {
  delete bots.brains[id];
}

/** Inputs for every living bot. Call once per step, before step(). */
export function botInputs(bots, state) {
  remember(bots, state);
  const inputs = {};
  for (const p of state.players) {
    const brain = bots.brains[p.id];
    if (brain && p.alive) inputs[p.id] = think(bots, brain, state, p);
  }
  return inputs;
}

function remember(bots, state) {
  bots.history.push({
    time: state.time,
    removed: state.removed,
    order: state.order,
    pickups: state.pickups.slice(),
    popups: state.popups.map((w) => ({ ...w })),
    players: state.players
      .filter((p) => p.alive)
      .map((p) => ({ id: p.id, x: p.x, y: p.y, trapped: isTrapped(state, p) })),
  });
  const oldest = state.time - bots.skill.reactionMs[1];
  while (bots.history.length > 1 && bots.history[1].time <= oldest) bots.history.shift();
}

/** The newest memory that is at least `age` ms old. */
function recall(bots, now, age) {
  let view = null;
  for (const h of bots.history) if (h.time <= now - age) view = h;
  return view;
}

const between = (bots, [lo, hi]) => lo + random(bots) * (hi - lo);

function wobble(bots, point, error) {
  const angle = random(bots) * Math.PI * 2;
  const r = random(bots) * error;
  return { x: point.x + Math.cos(angle) * r, y: point.y + Math.sin(angle) * r };
}

/** Nearest point inside any of the rects, kept `gap` px from their edges. */
function nearestIn(rects, point, gap = 0) {
  let best = point;
  let least = Infinity;
  for (const r of rects) {
    const gx = Math.min(gap, r.w / 2);
    const gy = Math.min(gap, r.h / 2);
    const spot = {
      x: clamp(point.x, r.x + gx, r.x + r.w - gx),
      y: clamp(point.y, r.y + gy, r.y + r.h - gy),
    };
    const d = dist(spot, point);
    if (d < least) [best, least] = [spot, d];
  }
  return best;
}

function safeGround(view) {
  const flashing = flashingSection(view);
  if (flashing && flashing === orderOf(view).at(-1)) return [lastSpot(view)];
  return pageRects(view).filter((r) => r.id !== flashing);
}

function think(bots, brain, state, me) {
  const now = state.time;
  if (!brain.goal) brain.goal = { x: me.x, y: me.y };
  if (!me.weapon) brain.armedAt = null;
  else brain.armedAt ??= now;

  let click = null;
  if (now >= brain.thinkAt) {
    brain.thinkAt = now + between(bots, bots.skill.thinkMs);
    const view = recall(bots, now, between(bots, bots.skill.reactionMs));
    if (view) click = decide(bots, brain, state, me, view);
  }
  if (click) brain.clickAt = now + bots.skill.clickGapMs;
  return { ...stride(bots, state, me, brain.goal), click };
}

/** A mouse position close enough ahead that the arrow moves at the bots' own pace. */
function stride(bots, state, me, goal) {
  const speed = CONFIG.maxSpeed * bots.skill.speed;
  // In low gravity an arrow's speed grows with its distance from the mouse.
  const reach = state.twist === 'gravity' ? speed / CONFIG.gravity.pull : (speed * CONFIG.stepMs) / 1000;
  const d = dist(me, goal);
  if (d <= reach) return { x: goal.x, y: goal.y };
  return { x: me.x + ((goal.x - me.x) / d) * reach, y: me.y + ((goal.y - me.y) / d) * reach };
}

/** Sets brain.goal and returns a click position or null. */
function decide(bots, brain, state, me, view) {
  const { edgeGap, reactionMs, closeRange } = bots.skill;
  const now = state.time;
  const safe = safeGround(view);
  if (!safe.length) return null;
  const go = (point) => { brain.goal = nearestIn(safe, point, edgeGap); };
  const canClick = now >= brain.clickAt && !isTrapped(state, me);
  const rivals = view.players.filter((p) => p.id !== me.id);

  const inDanger = !safe.some((r) => contains(r, me.x, me.y));
  const overhead = view.popups.find((w) => !w.landed && w.owner !== me.id && contains(w, me.x, me.y) && sees(bots, brain, w));
  const prize = view.popups
    .filter((w) => w.landed && dist(closeButton(w), me) < closeRange)
    .filter((w) => rivals.some((p) => w.trapped.includes(p.id) && contains(w, p.x, p.y)))
    .sort((a, b) => dist(closeButton(a), me) - dist(closeButton(b), me))[0];

  // Where to go: safety, then a kill, then a weapon, then a target.
  if (inDanger) go(me);
  else if (overhead) brain.goal = wayOut(overhead, me, safe);
  else if (prize) brain.goal = closeButton(prize);
  else roam(bots, brain, me, view, rivals, safe, go);

  if (!canClick) return null;
  if (prize && dist(closeButton(prize), me) <= CONFIG.popup.closeReach) {
    return wobble(bots, closeButton(prize), bots.skill.closeAimError);
  }
  const armed = brain.armedAt !== null && now - brain.armedAt >= reactionMs[0];
  if (!armed || prize) return null;
  if (me.weapon === 'popup') return aimPopup(bots, me, rivals);
  if (me.weapon === 'spinner') {
    const close = rivals.some((p) => dist(p, me) <= CONFIG.spinner.range * 0.5);
    return close ? { x: me.x, y: me.y } : null;
  }
  return aimScrollbar(bots, brain, me, view, rivals, now);
}

function sees(bots, brain, w) {
  brain.noticed[w.id] ??= random(bots) < bots.skill.dodgeChance;
  return brain.noticed[w.id];
}

/** Closest spot just outside a window that is still on safe ground. */
function wayOut(w, me, safe) {
  const gap = 20;
  const exits = [
    { x: w.x - gap, y: me.y },
    { x: w.x + w.w + gap, y: me.y },
    { x: me.x, y: w.y - gap },
    { x: me.x, y: w.y + w.h + gap },
  ].filter((e) => safe.some((r) => contains(r, e.x, e.y)));
  exits.sort((a, b) => dist(a, me) - dist(b, me));
  return exits[0] ?? nearestIn(safe, me);
}

function roam(bots, brain, me, view, rivals, safe, go) {
  const near = (list) => list.slice().sort((a, b) => dist(a, me) - dist(b, me))[0];
  if (!me.weapon) {
    const pickup = near(view.pickups.filter((k) => !(k.type === 'blocker' && me.shield) && safe.some((r) => contains(r, k.x, k.y))));
    if (pickup) {
      brain.goal = { x: pickup.x, y: pickup.y };
      return;
    }
  }
  const target = me.weapon === 'popup' || me.weapon === 'spinner' ? near(rivals) : null;
  if (target && dist(target, me) > CONFIG.popup.range * 0.8) {
    go(target);
    return;
  }
  // Nothing to chase: keep moving so as not to be an easy target.
  if (!brain.roam || dist(brain.roam, me) < 40 || random(bots) < 0.05) {
    const r = safe[Math.floor(random(bots) * safe.length)];
    brain.roam = { x: r.x + random(bots) * r.w, y: r.y + random(bots) * r.h };
  }
  go(brain.roam);
}

function aimPopup(bots, me, rivals) {
  const { range } = CONFIG.popup;
  const target = rivals
    .filter((p) => !p.trapped && dist(p, me) <= range)
    .sort((a, b) => dist(a, me) - dist(b, me))[0];
  if (!target) return null;
  return wobble(bots, target, bots.skill.aimError);
}

function aimScrollbar(bots, brain, me, view, rivals, now) {
  const rects = pageRects(view);
  const { push } = CONFIG.scrollbar;
  const falls = (dir) =>
    rivals.filter((p) => !rects.some((r) => contains(r, p.x, p.y + dir * push))).length;
  const up = falls(-1);
  const down = falls(1);
  if (up + down === 0 && now - brain.armedAt < bots.skill.scrollbarHoldMs) return null;
  return { x: me.x, y: me.y + (up >= down ? -100 : 100) };
}
