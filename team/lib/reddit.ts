// Reads recent posts straight from Reddit. Claude's web search can't open reddit.com, so the scout
// gets its candidates here and only asks Claude to pick the fitting ones and draft replies.
// With REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET set (a free "script" app on reddit.com/prefs/apps),
// it uses Reddit's API, which works from GitHub's servers; without them it tries Reddit's public JSON.

export interface RedditPost { url: string; subreddit: string; title: string; text: string; created: number; comments: number }

export const SUBREDDITS = ['LongDistance', 'LDR', 'relationship_advice', 'datingoverthirty', 'Marriage', 'dating'];
const QUERY = '(game OR games OR questions OR "date night") (partner OR couple OR boyfriend OR girlfriend OR wife OR husband)';
const UA = 'NodTwiceTeam/1.0 (daily scout for a couples game; read-only)';
const DAY = 24 * 60 * 60;

export class RedditError extends Error {}

async function token(): Promise<string | null> {
  const id = process.env.REDDIT_CLIENT_ID, secret = process.env.REDDIT_CLIENT_SECRET;
  if (!id || !secret) return null;
  const res = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new RedditError(`Reddit didn't accept REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET (HTTP ${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

/** Turns one Reddit listing into posts, keeping question posts from the last `days` days. */
export function parseListing(json: unknown, now = Date.now() / 1000, days = 14): RedditPost[] {
  const children = (json as { data?: { children?: { kind: string; data: Record<string, unknown> }[] } })?.data?.children ?? [];
  return children
    .filter(c => c.kind === 't3')
    .map(c => c.data)
    .filter(d => !d.over_18 && !d.stickied && !d.locked && !d.archived && typeof d.permalink === 'string')
    .map(d => ({
      url: `https://www.reddit.com${String(d.permalink).replace(/\/?$/, '/')}`,
      subreddit: String(d.subreddit),
      title: String(d.title ?? ''),
      text: String(d.selftext ?? '').slice(0, 600),
      created: Number(d.created_utc ?? 0),
      comments: Number(d.num_comments ?? 0),
    }))
    .filter(p => now - p.created <= days * DAY);
}

/** Recent candidate posts from the subreddits, newest first, leaving out links already handled. */
export async function recentPosts(seen: string[]): Promise<RedditPost[]> {
  const t = await token();
  const host = t ? 'https://oauth.reddit.com' : 'https://www.reddit.com';
  const headers: Record<string, string> = { 'User-Agent': UA, ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  const out: RedditPost[] = [];
  const failures: string[] = [];
  for (const sub of SUBREDDITS) {
    const url = `${host}/r/${sub}/search${t ? '' : '.json'}?q=${encodeURIComponent(QUERY)}&restrict_sr=1&sort=new&t=month&limit=25&raw_json=1`;
    const res = await fetch(url, { headers });
    if (!res.ok) { failures.push(`r/${sub} ${res.status}`); continue; }
    out.push(...parseListing(await res.json()));
  }
  if (failures.length === SUBREDDITS.length) {
    throw new RedditError(t
      ? `Reddit's API refused every search (${failures.join(', ')})`
      : `Reddit refused requests from GitHub's servers (${failures.join(', ')}). A free Reddit app fixes this: add its REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET as repo secrets`);
  }
  const seenSet = new Set(seen);
  const unique = new Map(out.filter(p => !seenSet.has(p.url)).map(p => [p.url, p]));
  return [...unique.values()].sort((a, b) => b.created - a.created).slice(0, 40);
}
