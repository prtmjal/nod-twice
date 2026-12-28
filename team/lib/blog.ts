// The blog posts that exist, read from the repo, so pins and the SEO writer link only to real pages.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BLOG = join(ROOT, 'blog');

export interface Post { slug: string; title: string; description: string }

export function blogPosts(): Post[] {
  return readdirSync(BLOG).filter(f => f.endsWith('.md') && !f.startsWith('_')).flatMap(f => {
    const text = readFileSync(join(BLOG, f), 'utf8');
    if (/^draft:\s*true/m.test(text)) return [];
    const get = (k: string) => (text.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1] || '').trim();
    return [{ slug: f.replace(/\.md$/, ''), title: get('title'), description: get('description') }];
  });
}

/** Posts must link to the game as /play, the site's own page for it. Turns any full link to the game
 *  (https://play.nodtwice.com, with or without a path) into that, so the site's blog tests pass. */
export function gameLinks(body: string, play = 'https://play.nodtwice.com'): string {
  const host = play.replace(/^https?:\/\//, '').replace(/\/+$/, '').replace(/[.]/g, '\\.');
  return body.replace(new RegExp(`\\]\\(https?://(?:www\\.)?${host}(?:/[^)\\s]*)?\\)`, 'gi'), '](/play)');
}
