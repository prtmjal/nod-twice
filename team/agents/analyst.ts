// Analyst: on Sundays, pulls the week's numbers (game totals, Pass sales, posts made) and adjusts how
// often each video format is used. Everything it reads is a daily total; nothing identifies a player.
import { FORMATS, PLAY } from '../config.ts';
import { askJson, arr, claudeConfigured, obj, str } from '../lib/claude.ts';
import type { TeamState } from '../lib/state.ts';

export interface Week { lines: string[]; advice: string[] }

async function gameTotals(): Promise<Record<string, number> | null> {
  const token = process.env.STATS_TOKEN;
  if (!token) return null;
  const r = await fetch(`${PLAY}/api/stats?days=7`, { headers: { authorization: `Bearer ${token}`, 'user-agent': 'NodTwiceTeam/1 (analyst)' }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) return null;
  return ((await r.json()) as { total: Record<string, number> }).total;
}

async function passSales(): Promise<number | null> {
  const token = process.env.GUMROAD_ACCESS_TOKEN;
  if (!token) return null;
  const after = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
  const r = await fetch(`https://api.gumroad.com/v2/sales?after=${after}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) return null;
  return (((await r.json()) as { sales?: unknown[] }).sales || []).length;
}

export async function weekly(state: TeamState): Promise<Week> {
  const lines: string[] = [];
  const t = await gameTotals();
  if (t) lines.push(`Game, last 7 days: ${t.landing || 0} home visits, ${t.blog || 0} blog visits, ${t.created || 0} games started, ${t.joined || 0} partners joined, ${t.finished || 0} nights finished, ${t.checkout || 0} Pass checkouts opened, ${t.purchased || 0} Passes bought.`);
  else lines.push('Game totals: add the STATS_TOKEN secret to see them here.');
  const sales = await passSales();
  if (sales !== null) lines.push(`Gumroad, last 7 days: ${sales} Couple Pass sale${sales === 1 ? '' : 's'}.`);
  const week = state.posts.filter(p => p.date >= new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10));
  lines.push(`Posts made this week: ${week.length} (${week.filter(p => p.status === 'scheduled').length} scheduled, ${week.filter(p => p.status === 'draft').length} drafts, ${week.filter(p => p.status === 'stopped').length} stopped, ${week.filter(p => p.status === 'dropped').length} dropped by the critic).`);
  let advice: string[] = [];
  if (claudeConfigured() && t) {
    try {
      const r = await askJson<{ weights: { format: string; weight: number }[]; advice: string[] }>({
        system: 'You are the analyst on the Nod Twice team. You turn a week of totals into at most three plain suggestions, and you set format weights between 0.5 and 2. With little data, keep weights near 1 and say the numbers are too small to judge.',
        prompt: `Totals: ${JSON.stringify(t)}\nPass sales: ${sales ?? 'unknown'}\nPosts by format: ${JSON.stringify(week.map(p => ({ format: p.format, score: p.score, status: p.status })))}\nFormats: ${FORMATS.map(f => f.id).join(', ')}\nPer-post views are not available to you yet.`,
        schema: obj({ weights: arr(obj({ format: str(), weight: { type: 'number' } })), advice: arr(str()) }), effort: 'low',
      });
      for (const w of r.weights) if (FORMATS.some(f => f.id === w.format)) state.weights[w.format] = Math.max(0.5, Math.min(2, w.weight));
      advice = r.advice.slice(0, 3);
    } catch (e) { advice = [`No analysis this week: ${e instanceof Error ? e.message : e}`]; }
  }
  return { lines, advice };
}
