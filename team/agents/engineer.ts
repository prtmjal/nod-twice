// Engineer: checks the site, the game and the Pass link every morning. A failure opens one GitHub
// issue with what broke and Claude's best guess at the fix; the founder or a Claude session fixes it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PASS_URL, PLAY, SITE } from '../config.ts';
import { askJson, arr, claudeConfigured, obj, str } from '../lib/claude.ts';
import { blogPosts, ROOT } from '../lib/blog.ts';
import { openIssue, openIssues } from '../lib/github.ts';

export interface Check { name: string; ok: boolean; detail: string }

// The server leaves requests with this user agent out of its visit totals (server/index.ts).
const UA = 'NodTwiceTeam/1 (site check)';

async function get(url: string) {
  const t = Date.now();
  const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(20_000) });
  return { res, ms: Date.now() - t, text: res.status < 300 ? await res.text() : '' };
}

export async function runChecks(): Promise<Check[]> {
  const posts = blogPosts();
  const sample = posts[new Date().getUTCDate() % posts.length];
  const checks: [string, () => Promise<string | null>][] = [
    ['Home page', async () => { const r = await get(`${SITE}/`); return r.res.status !== 200 ? `status ${r.res.status}` : !r.text.includes(PLAY) ? 'no Start a game link to the game' : r.ms > 4000 ? `slow: ${r.ms} ms` : null; }],
    ['Blog index', async () => { const r = await get(`${SITE}/blog`); return r.res.status !== 200 ? `status ${r.res.status}` : null; }],
    [`Blog post (${sample.slug})`, async () => { const r = await get(`${SITE}/blog/${sample.slug}`); return r.res.status !== 200 ? `status ${r.res.status}` : !r.text.includes(sample.title.slice(0, 20)) ? 'title missing from the page' : null; }],
    ['Privacy page', async () => { const r = await get(`${SITE}/privacy`); return r.res.status !== 200 ? `status ${r.res.status}` : null; }],
    ['Sitemap', async () => { const r = await get(`${SITE}/sitemap.xml`); const n = (r.text.match(/<loc>/g) || []).length; return r.res.status !== 200 ? `status ${r.res.status}` : n < posts.length ? `lists ${n} pages, the repo has ${posts.length} posts` : null; }],
    ['Missing page gives a real 404', async () => { const r = await get(`${SITE}/team-check-not-a-page`); return r.res.status !== 404 ? `status ${r.res.status}` : null; }],
    ['Game page', async () => { const r = await get(`${PLAY}/`); return r.res.status !== 200 ? `status ${r.res.status}` : !/noindex/i.test(r.res.headers.get('x-robots-tag') || '') ? 'game page lost its noindex header' : null; }],
    ['Game server health', async () => { const r = await get(`${PLAY}/healthz`); return r.res.status !== 200 ? `status ${r.res.status}` : !/"ok":true/.test(r.text) ? 'health check did not say ok' : null; }],
    ['Couple Pass switched on', async () => { const r = await get(`${PLAY}/api/store`); if (r.res.status !== 200) return `status ${r.res.status}`; const j = JSON.parse(r.text); return !j.enabled ? 'the Pass is switched off on the server' : j.url !== PASS_URL ? `the Pass links to ${j.url}` : null; }],
    ['Gumroad page', async () => { const r = await fetch(PASS_URL, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20_000) }); const t = await r.text(); return r.status !== 200 ? `status ${r.status}` : !/Couple Pass/i.test(t) ? 'page no longer shows the Couple Pass' : null; }],
  ];
  const out: Check[] = [];
  for (const [name, fn] of checks) {
    try { const bad = await fn(); out.push({ name, ok: !bad, detail: bad || 'ok' }); }
    catch (e) { out.push({ name, ok: false, detail: e instanceof Error ? e.message : String(e) }); }
  }
  return out;
}

/** Opens an issue for failed checks, unless one is already open. Returns its link. */
export async function reportFailures(checks: Check[]): Promise<string | null> {
  const failed = checks.filter(c => !c.ok);
  if (!failed.length) return null;
  const open = await openIssues('team:engineer');
  if (open.length) return null;
  let diagnosis = '';
  if (claudeConfigured()) {
    try {
      const files = ['server/hosts.ts', 'server/index.ts'].map(f => `--- ${f}\n${readFileSync(join(ROOT, f), 'utf8').slice(0, 30000)}`).join('\n\n');
      const d = await askJson<{ likelyCause: string; suggestedFix: string; filesToChange: string[] }>({
        system: 'You are the engineer on the Nod Twice team. Diagnose site problems from failed checks and the server code. Be specific and brief. If the cause is outside the code (hosting down, DNS, Gumroad), say so.',
        prompt: `Failed checks:\n${failed.map(c => `- ${c.name}: ${c.detail}`).join('\n')}\n\nServer code:\n${files}`,
        schema: obj({ likelyCause: str(), suggestedFix: str(), filesToChange: arr(str()) }), effort: 'medium',
      });
      diagnosis = `\n\n**Likely cause:** ${d.likelyCause}\n\n**Suggested fix:** ${d.suggestedFix}${d.filesToChange.length ? `\n\nFiles: ${d.filesToChange.join(', ')}` : ''}`;
    } catch (e) { diagnosis = `\n\n(No diagnosis: ${e instanceof Error ? e.message : e})`; }
  }
  return openIssue(`Site check failed: ${failed.map(c => c.name).join(', ')}`,
    `The morning site check found ${failed.length} problem${failed.length > 1 ? 's' : ''}.\n\n${failed.map(c => `- **${c.name}:** ${c.detail}`).join('\n')}${diagnosis}\n\nClose this issue once it's fixed. The check runs again every morning.`,
    ['team:engineer']);
}
