import test from 'node:test';
import assert from 'node:assert/strict';
import { closeButton, createGame, snapshot } from '../src/rules.js';
import { hint } from '../src/hints.js';
import { place, player } from './helpers.js';

const names = { a: 'Ann', b: 'Bob', c: 'Cy' };

/** The hint player a sees after the scene is arranged. */
function see(arrange = () => {}) {
  const s = createGame(1, ['a', 'b', 'c']);
  s.time = 10000;
  place(s, 'a', 300, 600);
  place(s, 'b', 900, 600);
  place(s, 'c', 300, 200);
  arrange(s);
  return hint(snapshot(s), 'a', (id) => names[id]);
}
const win = (x, y, landed, trapped = []) => ({ id: 1, owner: 'c', x, y, w: 220, h: 160, landed, ms: 300, trapped });

test('with nothing in hand, it says how to get a weapon', () => {
  assert.match(see().text, /weapon/i);
  assert.match(see((s) => s.pickups.push({ id: 1, type: 'popup', x: 9, y: 500 })).text, /yellow circle/i);
});

test('with a pop-up, it says to close in, then who to click', () => {
  assert.match(see((s) => { player(s, 'a').weapon = 'popup'; }).text, /closer/i);
  const near = see((s) => { player(s, 'a').weapon = 'popup'; place(s, 'b', 500, 600); });
  assert.match(near.text, /Bob/);
  assert.match(near.text, /click/i);
});

test('with a scrollbar, it explains both directions', () => {
  assert.match(see((s) => { player(s, 'a').weapon = 'scrollbar'; }).text, /above.*below/i);
});

test('a trapped rival comes before using a weapon, and says to click the window', () => {
  const far = see((s) => { player(s, 'a').weapon = 'popup'; s.popups.push(win(800, 520, true, ['b'])); });
  assert.equal(far.tone, 'act');
  assert.match(far.text, /Bob.*Click the window/);
  const near = see((s) => {
    s.popups.push(win(800, 520, true, ['b']));
    const x = closeButton(s.popups[0]);
    place(s, 'a', x.x + 50, x.y);
  });
  assert.match(near.text, /Bob.*Click the window/);
});

test('danger comes before chances, and each danger has its own advice', () => {
  const rival = win(800, 520, true, ['b']);
  const under = see((s) => s.popups.push(rival, win(250, 560, false)));
  assert.equal(under.tone, 'danger');
  assert.match(under.text, /dashed/i);
  const trapped = see((s) => s.popups.push(rival, win(250, 560, true, ['a'])));
  assert.equal(trapped.tone, 'danger');
  assert.match(trapped.text, /trapped/i);
  const red = see((s) => { s.time = 26000; place(s, 'a', 300, 950); s.popups.push(rival); });
  assert.equal(red.tone, 'danger');
  assert.match(red.text, /up/i);
  assert.notEqual(see((s) => { s.time = 26000; }).tone, 'danger');
});

test('when the header goes, only the search bar counts as safe', () => {
  const at = (x) => see((s) => { s.time = 146000; s.removed = 4; place(s, 'a', x, 60); });
  assert.match(at(100).text, /search bar/i);
  assert.equal(at(100).tone, 'danger');
  assert.notEqual(at(700).tone, 'danger');
});

test('a player who is out is told how it happened', () => {
  const out = (cause, by) => see((s) => Object.assign(player(s, 'a'), { alive: false, outCause: cause, outBy: by })).text;
  assert.match(out('deleted', 'b'), /Bob/);
  assert.match(out('pushed', 'c'), /Cy/);
  assert.match(out('removed', null), /page/);
});

test('once the match is over, it stops giving orders', () => {
  assert.match(see((s) => { s.over = true; s.winner = 'a'; }).text, /you win/i);
  assert.match(see((s) => { s.over = true; s.winner = 'b'; player(s, 'a').alive = false; }).text, /Bob wins/);
  assert.match(see((s) => { s.over = true; s.draw = true; player(s, 'a').alive = false; }).text, /draw/i);
});

test('a player is not warned about their own window', () => {
  const mine = see((s) => s.popups.push({ ...win(250, 560, false), owner: 'a' }));
  assert.notEqual(mine.tone, 'danger');
});

test('someone who is out is told what a ghost can do', () => {
  const text = see((s) => Object.assign(player(s, 'a'), { alive: false, outCause: 'swatted' })).text;
  assert.match(text, /cat/i);
  assert.match(text, /ghost.*erase.*vote/i);
  assert.match(text, /You came \d(st|nd|rd|th)\./);
});

test('the way out of a doomed section fits what is left of the page', () => {
  const s = (order, removed, x, y) => see((g) => { g.order = order; g.removed = removed; g.time = (removed + 1) * 30000 - 2000; place(g, 'a', x, y); });
  assert.match(s(['hero', 'article', 'sidebar', 'footer', 'header'], 1, 900, 600).text, /right/i);
  assert.match(s(['footer', 'article', 'sidebar', 'hero', 'header'], 2, 1200, 160).text, /up|left/i);
});

test('each new weapon has its own advice, and the opening seconds explain the twist', () => {
  assert.match(see((s) => { player(s, 'a').weapon = 'spinner'; }).text, /closer/i);
  assert.match(see((s) => { player(s, 'a').weapon = 'spinner'; place(s, 'b', 400, 600); }).text, /slow/i);
  assert.match(see((s) => { s.twist = 'sofas'; s.time = 1000; }).text, /sofa/i);
});

test('a ghost is only asked to vote when there is something to choose', () => {
  const ghost = (removed) => see((s) => {
    Object.assign(player(s, 'a'), { alive: false, outCause: 'removed' });
    s.removed = removed;
    s.time = removed * 30000 + 1000;
  }).text;
  assert.match(ghost(1), /vote it off/);
  assert.match(ghost(2), /only the article can go next/i); // the main photo joins it to the header
  assert.doesNotMatch(ghost(2), /vote/);
  assert.doesNotMatch(ghost(4), /vote/);
});
