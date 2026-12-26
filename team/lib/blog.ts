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
