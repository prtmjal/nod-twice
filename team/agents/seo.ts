// SEO writer: one blog post a week on a phrase couples search, opened as a pull request. The founder
// merges it; nothing goes on the site without that.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SEO_QUEUE, PLAY } from '../config.ts';
import { askJson, obj, str, arr } from '../lib/claude.ts';
import { blogPosts, gameLinks, ROOT } from '../lib/blog.ts';
import { publicCards, pickForDay } from '../lib/cards.ts';
import { openPr } from '../lib/github.ts';
import { checkScript } from '../lib/rules.ts';
import { BRAND } from './brand.ts';

export async function writeWeeklyPost(day: string): Promise<{ pr: string | null; note: string }> {
  const existing = new Set(blogPosts().map(p => p.slug));
  const next = SEO_QUEUE.find(q => !existing.has(q.slug));
  if (!next) return { pr: null, note: 'The SEO queue is empty. Add phrases to SEO_QUEUE in team/config.ts.' };
  const template = readFileSync(join(ROOT, 'blog', '_template.md'), 'utf8');
  const example = readFileSync(join(ROOT, 'blog', 'valentines-day-at-home-games-and-questions-for-couples.md'), 'utf8');
  const cards = pickForDay(publicCards(), day, 8).map(c => `- ${c.text}`).join('\n');
  const links = blogPosts().map(p => `- /blog/${p.slug}: ${p.title}`).join('\n');
  const r = await askJson<{ title: string; description: string; body: string; questions: string[] }>({
    system: `${BRAND}\n\nYou write the Nod Twice blog. Posts answer the search in the first two sentences, then deliver a long, useful list. They read like a kind, practical friend, not an ad. At most two short mentions of the game, near the end. British or American spelling is fine; be consistent.`,
    prompt: `Write a blog post for the search phrase "${next.phrase}". Angle: ${next.angle}\n\nFollow the template rules:\n${template}\n\nHouse style, from an existing post:\n${example.slice(0, 5000)}\n\nYou may quote these real cards from the game:\n${cards}\n\nLink to two or three of these existing posts where they fit:\n${links}\n\nLink to the game as [start a game](/play), exactly that address. Use ## headings, a 4-question FAQ at the end in the same bold-question style as the example, and 900 to 1,500 words. Return the body as Markdown without the front matter. Also return every question in the post as a list, so they can be checked.`,
    schema: obj({ title: str('10 to 70 characters, includes the phrase'), description: str('50 to 170 characters'), body: str(), questions: arr(str()) }),
    effort: 'high', maxTokens: 24000,
  });
  const problems = checkScript({ format: 'blog', hook: r.title, slides: r.questions.slice(0, 10).map(q => q.slice(0, 110)), endCard: '', caption: 'send', hashtags: [], youtubeTitle: '', pinTitle: r.title, pinDescription: r.description, blogSlug: '' }, [], [])
    .filter(p => !/screens|hook was used/.test(p));
  if (problems.length) return { pr: null, note: `This week's post failed the content rules, so no PR: ${problems.slice(0, 3).join(' ')}` };
  const md = `---\ntitle: ${r.title.replace(/\n/g, ' ')}\ndescription: ${r.description.replace(/\n/g, ' ')}\ndate: ${day}\n---\n\n${gameLinks(r.body, PLAY).trim()}\n`;
  // Run the site's own blog tests against the new post before opening the PR.
  const work = mkdtempSync(join(tmpdir(), 'seo-'));
  const target = join(ROOT, 'blog', `${next.slug}.md`);
  writeFileSync(target, md);
  try {
    execFileSync('npx', ['vitest', 'run', 'tests/site.test.ts', '--reporter=default'], { cwd: ROOT, stdio: 'pipe' });
  } catch (e) {
    copyFileSync(target, join(work, 'failed.md'));
    rmSync(target);
    const out = (e as { stdout?: Buffer }).stdout?.toString().slice(-1500) || String(e);
    return { pr: null, note: `This week's post failed the site's blog tests, so no PR. Test output:\n\n\`\`\`\n${out}\n\`\`\`` };
  }
  rmSync(target);
  const pr = await openPr({
    branch: `team/blog-${next.slug}`,
    title: `New blog post: ${r.title}`,
    body: `The SEO writer drafted this week's post for the search phrase "${next.phrase}". It passed the content rules and the site's blog tests.\n\nMerging publishes it on the blog and adds it to the sitemap. Edit anything you like first.`,
    files: [{ path: `blog/${next.slug}.md`, content: md }],
  });
  return { pr, note: pr ? `Blog post PR for "${next.phrase}".` : 'The blog post was written but the PR could not be opened.' };
}
