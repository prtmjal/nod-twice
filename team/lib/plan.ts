import { FORMATS, WEEK_PLAN, type FormatId } from '../config.ts';
import type { TeamState } from './state.ts';

/** Today's format: the weekly plan, unless the analyst has marked that format as weak. */
export function formatFor(day: string, state: TeamState): FormatId {
  const planned = WEEK_PLAN[new Date(`${day}T12:00:00Z`).getUTCDay()];
  if ((state.weights[planned] ?? 1) >= 0.75) return planned;
  return [...FORMATS].sort((a, b) => (state.weights[b.id] ?? 1) - (state.weights[a.id] ?? 1))[0].id;
}
