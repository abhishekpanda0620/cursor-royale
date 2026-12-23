// What the browser remembers between matches. Pure: client.js does the saving.

export const EMPTY = Object.freeze({ matches: 0, wins: 0, streak: 0, bestStreak: 0, bestMs: 0, kills: 0 });

/** 'A', 'A and B', 'A, B and C'. */
export const nameList = (names) => (names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** Saved text back into stats. Anything odd counts as nothing saved. */
export function readStats(saved) {
  try {
    const data = JSON.parse(saved);
    const good = Object.keys(EMPTY).every((k) => Number.isFinite(data[k]) && data[k] >= 0);
    return good ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, data[k]])) : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

/** match: { won, kills, scrolled, closeCalls, survivedMs, cause }. */
export function record(stats, match) {
  const streak = match.won ? stats.streak + 1 : 0;
  return {
    matches: stats.matches + 1,
    wins: stats.wins + (match.won ? 1 : 0),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    bestMs: Math.max(stats.bestMs, match.survivedMs),
    kills: stats.kills + match.kills,
  };
}

/** The first title that fits, rarest first. */
export function titleFor(match) {
  if (match.kills >= 3) return 'Pop-up Menace';
  if (match.scrolled) return 'Scroll Lord';
  if (match.won && match.kills === 0) return 'Innocent Bystander';
  if (match.closeCalls >= 3) return 'Escape Artist';
  if (match.won) return 'Last Tab Standing';
  if (match.cause === 'swatted') return 'Cat Toy';
  if (match.survivedMs < 15000) return 'Bounce Rate: 100%';
  if (match.kills) return 'Ad Executive';
  if (match.cause === 'removed') return 'Loyal Reader';
  if (match.cause === 'pushed') return 'Doomscroller';
  return 'Valued Visitor';
}

export const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

/** Best first. A place is set when a player goes out, and those who go out together share the better one. */
export function standings(players, time) {
  const lasted = (p) => p.outAt ?? Infinity;
  return players.slice().sort((a, b) => (lasted(b) > lasted(a)) - (lasted(b) < lasted(a))).map((p) => ({
    ...p,
    place: 1 + players.filter((q) => lasted(q) > lasted(p)).length,
    lastedMs: p.outAt ?? time,
  }));
}
