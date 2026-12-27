// Script writer: two Reel scripts a day from the five formats, built on real Level 1-3 cards.
import { FORMATS, HASHTAGS, type FormatId } from '../config.ts';
import { askJson, arr, obj, str } from '../lib/claude.ts';
import { publicCards, pickForDay } from '../lib/cards.ts';
import { blogPosts } from '../lib/blog.ts';
import type { Script } from '../lib/rules.ts';
import type { TeamState } from '../lib/state.ts';
import { BRAND } from './brand.ts';

const SCHEMA = obj({
  hook: str('The first screen, on screen from the first frame. 70 characters or fewer.'),
  slides: arr(str('One question or prompt per screen, 110 characters or fewer. No number in front: the video adds "1 of 5" itself.')),
  endCard: str('Last screen, one line naming the game, such as "Play it on two phones: nodtwice.com".'),
  caption: str('Instagram and YouTube caption, 2 to 4 short lines, asking people to send it to their partner.'),
  hashtags: arr(str('A hashtag without the # sign.')),
  youtubeTitle: str('YouTube Short title, under 95 characters, with the main search phrase.'),
  pinTitle: str('Pinterest pin title, under 100 characters, a search phrase people type.'),
  pinDescription: str('Pinterest description, one or two sentences.'),
  blogSlug: str('The slug of the one blog post this pin should link to, from the list given.'),
});

export async function writeScript(format: FormatId, day: string, state: TeamState, feedback?: string[], previous?: Script): Promise<Script> {
  const f = FORMATS.find(x => x.id === format)!;
  const cards = publicCards();
  const pool = format === 'more-likely' ? cards.filter(c => c.type === 'Likely') : cards.filter(c => c.type !== 'Likely');
  const examples = pickForDay(pool.length ? pool : cards, day + format, format === 'game-card' ? 3 : 12);
  const part = (state.series[format] || 0) + 1;
  const recent = state.recentLines.slice(-80).map(l => l.text);
  const posts = blogPosts();
  const prompt = `Write one faceless short-video script (9:16, text on screen over soft music, about 15 to 30 seconds) for Nod Twice.

Format: ${f.name}
${f.brief}
${format === 'closer-series' ? `This is part ${part} of the series. Put "Part ${part}" in the hook.` : ''}

Real cards from the game you can use or adapt (keep their spirit; for "A real card from the game", pick one and use it word for word as the main screen):
${examples.map(c => `- ${c.text}`).join('\n')}

Lines used in recent posts. Don't repeat them:
${recent.length ? recent.map(t => `- ${t}`).join('\n') : '- none yet'}

Blog posts the pin can link to (slug: title):
${posts.map(p => `- ${p.slug}: ${p.title}`).join('\n')}

Hashtags that fit the account: ${HASHTAGS.join(', ')}.

What works right now for couples accounts: a hook that dares the viewer ("no both allowed", "send it to them, no context", "bet you can't get 5 out of 6"), one short line per screen, and a caption that asks for the send. The video must make sense with the sound off.
${previous ? `\nThe critic sent this draft back:\n${JSON.stringify(previous, null, 2)}\n\nRevise it rather than starting over: keep what works and fix every point the critic raised.` : ''}
${feedback?.length ? `\nThe critic's notes. Fix every point:\n${feedback.map(p => `- ${p}`).join('\n')}` : ''}`;
  const s = await askJson<Omit<Script, 'format'>>({ system: BRAND, prompt, schema: SCHEMA, effort: 'medium' });
  return { format, ...s, slides: s.slides.map(stripNumber), hashtags: s.hashtags.map(h => h.replace(/^#/, '')).slice(0, 8) };
}

/** Takes off a number the writer put in front of a screen ("2.", "#3", "(4)", "5)", "Q2:"), since the video
 * labels each screen "2 of 5" itself and two counts that disagree look like a mistake. */
export const stripNumber = (t: string) => t.replace(/^\s*(?:Q\s*\d{1,2}\s*[.):\-\u2013\u2014]?|#\d{1,2}|\(\d{1,2}\)|\d{1,2}\s*[.):\-\u2013\u2014])\s+(?=\S)/i, '').trim();
