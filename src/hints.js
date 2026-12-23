// The one-line advice under the toolbar: the most useful thing to know now.

import { CONFIG, clamp, closeButton, contains, flashingSection, lastSpot, orderOf, pageRects, touch, voteChoices } from './rules.js';
import { ORDINAL, standings } from './stats.js';
import { SITES } from './sites.js';

const NAMES = { footer: 'footer', sidebar: 'sidebar', article: 'article', hero: 'main photo', header: 'header' };
const AWAY = { footer: 'up', sidebar: 'left', article: 'up', hero: 'up', header: 'down' }; // the usual way out

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** What to do about a section that is going, from where the player stands. */
function leave(view, id, me) {
  if (id === orderOf(view).at(-1)) return `The ${NAMES[id]} is about to be deleted. Get inside the ${id === 'header' ? 'search bar' : 'yellow frame'}!`;
  const safe = pageRects(view).filter((r) => r.id !== id && touch(r, CONFIG.sections[id]));
  let way = AWAY[id];
  const usual = safe.some((r) => (way === 'left'
    ? r.x < me.x && me.y >= r.y && me.y <= r.y + r.h
    : (way === 'up' ? r.y < me.y : r.y > me.y) && me.x >= r.x && me.x <= r.x + r.w));
  if (!usual && safe.length) {
    const [step] = safe
      .map((r) => ({ x: clamp(me.x, r.x, r.x + r.w) - me.x, y: clamp(me.y, r.y, r.y + r.h) - me.y }))
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    if (Math.abs(step.x) > Math.abs(step.y)) way = step.x < 0 ? 'left' : 'right';
    else way = step.y < 0 ? 'up' : 'down';
  }
  return `The ${NAMES[id]} is about to be deleted. Go ${way}!`;
}

function howOut(me, nameOf) {
  if (me.outCause === 'deleted') return `${nameOf(me.outBy)} deleted you.`;
  if (me.outCause === 'pushed') return `${nameOf(me.outBy)} scrolled you off the page.`;
  if (me.outCause === 'swatted') return 'The cat swatted you off the page.';
  return 'You went down with the page.';
}

/** The landed window holding a rival, whose X is nearest. Used for the hint and the highlight. */
export function bestTarget(view, me) {
  const rivals = view.players.filter((p) => p.trapped && p.id !== me.id);
  return view.popups
    .filter((w) => w.landed)
    .map((w) => ({ window: w, x: closeButton(w), rival: rivals.find((p) => contains(w, p.x, p.y)) }))
    .filter((t) => t.rival)
    .sort((a, b) => dist(a.x, me) - dist(b.x, me))[0] ?? null;
}

/** tone is 'danger', 'act' (a chance to take right now) or 'info'. */
export function hint(view, meId, nameOf) {
  const me = view.players.find((p) => p.id === meId);
  const say = (tone, text) => ({ tone, text });
  if (view.over) {
    if (view.draw) return say('info', 'Match over. It is a draw.');
    return say('info', view.winner === meId ? 'Match over. You win!' : `Match over. ${nameOf(view.winner)} wins.`);
  }
  if (!me.alive) {
    const { place } = standings(view.players, view.time).find((p) => p.id === meId);
    const choices = voteChoices(view);
    const left = orderOf(view).length - view.removed;
    let next = ' Vote between warnings.';
    if (choices.length > 1) next = ' Click a section to vote it off.';
    else if (choices.length) next = ` Only the ${NAMES[choices[0]]} can go next.`;
    else if (left < 3) next = ''; // nothing left to vote on
    return say('info', `${howOut(me, nameOf)} You came ${ORDINAL[place]}. Ghosts erase a weapon by touch${view.eraseMs > 0 ? ` in ${Math.ceil(view.eraseMs / 1000)}` : ''}.${next}`);
  }

  // Dangers first.
  if (me.trapped) return say('danger', 'You are trapped! It lets go after 2 seconds, unless a rival clicks the red X.');
  const flashing = flashingSection(view);
  const inLastSpot = flashing === orderOf(view).at(-1) && contains(lastSpot(view), me.x, me.y);
  if (flashing && contains(CONFIG.sections[flashing], me.x, me.y) && !inLastSpot) {
    return say('danger', leave(view, flashing, me));
  }
  if (view.popups.some((w) => !w.landed && w.owner !== meId && contains(w, me.x, me.y))) {
    return say('danger', 'A window is about to land on you. Get out of the dashed box!');
  }

  if (view.paw && dist(view.paw, me) <= CONFIG.cat.radius) {
    return say('danger', 'The cat is about to swat you. Get out from under its paw!');
  }

  // Then chances.
  const target = bestTarget(view, me);
  if (target) {
    const name = nameOf(target.rival.id);
    if (dist(target.x, me) <= CONFIG.popup.closeReach) return say('act', `Click the red X now to delete ${name}!`);
    return say('act', `${name} is trapped. Run to the red X and click it!`);
  }
  if (me.weapon === 'popup') {
    const near = view.players
      .filter((p) => p.alive && p.id !== meId && dist(p, me) <= CONFIG.popup.range)
      .sort((a, b) => dist(a, me) - dist(b, me))[0];
    return near
      ? say('act', `Click on ${nameOf(near.id)} to drop your pop-up there.`)
      : say('info', 'You have a pop-up. Get closer to a rival, then click on them.');
  }
  if (me.weapon === 'spinner') {
    const near = view.players.some((p) => p.alive && p.id !== meId && dist(p, me) <= CONFIG.spinner.range);
    return near
      ? say('act', 'Click anywhere to slow down every rival inside your circle.')
      : say('info', 'You have a loading spinner. Get closer to a rival, then click to slow them down.');
  }
  if (me.weapon === 'scrollbar') {
    return say('act', 'Click above your arrow to shove everyone else up, or below it to shove them down.');
  }
  const twist = SITES.find((x) => x.twist.id === view.twist)?.twist;
  if (twist && view.time < 6000) return say('info', twist.text);
  if (view.pickups.length) return say('info', 'Run over a yellow circle to pick up a weapon.');
  return say('info', 'No weapons on the page right now. Keep moving until a yellow circle appears.');
}
