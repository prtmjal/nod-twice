// The small part of GitHub's REST API the team uses: the state file, issues for the daily report, and PRs.
import { OWNER_LOGIN, REPO } from '../config.ts';

export async function gh(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  return fetch(`https://api.github.com${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'NodTwiceTeam/1' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
}

/** Opens an issue assigned to the founder, so GitHub notifies them by email and in the app. */
export async function openIssue(title: string, body: string, labels: string[]): Promise<string | null> {
  if (!process.env.GITHUB_TOKEN) { console.log(`\n# ${title}\n\n${body}\n`); return null; }
  for (const name of labels) await gh(`/repos/${REPO}/labels`, 'POST', { name, color: 'a04060' }).catch(() => null);
  const res = await gh(`/repos/${REPO}/issues`, 'POST', { title, body: body.slice(0, 60000), labels, assignees: [OWNER_LOGIN] });
  if (!res.ok) { console.error(`could not open issue: ${res.status} ${await res.text()}`); return null; }
  return ((await res.json()) as { html_url: string }).html_url;
}

export async function comment(issueNumber: number, body: string) {
  if (!process.env.GITHUB_TOKEN) { console.log(body); return; }
  await gh(`/repos/${REPO}/issues/${issueNumber}/comments`, 'POST', { body });
}

/** Open issues with a label, newest first. */
export async function openIssues(label: string): Promise<{ number: number; title: string; body: string }[]> {
  if (!process.env.GITHUB_TOKEN) return [];
  const res = await gh(`/repos/${REPO}/issues?state=open&labels=${encodeURIComponent(label)}&per_page=20`);
  return res.ok ? ((await res.json()) as { number: number; title: string; body: string }[]) : [];
}

/** Commits files on a new branch from main and opens a pull request. The founder merges it. */
export async function openPr(o: { branch: string; title: string; body: string; files: { path: string; content: string }[] }): Promise<string | null> {
  if (!process.env.GITHUB_TOKEN) { console.log(`PR (not opened, no token): ${o.title}`); return null; }
  const main = (await (await gh(`/repos/${REPO}/git/ref/heads/main`)).json()) as { object: { sha: string } };
  const base = (await (await gh(`/repos/${REPO}/git/commits/${main.object.sha}`)).json()) as { tree: { sha: string } };
  const tree = (await (await gh(`/repos/${REPO}/git/trees`, 'POST', { base_tree: base.tree.sha, tree: o.files.map(f => ({ path: f.path, mode: '100644', type: 'blob', content: f.content })) })).json()) as { sha: string };
  const commit = (await (await gh(`/repos/${REPO}/git/commits`, 'POST', { message: o.title, tree: tree.sha, parents: [main.object.sha] })).json()) as { sha: string };
  const ref = await gh(`/repos/${REPO}/git/refs`, 'POST', { ref: `refs/heads/${o.branch}`, sha: commit.sha });
  if (!ref.ok) { console.error(`branch ${o.branch} not made: ${ref.status}`); return null; }
  const pr = await gh(`/repos/${REPO}/pulls`, 'POST', { title: o.title, head: o.branch, base: 'main', body: o.body });
  if (!pr.ok) { console.error(`PR not opened: ${pr.status} ${await pr.text()}`); return null; }
  return ((await pr.json()) as { html_url: string }).html_url;
}
