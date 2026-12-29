// The Nod Twice team. `tsx run.ts daily` runs the whole morning; `tsx run.ts stop` handles a stop
// comment. `tsx run.ts daily --dry` makes everything locally and sends nothing to Buffer or GitHub.
import { join } from 'node:path';
import { REDDIT_SCOUT, REWRITES, WEEKLY, type FormatId } from './config.ts';
import { formatFor } from './lib/plan.ts';
import { callsUsed, claudeConfigured } from './lib/claude.ts';
import { alreadyPosted, loadState, saveState, type TeamState } from './lib/state.ts';
import { ROOT } from './lib/blog.ts';
import type { Script } from './lib/rules.ts';
import { writeScript } from './agents/writer.ts';
import { reviewFrames, reviewScript, type Verdict } from './agents/critic.ts';
import { renderPost } from './agents/editor.ts';
import { dueAtFor, publish } from './agents/publisher.ts';
import { reportFailures, runChecks } from './agents/engineer.ts';
import { writeWeeklyPost } from './agents/seo.ts';
import { findCreators, findThreads } from './agents/scout.ts';
import { weekly } from './agents/analyst.ts';
import { sendReport, renderReport, type DayReport } from './agents/lead.ts';
import { handleStop } from './agents/stop.ts';

const dry = process.argv.includes('--dry');
if (dry) { delete process.env.GITHUB_TOKEN; delete process.env.BUFFER_API_KEY; }
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Writes two drafts and keeps the better one that passes. If the critic rejects both, the writer revises the
 * better one with the critic's notes, again and again, until a version passes or REWRITES rounds are used. */
async function bestScript(format: FormatId, day: string, state: TeamState): Promise<{ script: Script; verdict: Verdict; rounds: number } | { script: null; notes: string[]; rounds: number }> {
  const drafts: { script: Script; verdict: Verdict }[] = [];
  for (const variant of ['a', 'b']) {
    const script = await writeScript(format, `${day}-${variant}`, state);
    drafts.push({ script, verdict: await reviewScript(script, state) });
  }
  drafts.sort((x, y) => y.verdict.score - x.verdict.score);
  if (drafts[0].verdict.pass) return { ...drafts[0], rounds: 0 };
  let current = drafts[0];
  for (let round = 1; round <= REWRITES; round++) {
    const script = await writeScript(format, `${day}-r${round}`, state, current.verdict.problems, current.script);
    const verdict = await reviewScript(script, state);
    if (verdict.pass) return { script, verdict, rounds: round };
    // Keep revising the stronger version, so a worse rewrite doesn't throw away progress.
    if (verdict.score >= current.verdict.score) current = { script, verdict };
    else current = { script: current.script, verdict: { ...current.verdict, problems: [...verdict.problems, ...current.verdict.problems].slice(0, 8) } };
  }
  return { script: null, notes: current.verdict.problems.slice(0, 6), rounds: REWRITES };
}

async function daily() {
  const day = new Date().toISOString().slice(0, 10);
  const dow = new Date().getUTCDay();
  const state = await loadState();
  // GitHub can start the 9 AM run hours late, after a run by hand already made today's post. One post a day:
  // if today's post is already queued or saved as a draft, this run does nothing.
  const done = alreadyPosted(state, day);
  if (done) { console.log(`Today's post ${done.code} is already ${done.status}, so this run stops here.`); return; }
  const report: DayReport = { day, post: null, checks: [], engineerIssue: null, threads: [], creators: [], seo: null, week: null, calls: 0, errors: [] };

  // Engineer first: if the site is down, the report says so before anything else.
  try { report.checks = await runChecks(); report.engineerIssue = await reportFailures(report.checks); }
  catch (e) { report.errors.push(`Site check: ${msg(e)}`); }

  if (!claudeConfigured()) report.errors.push('ANTHROPIC_API_KEY is not set, so nothing was written today.');
  else {
    const format = formatFor(day, state);
    const code = 'R' + dueAtFor(day).slice(5, 10).replace('-', '');
    try {
      const best = await bestScript(format, day, state);
      if (!best.script) {
        report.post = { code, format, hook: '', score: 0, mode: 'dropped', dueAt: null, notes: [], criticNotes: best.notes, rounds: best.rounds };
        state.posts.push({ code, date: day, format, hook: '', buffer: {}, dueAt: null, status: 'dropped', score: 0 });
      } else {
        const { script, verdict, rounds } = best;
        const rendered = await renderPost(script, join(ROOT, 'team', 'out', day), code);
        const look = await reviewFrames(rendered.frames, script);
        if (!look.pass) {
          report.post = { code, format, hook: script.hook, score: verdict.score, mode: 'dropped', dueAt: null, notes: [], criticNotes: look.problems, rounds };
          state.posts.push({ code, date: day, format, hook: script.hook, buffer: {}, dueAt: null, status: 'dropped', score: verdict.score });
        } else {
          const pub = await publish(script, rendered, day);
          report.post = { code, format, hook: script.hook, score: verdict.score, mode: pub.mode, dueAt: pub.dueAt, notes: pub.notes, criticNotes: verdict.problems, rounds };
          state.posts.push({ code, date: day, format, hook: script.hook, buffer: pub.buffer, dueAt: pub.dueAt, status: pub.mode, score: verdict.score });
          for (const t of [script.hook, ...script.slides]) state.recentLines.push({ date: day, text: t });
          state.series[format] = (state.series[format] || 0) + 1;
        }
      }
    } catch (e) { report.errors.push(`Today's post: ${msg(e)}`); }

    if (REDDIT_SCOUT) {
      try { report.threads = await findThreads(state); state.seenThreads.push(...report.threads.map(t => t.url)); }
      catch (e) { report.errors.push(`Reddit scout: ${msg(e)}`); }
    }
    if (dow === WEEKLY.creators) { try { report.creators = await findCreators(); } catch (e) { report.errors.push(`Creator scout: ${msg(e)}`); } }
    if (dow === WEEKLY.seo) { try { report.seo = await writeWeeklyPost(day); } catch (e) { report.errors.push(`SEO writer: ${msg(e)}`); } }
    if (dow === WEEKLY.analyst) { try { report.week = await weekly(state); } catch (e) { report.errors.push(`Analyst: ${msg(e)}`); } }
  }

  report.calls = callsUsed();
  state.lastReport = day;
  try { await saveState(state, `daily run ${day}`); } catch (e) { report.errors.push(`Saving state: ${msg(e)}`); }
  if (dry) { const r = renderReport(report); console.log(`\n# ${r.title}\n\n${r.body}`); return; }
  const url = await sendReport(report);
  console.log(url ? `Report: ${url}` : 'Report printed above.');
}

const cmd = process.argv[2];
if (cmd === 'daily') await daily();
else if (cmd === 'stop') await handleStop();
else { console.error('Usage: tsx run.ts daily [--dry] | stop'); process.exit(1); }
