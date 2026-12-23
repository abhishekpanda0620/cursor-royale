// Draws the player's own arrow ahead of the server, so it answers the mouse at once.
// A server update shows where the arrow was before the latest mouse moves arrived.
// So those moves are played again on top of it. Pure: client.js owns the clock and the mouse.

import { CONFIG, travel } from './rules.js';

const SETTLE_MS = 70; // how fast a wrong guess is smoothed away
const KEEP_MS = 2000; // moves older than this have long arrived
const LONGEST_MS = 250; // a hidden tab does not count as one long move

/** Works out which moment of this screen's time a server update belongs to. */
export function createClock() {
  let sent = []; // reports the server has not mentioned yet
  let offset = null; // from the server's game time to this screen's time
  let delay = null;
  return {
    sent(n, now) {
      sent.push({ n, now });
      if (sent.length > 100) sent.shift();
    },
    /** An update that used report n has arrived. */
    heard(n, time, now) {
      const report = sent.find((r) => r.n === n);
      if (!report) return;
      sent = sent.filter((r) => r.n > n);
      // The update already includes one step of moving with that report.
      const seen = report.now + CONFIG.stepMs - time;
      offset = offset === null || Math.abs(seen - offset) > 200 ? seen : offset + (seen - offset) * 0.15;
      const trip = Math.max(0, now - report.now - CONFIG.stepMs / 2); // a report waits half a step on average
      delay = delay === null ? trip : delay + (trip - delay) * 0.1;
    },
    /** Moves made after this moment are not in the update yet. */
    start: (time) => (offset === null ? -Infinity : time + offset),
    /** Round trip in ms, or null while unknown. */
    delay: () => delay,
  };
}

export function createLead() {
  let moves = []; // { at, ms, input }: where the mouse was, and for how long
  let last = null;
  let known = null; // the update that `real` was worked out from
  let real = null; // the best guess of the arrow, as the rules would have it
  let ahead = 0; // ms that `real` is ahead of that update
  let shown = null;
  let off = { x: 0, y: 0 }; // what is left to smooth away

  const go = (view, input, ms) => {
    ahead += ms;
    travel({ ...view, time: view.time + ahead }, real, input, ms);
  };

  return {
    /** start: this screen's time of the update. Returns where to draw the arrow. */
    frame(view, id, input, now, start) {
      const ms = last === null ? 0 : Math.min(Math.max(0, now - last), LONGEST_MS);
      last = now;
      const move = { at: now - ms, ms, input: { x: input.x, y: input.y } };
      if (ms) moves.push(move);
      if (view === known) {
        if (ms) go(view, move.input, ms);
      } else {
        known = view;
        real = { ...view.players.find((p) => p.id === id) };
        ahead = 0;
        const from = Math.min(start, now - ms); // this frame's move is always still to come
        moves = moves.filter((m) => m.at + m.ms > Math.max(from, now - KEEP_MS));
        for (const m of moves) {
          // Carry on from where the arrow was drawn, and close the gap over a few frames.
          if (m === move && shown) off = { x: shown.x - real.x, y: shown.y - real.y };
          go(view, m.input, Math.min(m.ms, m.at + m.ms - from));
        }
      }
      const left = Math.exp(-ms / SETTLE_MS);
      off = { x: off.x * left, y: off.y * left };
      shown = { x: real.x + off.x, y: real.y + off.y };
      return shown;
    },
  };
}
