import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, nameList, readStats, record, titleFor, standings } from '../src/stats.js';

const match = (more) => ({ won: false, kills: 0, scrolled: 0, closeCalls: 0, survivedMs: 60000, cause: 'deleted', ...more });

test('wins, streaks, knockouts and the longest survival add up', () => {
  let s = record(EMPTY, match({ won: true, kills: 2, survivedMs: 90000, cause: null }));
  s = record(s, match({ won: true, kills: 1, survivedMs: 70000, cause: null }));
  assert.deepEqual(s, { matches: 2, wins: 2, streak: 2, bestStreak: 2, bestMs: 90000, kills: 3 });
  s = record(s, match());
  assert.equal(s.streak, 0);
  assert.equal(s.bestStreak, 2);
  assert.equal(EMPTY.matches, 0);
});

test('damaged saved stats are replaced, not trusted', () => {
  for (const bad of [null, '', '{', '[]', '"x"', '{"wins":-3,"matches":"9","bestMs":1e999}']) {
    assert.deepEqual(readStats(bad), EMPTY);
  }
  assert.equal(readStats(JSON.stringify({ ...EMPTY, wins: 4 })).wins, 4);
});

test('a title fits what the player did', () => {
  assert.equal(titleFor(match({ kills: 3 })), 'Pop-up Menace');
  assert.equal(titleFor(match({ kills: 1, scrolled: 1 })), 'Scroll Lord');
  assert.equal(titleFor(match({ won: true, cause: null })), 'Innocent Bystander');
  assert.equal(titleFor(match({ cause: 'swatted' })), 'Cat Toy');
  assert.ok(titleFor(match()).length > 0);
});

test('the ranking goes by how long each player lasted, and ties share the better place', () => {
  const rows = standings([
    { id: 'a', outAt: 30000 }, { id: 'b', outAt: null }, { id: 'c', outAt: 60000 }, { id: 'd', outAt: 60000 },
  ], 90000);
  assert.deepEqual(rows.map((r) => [r.id, r.place, r.lastedMs]), [
    ['b', 1, 90000], ['c', 2, 60000], ['d', 2, 60000], ['a', 4, 30000],
  ]);
});

test('time spent as a ghost does not improve a place', () => {
  const out = { id: 'a', outAt: 30000 };
  const rival = { id: 'b', outAt: 40000 };
  const plain = standings([out, rival], 90000);
  const haunting = standings([{ ...out, ghost: true }, rival], 90000);
  assert.deepEqual(haunting.map((r) => [r.id, r.place]), plain.map((r) => [r.id, r.place]));
  assert.equal(haunting[1].lastedMs, 30000);
});

test('everyone deleted at once is named', () => {
  assert.equal(nameList(['Tabitha']), 'Tabitha');
  assert.equal(nameList(['Tabitha', 'Cookie']), 'Tabitha and Cookie');
  assert.equal(nameList(['Tabitha', 'Cookie', 'Captcha']), 'Tabitha, Cookie and Captcha');
});
