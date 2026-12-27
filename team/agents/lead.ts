// Lead: turns everything the team did today into one GitHub issue assigned to the founder, so it
// reaches his phone as a GitHub notification and an email. Older reports are closed.
import { FORMATS, REPO } from '../config.ts';
import { gh, openIssue, openIssues } from '../lib/github.ts';
import type { Check } from './engineer.ts';
import type { Creator, Thread } from './scout.ts';
import type { Week } from './analyst.ts';

export interface DayReport {
  day: string;
  post: null | { code: string; format: string; hook: string; score: number; mode: 'draft' | 'scheduled' | 'not-sent' | 'dropped'; dueAt: string | null; notes: string[]; criticNotes: string[]; rounds?: number };
  checks: Check[];
  engineerIssue: string | null;
  threads: Thread[];
  creators: Creator[];
  seo: { pr: string | null; note: string } | null;
  week: Week | null;
  calls: number;
  errors: string[];
}

const fmt = (iso: string, tz: string) => new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const quote = (t: string) => t.split('\n').map(l => `> ${l}`).join('\n');

export function renderReport(r: DayReport): { title: string; body: string } {
  const runUrl = process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${REPO}/actions/runs/${process.env.GITHUB_RUN_ID}` : null;
  const failed = r.checks.filter(c => !c.ok);
  const parts: string[] = [];
  const p = r.post;
  // First line: what needs him, or that nothing does.
  const asks: string[] = [];
  if (p?.mode === 'scheduled') asks.push(`${p.code} goes live ${fmt(p.dueAt!, 'Asia/Kolkata')} IST unless you stop it`);
  if (p?.mode === 'draft') asks.push(`${p.code} is a Buffer draft, waiting for your yes to auto-posting`);
  if (failed.length) asks.push(`${failed.length} site check${failed.length > 1 ? 's' : ''} failed`);
  if (r.threads.length) asks.push(`${r.threads.length} Reddit repl${r.threads.length > 1 ? 'ies' : 'y'} to send if you like them`);
  if (r.seo?.pr) asks.push('a blog post PR to merge');
  parts.push(asks.length ? `**Today:** ${asks.join('; ')}.` : '**Today:** nothing needs you.');

  if (p) {
    parts.push(`## Today's post: ${p.code}`);
    if (p.mode === 'dropped') parts.push(p.hook
      ? `The script passed the critic, but the finished video didn't, so nothing was queued. What the critic saw:\n${p.criticNotes.map(n => `- ${n}`).join('\n')}`
      : `The critic rejected both drafts and ${p.rounds ?? 0} rewrite${p.rounds === 1 ? '' : 's'} made from its notes, so nothing was made today. Its last notes:\n${p.criticNotes.map(n => `- ${n}`).join('\n')}`);
    else {
      parts.push(`- **Format:** ${FORMATS.find(f => f.id === p.format)?.name ?? p.format}\n- **First screen:** ${p.hook}\n- **Critic's score:** ${p.score} of 10${p.rounds ? ` (passed after ${p.rounds} rewrite${p.rounds > 1 ? 's' : ''} from its notes)` : ''}`);
      if (p.mode === 'scheduled') parts.push(`It goes out on Instagram, YouTube and Pinterest at ${fmt(p.dueAt!, 'Asia/Kolkata')} IST (${fmt(p.dueAt!, 'America/New_York')} in New York).\n\nTo stop it, comment \`stop ${p.code}\` on this issue.`);
      if (p.mode === 'draft') parts.push('It is saved as a draft in Buffer and won\u2019t be published. Once you say yes to auto-posting, posts like this go live by themselves.');
      if (p.mode === 'not-sent') parts.push('It was not sent to Buffer.');
      if (runUrl) parts.push(`Watch the video and pin: [this run's downloads](${runUrl}) (kept 14 days).`);
      if (p.notes.length) parts.push(p.notes.map(n => `- ${n}`).join('\n'));
    }
  }

  parts.push('## Site check');
  parts.push(failed.length ? `${failed.map(c => `- **${c.name}:** ${c.detail}`).join('\n')}${r.engineerIssue ? `\n\nDetails and a suggested fix: ${r.engineerIssue}` : ''}` : `All ${r.checks.length} checks passed: pages, sitemap, game, Pass link and Gumroad.`);

  if (r.threads.length) {
    parts.push('## Reddit replies to send yourself');
    parts.push('Each one answers a couple asking for ideas. Post only the ones you like, from your own account.');
    for (const t of r.threads) parts.push(`**r/${t.subreddit.replace(/^r\//, '')}: [${t.title}](${t.url})**\n${t.why}\n\n${quote(t.reply)}`);
  }
  if (r.creators.length) {
    parts.push('## Couple creators for the Valentine\u2019s push');
    parts.push('Check each profile yourself before you write. Follower counts come from search and can be off.');
    for (const c of r.creators) parts.push(`**[${c.name}](${c.url})** (${c.platform}): ${c.why}\n\n${quote(c.note)}`);
  }
  if (r.seo) parts.push(`## Blog\n${r.seo.pr ? `[${r.seo.note}](${r.seo.pr}) Merging publishes it.` : r.seo.note}`);
  if (r.week) parts.push(`## This week\n${r.week.lines.map(l => `- ${l}`).join('\n')}${r.week.advice.length ? `\n\n${r.week.advice.map(a => `- ${a}`).join('\n')}` : ''}`);
  if (r.errors.length) parts.push(`## Problems in this run\n${r.errors.map(e => `- ${e}`).join('\n')}`);
  parts.push(`<sub>Claude calls this run: ${r.calls}. The team runs every morning at 9 AM IST.</sub>`);
  const d = new Date(`${r.day}T12:00:00Z`);
  const title = `Team report, ${new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(d)}`;
  return { title, body: parts.join('\n\n') };
}

export async function sendReport(r: DayReport): Promise<string | null> {
  const { title, body } = renderReport(r);
  const older = await openIssues('team:report');
  const url = await openIssue(title, body, ['team:report']);
  // Keep only the newest report open, unless an older one still holds a post that can be stopped.
  for (const o of older) if (!/goes live .* unless you stop it/.test(o.body)) await gh(`/repos/${REPO}/issues/${o.number}`, 'PATCH', { state: 'closed', state_reason: 'completed' });
  return url;
}
