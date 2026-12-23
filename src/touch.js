// Playing with fingers: what a drag, a tap and a small screen mean. No DOM.

import { CONFIG, clamp, closeButton, contains } from './rules.js';

export const TOUCH = {
  tapMs: 250, // a touch shorter than this, that hardly moves, is a tap
  tapMove: 14, // screen px
  holdMs: 140, // resting this long without moving also steers
  lift: 30, // screen px the arrow stays above the fingertip, so it can be seen
  snap: 32, // screen px, how near a tap must be to count as a hit
  edge: 12, // screen px, how far beside a window a tap still counts as on it
  magnet: 22, // screen px, how near a finger must be to steer onto a weapon or an X
};
const SNAP = 85; // world px, the least a tap may be off and still hit

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const nearest = (points, to) => points.sort((a, b) => dist(a, to) - dist(b, to))[0];
const byId = (view, id) => view.players.find((p) => p.id === id);

/** Every window that would delete somebody else if it closed. */
const prizes = (view, meId) => view.popups
  .filter((w) => w.landed && view.players.some((p) => p.id !== meId && p.alive && p.trapped && contains(w, p.x, p.y)));

const openXs = (view, meId) => prizes(view, meId).map(closeButton);

/**
 * The window worth closing that one of these points is on, or within `margin` of, or null.
 * An X is too small for a finger, so all of the window counts.
 */
export function windowAt(view, meId, points, margin = 0) {
  const me = byId(view, meId);
  if (!me?.alive || me.trapped) return null;
  const near = prizes(view, meId).filter((w) => {
    const wide = { x: w.x - margin, y: w.y - margin, w: w.w + 2 * margin, h: w.h + 2 * margin };
    return points.some((p) => contains(wide, p.x, p.y));
  });
  const middle = (w) => ({ x: w.x + w.w / 2, y: w.y + w.h / 2 });
  return near.sort((a, b) => dist(middle(a), points[0]) - dist(middle(b), points[0]))[0] ?? null;
}

/** Fingers are blunt: moves a tap onto the X or the rival it was meant for. */
export function snapTap(view, meId, at, reach = SNAP) {
  const near = Math.max(SNAP, reach);
  const me = byId(view, meId);
  if (!me?.alive) return at;
  const x = nearest(openXs(view, meId)
    .filter((c) => dist(c, me) <= CONFIG.popup.closeReach && dist(c, at) <= near), at);
  if (x) return x;
  if (me.weapon !== 'popup') return at;
  const rival = nearest(view.players.filter((p) => p.alive && p.id !== meId && dist(p, at) <= near), at);
  return rival ? { x: rival.x, y: rival.y } : at;
}

/** Steers onto the X or the weapon a finger is almost on. */
export function magnet(view, meId, at, reach) {
  const me = byId(view, meId);
  if (!me?.alive) return at;
  const close = (points) => nearest(points.filter((c) => dist(c, at) <= reach), at);
  const goal = close(openXs(view, meId))
    ?? close(view.pickups.filter((k) => (k.type === 'blocker' ? !me.shield : !me.weapon)));
  return goal ? { x: goal.x, y: goal.y } : at;
}

/** The X to close right now, without waiting for a click, or null. `only` is the id of the one window that counts. */
export function xInReach(view, meId, only = null) {
  const me = byId(view, meId);
  if (!me?.alive || me.trapped) return null;
  // A little less than the real reach, because online the arrow has moved on since.
  const open = only === null ? view : { ...view, popups: view.popups.filter((w) => w.id === only) };
  return nearest(openXs(open, meId).filter((c) => dist(c, me) <= CONFIG.popup.closeReach * 0.85), me) ?? null;
}

/** What the attack button would do: who it hits, and where to click for it. */
export function aim(view, meId) {
  const me = byId(view, meId);
  const weapon = me?.alive ? me.weapon : null;
  const rivals = view.players.filter((p) => p.alive && p.id !== meId);
  const inRange = weapon === 'popup' || weapon === 'spinner'
    ? rivals.filter((p) => dist(p, me) <= CONFIG[weapon].range) : [];
  if (weapon === 'spinner') return { weapon, ids: inRange.map((p) => p.id), at: inRange.length ? { x: me.x, y: me.y } : null };
  const rival = nearest(inRange.filter((p) => !p.trapped), me);
  return { weapon, ids: rival ? [rival.id] : [], at: rival ? { x: rival.x, y: rival.y } : null };
}

/** How far above a finger at y the arrow goes. Nothing at the bottom edge, so all of the page is in reach. */
export function liftFor(y, bottom) {
  return TOUCH.lift * clamp((bottom - y) / (TOUCH.lift * 2), 0, 1);
}

export const tapWords = (words) => words
  .replace(/\bClick(s?)\b/g, 'Tap$1')
  .replace(/\bclick(s?)\b/g, 'tap$1');
