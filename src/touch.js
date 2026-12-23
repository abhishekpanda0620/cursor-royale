// Playing with fingers: what a drag, a tap and a small screen mean. No DOM.

import { CONFIG, clamp, closeButton, contains } from './rules.js';

export const TOUCH = {
  tapMs: 250, // a touch shorter than this, that hardly moves, is a tap
  tapMove: 14, // screen px
  holdMs: 140, // resting this long without moving also steers
  lift: 30, // screen px the arrow stays above the fingertip, so it can be seen
  snap: 32, // screen px, how near a tap must be to count as a hit
};
const SNAP = 85; // world px, the least a tap may be off and still hit

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Fingers are blunt: moves a tap onto the X or the rival it was meant for. */
export function snapTap(view, meId, at, reach = SNAP) {
  const near = Math.max(SNAP, reach);
  const me = view.players.find((p) => p.id === meId);
  if (!me?.alive) return at;
  const rivals = view.players.filter((p) => p.alive && p.id !== meId);
  const x = view.popups
    .filter((w) => w.landed && rivals.some((p) => p.trapped && contains(w, p.x, p.y)))
    .map(closeButton)
    .filter((c) => dist(c, me) <= CONFIG.popup.closeReach && dist(c, at) <= near)
    .sort((a, b) => dist(a, at) - dist(b, at))[0];
  if (x) return x;
  if (me.weapon !== 'popup') return at;
  const rival = rivals
    .filter((p) => dist(p, at) <= near)
    .sort((a, b) => dist(a, at) - dist(b, at))[0];
  return rival ? { x: rival.x, y: rival.y } : at;
}

/** How far above a finger at y the arrow goes. Nothing at the bottom edge, so all of the page is in reach. */
export function liftFor(y, bottom) {
  return TOUCH.lift * clamp((bottom - y) / (TOUCH.lift * 2), 0, 1);
}

export const tapWords = (words) => words
  .replace(/\bClick(s?)\b/g, 'Tap$1')
  .replace(/\bclick(s?)\b/g, 'tap$1');
