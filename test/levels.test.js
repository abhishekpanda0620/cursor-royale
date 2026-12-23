import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createGame, step } from '../src/rules.js';
import { botInputs, createBots } from '../src/bots.js';
import { host, is, join, start } from './online-helpers.js';

const LEVELS = ['easy', 'normal', 'hard'];
const RIVALS = ['b1', 'b2', 'b3', 'b4', 'b5'];

/** One normal bot in the player's place, against five of the given level. */
function match(seed, level) {
  const s = createGame(seed, ['me', ...RIVALS], { extras: true });
  const me = createBots(['me'], seed + 999);
  const rivals = createBots(RIVALS, seed, level);
  while (!s.over && s.time <= 201000) step(s, { ...botInputs(rivals, s), ...botInputs(me, s) }, CONFIG.stepMs);
  return s;
}

test('the same player wins most against easy bots and least against hard ones', () => {
  const [easy, normal, hard] = LEVELS.map((level) => {
    let wins = 0;
    for (let seed = 1; seed <= 120; seed++) wins += match(seed, level).winner === 'me';
    return wins;
  });
  assert.ok(easy > normal && normal > hard, `won ${easy}, ${normal}, ${hard} of 120`);
});

test('matches end in time and replay exactly at every level', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 20; seed++) assert.ok(match(seed, level).time <= 200000, `${level} ${seed}`);
    assert.equal(JSON.stringify(match(5, level)), JSON.stringify(match(5, level)));
  }
});

test('even hard bots are slower than a player and act on a picture 250 to 500 ms old', () => {
  for (const level of LEVELS) {
    const { skill } = createBots([], 1, level);
    assert.ok(skill.speed < 1);
    assert.ok(skill.reactionMs[0] >= 250 && skill.reactionMs[1] <= 500);
  }
  assert.deepEqual(createBots([], 1).skill, CONFIG.bot);
  assert.deepEqual(createBots([], 1, 'constructor').skill, CONFIG.bot);
});

test('the host sets the level for the room, and everyone is told', async (t) => {
  const { game, port } = await start(t);
  const a = await host(port);
  const b = await join(port, a.me.room);
  const room = game.rooms.get(a.me.room);
  assert.equal((await b.wait(is('room'))).level, 'normal');
  a.send({ t: 'level', level: 'hard' });
  await b.wait((m) => m.t === 'room' && m.level === 'hard');
  b.send({ t: 'level', level: 'easy' });
  assert.equal((await b.wait(is('error'))).code, 'not-host');
  for (const level of ['godlike', 'constructor', null, 7]) {
    const refused = a.next(is('error'));
    a.send({ t: 'level', level });
    assert.equal((await refused).code, 'bad-message');
  }
  a.send({ t: 'start' });
  await a.wait(is('match'));
  assert.equal(room.level, 'hard');
  assert.deepEqual(room.bots.skill, createBots([], 1, 'hard').skill);
  const refused = a.next(is('error'));
  a.send({ t: 'level', level: 'easy' });
  assert.equal((await refused).code, 'playing');
});
