import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, readStats, record, titleFor } from '../src/stats.js';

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
