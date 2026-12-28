import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVENTS, Stats, isPersonOpening } from '../server/stats';

describe('usage counts', () => {
  it('counts daily totals and works out the two funnel rates', () => {
    let day = new Date('2026-11-01T10:00:00Z');
    const s = new Stats(undefined, () => day);
    s.count('created'); s.count('created'); s.count('joined');
    s.count('nights'); s.count('finished');
    day = new Date('2026-11-02T09:00:00Z');
    s.count('created'); s.count('joined'); s.count('nights');
    const r = s.report();
    expect(r.days.map(d => d.day)).toEqual(['2026-11-02', '2026-11-01']);
    expect(r.total.created).toBe(3);
    expect(r.funnel.partnerJoinRate).toBe(67);
    expect(r.funnel.nightFinishRate).toBe(50);
  });
  it('ignores unknown events and keeps only totals, never anything about a person or a night', () => {
    const s = new Stats();
    s.count('level7' as never); s.count('created');
    const r = s.report();
    expect(Object.keys(r.total)).toEqual(['created']);
    for (const day of r.days) for (const k of Object.keys(day)) expect(k === 'day' || k in EVENTS).toBe(true);
    expect(Object.keys(EVENTS).join(' ')).not.toMatch(/level|vote|card|curious|ceiling|ip|name|code/i);
  });
  it('forgets days older than 120 days', () => {
    let day = new Date('2026-01-01T00:00:00Z');
    const s = new Stats(undefined, () => day);
    s.count('landing');
    day = new Date('2026-06-01T00:00:00Z');
    s.count('landing');
    expect(s.report(365).days.map(d => d.day)).toEqual(['2026-06-01']);
  });
  it('survives a restart when STATS_FILE is set', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'stats-')), 'sub', 'stats.json');
    const a = new Stats(file); a.count('created'); a.count('joined'); a.save();
    expect(JSON.parse(readFileSync(file, 'utf8'))).toBeTruthy();
    const b = new Stats(file);
    expect(b.report().total).toEqual({ created: 1, joined: 1 });
  });
});

describe('who counts as a visit', () => {
  const phone = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
  const open = { 'user-agent': phone, 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' };
  it('counts a person opening the page, also from an in-app browser or an older browser without fetch headers', () => {
    expect(isPersonOpening('GET', open)).toBe(true);
    expect(isPersonOpening('GET', { 'user-agent': phone })).toBe(true);
    expect(isPersonOpening('GET', { ...open, 'user-agent': phone + ' Instagram 312.0.0.0' })).toBe(true);
    expect(isPersonOpening('GET', { ...open, 'user-agent': phone + ' [FB_IAB/FB4A;FBAV/440.0]' })).toBe(true);
  });
  it('leaves out the game caching its own page in the background, prefetches and HEAD checks', () => {
    expect(isPersonOpening('GET', { 'user-agent': phone, 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors' })).toBe(false);
    expect(isPersonOpening('GET', { ...open, 'sec-purpose': 'prefetch;prerender' })).toBe(false);
    expect(isPersonOpening('HEAD', open)).toBe(false);
  });
  it('leaves out link previews, crawlers, monitors, scripts and the team check', () => {
    for (const ua of ['WhatsApp/2.23.20.0', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'TelegramBot (like TwitterBot)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0 Safari/537.36',
      'UptimeRobot/2.0', 'curl/8.5.0', 'python-requests/2.31', 'NodTwiceTeam/1 (engineer)', ''])
      expect(isPersonOpening('GET', { 'user-agent': ua }), ua).toBe(false);
  });
});
