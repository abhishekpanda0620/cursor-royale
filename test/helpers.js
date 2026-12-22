import { CONFIG, step } from '../src/rules.js';

export const player = (state, id) => state.players.find((p) => p.id === id);

export function place(state, id, x, y) {
  Object.assign(player(state, id), { x, y });
}

/** Advance by ms in fixed steps. Players without an input stand still. Returns all events. */
export function run(state, ms, inputs = {}) {
  const events = [];
  for (let t = 0; t < ms; t += CONFIG.stepMs) {
    step(state, inputs, CONFIG.stepMs);
    events.push(...state.events);
  }
  return events;
}

/** One step in which a single player clicks at a point while standing still. */
export function click(state, id, x, y) {
  const p = player(state, id);
  step(state, { [id]: { x: p.x, y: p.y, click: { x, y } } }, CONFIG.stepMs);
  return state.events;
}

/** Skip to just before a moment, without simulating the match up to it. */
export function jumpTo(state, ms) {
  state.time = ms - CONFIG.stepMs;
  state.pickupTimer = Infinity;
  state.removed = Math.min(5, Math.floor(state.time / CONFIG.removalIntervalMs));
}
