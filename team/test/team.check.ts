// Checks for the team's own rules. Run with: cd team && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkScript, type Script } from '../lib/rules.ts';
import { publicCards } from '../lib/cards.ts';
import { dueAtFor } from '../agents/publisher.ts';
import { renderReport, type DayReport } from '../agents/lead.ts';
import { emptyState } from '../lib/state.ts';
import { formatFor } from '../lib/plan.ts';

const good: Script = {
  format: 'this-or-that', hook: '5 questions your partner has to answer (no both allowed)',
  slides: ['Sunrise hike or sleep in?', 'Cook together or order in?', 'Road trip or plane ticket?', 'Love letter or voice note?'],
  endCard: 'Play it on two phones: nodtwice.com', caption: 'Send it to them, no context.', hashtags: ['couplesgame'],
  youtubeTitle: 'This or that questions for couples', pinTitle: 'This or that questions for couples', pinDescription: 'Quick questions for two.', blogSlug: 'facetime-games-for-couples',
};

test('a clean script passes the rules', () => {
  assert.deepEqual(checkScript(good, [], ['facetime-games-for-couples']), []);
});

test('the rules catch what the game never says', () => {
  const bad = { ...good, slides: ['Ask your boyfriend this', 'Wine night or movie night?', 'Who has the sexiest smile?', 'Last chance to play!'] };
  const p = checkScript(bad, [], ['facetime-games-for-couples']).join(' ');
  for (const w of ['Gendered', 'drink', 'explicit', 'Pressure']) assert.match(p, new RegExp(w));
});

