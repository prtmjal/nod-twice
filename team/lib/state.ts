// The team's memory between runs: one JSON file on the team-state branch, read and written through
// GitHub's contents API, so nothing about the game or its players is ever in it.
import { REPO } from '../config.ts';
import { gh } from './github.ts';

export interface PostRecord {
  /** Short code the founder uses to stop a post, such as R1228. */
  code: string;
  date: string;
  format: string;
  hook: string;
  /** Buffer post ids by channel service. */
  buffer: Record<string, string>;
  dueAt: string | null;
  status: 'draft' | 'scheduled' | 'stopped' | 'dropped' | 'not-sent';
  score: number;
}

export interface TeamState {
  posts: PostRecord[];
  /** Hooks and slide lines used in the last 60 days, so the critic can catch repeats. */
  recentLines: { date: string; text: string }[];
  /** Series counters, such as the part number for "questions that bring you closer". */
  series: Record<string, number>;
  /** The analyst's weights for each format; 1 is normal. */
  weights: Record<string, number>;
  /** Reddit thread links the scout has already drafted a reply for. */
  seenThreads: string[];
  lastReport: string | null;
}

export const emptyState = (): TeamState => ({ posts: [], recentLines: [], series: {}, weights: {}, seenThreads: [], lastReport: null });

const BRANCH = 'team-state', PATH = 'state.json';
let sha: string | undefined;

export async function loadState(): Promise<TeamState> {
  if (!process.env.GITHUB_TOKEN) return emptyState();
  const res = await gh(`/repos/${REPO}/contents/${PATH}?ref=${BRANCH}`);
  if (res.status === 404) return emptyState();
  if (!res.ok) throw new Error(`could not read the team state (${res.status})`);
  const body = (await res.json()) as { content: string; sha: string };
  sha = body.sha;
  return { ...emptyState(), ...JSON.parse(Buffer.from(body.content, 'base64').toString('utf8')) };
}

export async function saveState(s: TeamState, note: string): Promise<void> {
  if (!process.env.GITHUB_TOKEN) return;
  const cutoff = new Date(Date.now() - 60 * 86400_000).toISOString().slice(0, 10);
  s.recentLines = s.recentLines.filter(l => l.date >= cutoff).slice(-600);
  s.posts = s.posts.slice(-200);
  s.seenThreads = s.seenThreads.slice(-500);
  await ensureBranch();
  const res = await gh(`/repos/${REPO}/contents/${PATH}`, 'PUT', {
    message: `team: ${note}`, branch: BRANCH, sha,
    content: Buffer.from(JSON.stringify(s, null, 1)).toString('base64'),
  });
  if (!res.ok) throw new Error(`could not save the team state (${res.status})`);
  sha = ((await res.json()) as { content: { sha: string } }).content.sha;
}

async function ensureBranch() {
  const has = await gh(`/repos/${REPO}/git/ref/heads/${BRANCH}`);
  if (has.ok) return;
  // An orphan branch with one empty commit, so state never mixes with the game's code.
  const tree = await gh(`/repos/${REPO}/git/trees`, 'POST', { tree: [{ path: 'README.md', mode: '100644', type: 'blob', content: 'State for the Nod Twice team. Written by the team workflows.\n' }] });
  const t = (await tree.json()) as { sha: string };
  const commit = await gh(`/repos/${REPO}/git/commits`, 'POST', { message: 'team: start state', tree: t.sha, parents: [] });
  const c = (await commit.json()) as { sha: string };
  await gh(`/repos/${REPO}/git/refs`, 'POST', { ref: `refs/heads/${BRANCH}`, sha: c.sha });
}

/** Today's post, if one is already queued or saved as a draft. A dropped post doesn't count, so a run by hand can retry. */
export function alreadyPosted(state: TeamState, day: string): PostRecord | null {
  return state.posts.find(p => p.date === day && (p.status === 'scheduled' || p.status === 'draft')) ?? null;
}
