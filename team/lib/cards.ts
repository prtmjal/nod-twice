// Real cards from the game, for social posts and blog posts. Only Levels 1 to 3, and only talk-style
// cards (no dares, timers or role-play), because public posts follow the same rule as the landing page.
import { DECK, type Card } from '../../shared/content.ts';

const PUBLIC_TYPES = new Set(['Ask', 'Share', 'Guess', 'Appreciate', 'Revisit', 'Likely', 'Plan']);

export function publicCards(): Card[] {
  const out: Card[] = [];
  for (const l of [1, 2, 3]) for (const c of DECK[l] || []) if (PUBLIC_TYPES.has(c.type) && !c.roles && !c.t) out.push(c);
  return out;
}

/** A stable pick for a given day, so a rerun of the same day makes the same choice. */
export function pickForDay<T>(items: T[], day: string, n: number): T[] {
  let seed = [...day].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const pool = [...items], out: T[] = [];
  while (out.length < n && pool.length) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    out.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return out;
}