test('a repeated hook and a missing blog post are caught', () => {
  const p = checkScript({ ...good, blogSlug: 'no-such-post' }, [good.hook], ['facetime-games-for-couples']).join(' ');
  assert.match(p, /used in the last 60 days/); assert.match(p, /doesn't exist/);
});

test('public cards are free Level 1-3 talk cards only', () => {
  const cards = publicCards();
  assert.ok(cards.length > 50);
  for (const c of cards) { assert.ok(c.l <= 3, c.id); assert.ok(!c.roles && !c.t, c.id); }
});

test('posts are due two days later at 02:00 UTC', () => {
  assert.equal(dueAtFor('2026-12-28'), '2026-12-30T02:00:00.000Z');
  assert.equal(dueAtFor('2026-12-31'), '2027-01-02T02:00:00.000Z');
});

test('a low-weight format is swapped for the strongest one', () => {
  const s = emptyState();
  assert.equal(formatFor('2026-12-28', s), 'game-card'); // a Monday
  s.weights['game-card'] = 0.5; s.weights['more-likely'] = 1.6;
  assert.equal(formatFor('2026-12-28', s), 'more-likely');
});

test('the report says what needs the founder first, and how to stop a post', () => {
  const r: DayReport = { day: '2026-12-28', post: { code: 'R1230', format: 'this-or-that', hook: good.hook, score: 8, mode: 'scheduled', dueAt: '2026-12-30T02:00:00.000Z', notes: [], criticNotes: [] },
    checks: [{ name: 'Home page', ok: true, detail: 'ok' }], engineerIssue: null, threads: [], creators: [], seo: null, week: null, calls: 6, errors: [] };
  const { title, body } = renderReport(r);
  assert.equal(title, 'Team report, Mon, Dec 28');
  assert.match(body.split('\n')[0], /R1230 goes live Wed, Dec 30, 7:30 AM IST unless you stop it/);
  assert.match(body, /comment `stop R1230`/);
});

test('Reddit listings keep recent, open, safe-for-work posts only', async () => {
  const { parseListing } = await import('../lib/reddit.ts');
  const now = 1_800_000_000;
  const post = (o: Record<string, unknown>) => ({ kind: 't3', data: { permalink: '/r/LongDistance/comments/abc/games_for_a_call', subreddit: 'LongDistance', title: 'Games for a call?', selftext: 'Ideas?', created_utc: now - 3600, num_comments: 2, ...o } });
  const got = parseListing({ data: { children: [post({}), post({ over_18: true }), post({ locked: true }), post({ created_utc: now - 20 * 86400 }), { kind: 't1', data: {} }] } }, now);
  assert.equal(got.length, 1);
  assert.equal(got[0].url, 'https://www.reddit.com/r/LongDistance/comments/abc/games_for_a_call/');
});

test('the report says how many rewrites a script took, or how many failed', () => {
  const base: DayReport = { day: '2026-12-28', post: null, checks: [], engineerIssue: null, threads: [], creators: [], seo: null, week: null, calls: 12, errors: [] };
  const passed = renderReport({ ...base, post: { code: 'R1230', format: 'this-or-that', hook: 'Guess their 5 picks', score: 8, mode: 'draft', dueAt: '2026-12-30T00:30:00.000Z', notes: [], criticNotes: [], rounds: 2 } });
  assert.match(passed.body, /passed after 2 rewrites from its notes/);
  const dropped = renderReport({ ...base, post: { code: 'R1230', format: 'this-or-that', hook: '', score: 0, mode: 'dropped', dueAt: null, notes: [], criticNotes: ['Hook is generic'], rounds: 4 } });
  assert.match(dropped.body, /both drafts and 4 rewrites made from its notes/);
});

test('numbers the writer puts in front of a screen are taken off', async () => {
  const { stripNumber } = await import('../agents/writer.ts');
  for (const t of ['2. Text or call?', '#2 Text or call?', '(2) Text or call?', '2) Text or call?', 'Q2: Text or call?', '2 - Text or call?']) assert.equal(stripNumber(t), 'Text or call?', t);
  assert.equal(stripNumber('3 a.m. snack or sunrise walk?'), '3 a.m. snack or sunrise walk?');
  assert.equal(stripNumber('1.5 hours or 2?'), '1.5 hours or 2?');
  assert.equal(stripNumber('Text or call?'), 'Text or call?');
});

test('Buffer input errors keep the reason, not the echoed post', async () => {
  const { readableError } = await import('../lib/buffer.ts');
  const m = 'Variable "$input" got invalid value { channelId: "x", text: "Send this; no context" }; Field "mode" of required type "ShareMode!" was not provided.';
  assert.equal(readableError(m), 'Buffer rejected the post: Field "mode" of required type "ShareMode!" was not provided.');
  assert.equal(readableError('Unauthorized'), 'Unauthorized');
});

test('a Buffer draft still sends a mode', async () => {
  const calls: Record<string, unknown>[] = [];
  const old = globalThis.fetch; process.env.BUFFER_API_KEY = 'test-key-123456';
  globalThis.fetch = (async (_u: string, init: RequestInit) => { calls.push(JSON.parse(String(init.body)).variables.input); return new Response(JSON.stringify({ data: { createPost: { post: { id: 'p1' } } } }), { status: 200 }); }) as typeof fetch;
  try {
    const { createPost } = await import('../lib/buffer.ts');
    const r = await createPost({ channelId: 'c', text: 't', draft: true, dueAt: null, assets: [], metadata: {} });
    assert.ok(r.ok);
    assert.equal(calls[0].mode, 'addToQueue'); assert.equal(calls[0].saveToDraft, true); assert.equal(calls[0].dueAt, undefined);
  } finally { globalThis.fetch = old; delete process.env.BUFFER_API_KEY; }
});

test('posting is on unless AUTO_POST is off', async () => {
  const { autoPost } = await import('../config.ts');
  const old = process.env.AUTO_POST;
  try {
    delete process.env.AUTO_POST; assert.equal(autoPost(), true);
    process.env.AUTO_POST = ''; assert.equal(autoPost(), true);
    process.env.AUTO_POST = 'off'; assert.equal(autoPost(), false);
    process.env.AUTO_POST = ' OFF '; assert.equal(autoPost(), false);
  } finally { if (old === undefined) delete process.env.AUTO_POST; else process.env.AUTO_POST = old; }
});

test('the pin board is picked by name, then the first one', async () => {
  const { pickBoard } = await import('../lib/buffer.ts');
  const boards = [{ serviceId: '1', name: 'Recipes' }, { serviceId: '2', name: 'Date night ideas' }, { serviceId: '3', name: 'Nod Twice' }];
  assert.equal(pickBoard(boards)?.serviceId, '3');
  assert.equal(pickBoard(boards.slice(0, 2))?.serviceId, '2');
  assert.equal(pickBoard(boards.slice(0, 1))?.serviceId, '1');
  assert.equal(pickBoard([]), null);
  assert.equal(pickBoard(boards, '9')?.serviceId, '9');
});

test('blog posts link to the game as /play', async () => {
  const { gameLinks } = await import('../lib/blog.ts');
  assert.equal(gameLinks('[start a game](https://play.nodtwice.com/) and [again](https://play.nodtwice.com)'), '[start a game](/play) and [again](/play)');
  assert.equal(gameLinks('[go](https://play.nodtwice.com/room?x=1)'), '[go](/play)');
  assert.equal(gameLinks('[blog](/blog/a) and [home](https://www.nodtwice.com/)'), '[blog](/blog/a) and [home](https://www.nodtwice.com/)');
  assert.equal(gameLinks('[start](/play)'), '[start](/play)');
});

test('a second run on the same day makes no second post', async () => {
  const { alreadyPosted } = await import('../lib/state.ts');
  const s = emptyState();
  const post = (date: string, status: string) => ({ code: 'R1230', date, format: 'game-card', hook: 'x', buffer: {}, dueAt: null, status, score: 7 }) as never;
  assert.equal(alreadyPosted(s, '2026-12-28'), null);
  s.posts.push(post('2026-12-28', 'dropped'));
  assert.equal(alreadyPosted(s, '2026-12-28'), null, 'a dropped post can be retried');
  s.posts.push(post('2026-12-28', 'scheduled'));
  assert.equal(alreadyPosted(s, '2026-12-28')?.status, 'scheduled');
  assert.equal(alreadyPosted(s, '2026-12-29'), null);
});
