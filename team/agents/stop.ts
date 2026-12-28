// Stop: when the founder comments "stop R1228" on a team report, removes that post from Buffer.
import { OWNER_LOGIN } from '../config.ts';
import { deletePost } from '../lib/buffer.ts';
import { comment } from '../lib/github.ts';
import { loadState, saveState } from '../lib/state.ts';

export async function handleStop(): Promise<void> {
  const body = process.env.COMMENT_BODY || '', author = process.env.COMMENT_AUTHOR || '', issue = Number(process.env.ISSUE_NUMBER || 0);
  // Only the repository's owner can stop a post. A comment from anyone else is ignored.
  if (author.toLowerCase() !== OWNER_LOGIN.toLowerCase()) return;
  const codes = [...body.matchAll(/\bstop\s+([A-Z]\d{4,6})\b/gi)].map(m => m[1].toUpperCase());
  if (!codes.length) return;
  const state = await loadState();
  const lines: string[] = [];
  for (const code of codes) {
    // The newest post with that code: the one the report the founder is reading is about.
    const post = [...state.posts].reverse().find(p => p.code === code && p.status !== 'dropped');
    if (!post) { lines.push(`${code}: I couldn't find a post with that code.`); continue; }
    if (post.status === 'stopped') { lines.push(`${code}: already stopped.`); continue; }
    const failed: string[] = [];
    for (const [service, id] of Object.entries(post.buffer)) {
      const r = await deletePost(id);
      if (!r.ok) failed.push(`${service} (${r.error})`);
    }
    if (failed.length) lines.push(`${code}: couldn't remove it from ${failed.join(', ')}. Please delete it in the Buffer app.`);
    else { post.status = 'stopped'; lines.push(`${code}: stopped. It won't go out.`); }
  }
  await saveState(state, `stop ${codes.join(' ')}`);
  if (issue) await comment(issue, lines.join('\n'));
}
