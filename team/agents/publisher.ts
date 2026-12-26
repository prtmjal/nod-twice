// Publisher: puts the approved Reel on Instagram and YouTube and the pin on Pinterest through Buffer.
// Until the founder turns AUTO_POST on, everything is saved as a Buffer draft and nothing is published.
import { LEAD_DAYS, POST_TIME_UTC, SITE, autoPost } from '../config.ts';
import { bufferConfigured, channelFor, createPost, loadChannels, uploadFile } from '../lib/buffer.ts';
import type { Script } from '../lib/rules.ts';
import type { Rendered } from './editor.ts';

export interface Published { buffer: Record<string, string>; dueAt: string | null; mode: 'draft' | 'scheduled' | 'not-sent'; notes: string[] }

export function dueAtFor(day: string): string {
  const d = new Date(`${day}T${POST_TIME_UTC}:00Z`);
  d.setUTCDate(d.getUTCDate() + LEAD_DAYS);
  return d.toISOString();
}

export async function publish(s: Script, r: Rendered, day: string): Promise<Published> {
  const notes: string[] = [];
  if (!bufferConfigured()) return { buffer: {}, dueAt: null, mode: 'not-sent', notes: ['Buffer is not connected yet, so the files are only in this run\u2019s downloads.'] };
  const live = autoPost();
  const dueAt = live ? dueAtFor(day) : null;
  const ch = await loadChannels();
  if (!ch.ok) return { buffer: {}, dueAt: null, mode: 'not-sent', notes: [`Buffer: ${ch.error}`] };
  const { organizationId, channels } = ch.data;
  const out: Record<string, string> = {};
  const caption = `${s.caption}\n\n${s.hashtags.map(h => `#${h}`).join(' ')}`;

  const ig = channelFor(channels, 'instagram'), yt = channelFor(channels, 'youtube'), pin = channelFor(channels, 'pinterest');
  if (ig || yt) {
    const vid = await uploadFile(r.video, organizationId);
    if (!vid.ok) notes.push(`Video upload: ${vid.error}`);
    else {
      if (ig) {
        const p = await createPost({ channelId: ig.id, text: caption, draft: !live, dueAt, assets: [{ video: { id: vid.data.id, metadata: { thumbnailOffset: 0 } } }], metadata: { instagram: { type: 'reel', shouldShareToFeed: true, isAiGenerated: false } } });
        p.ok ? (out.instagram = p.data.id) : notes.push(`Instagram: ${p.error}`);
      } else notes.push('No Instagram channel in Buffer.');
      if (yt) {
        const p = await createPost({ channelId: yt.id, text: caption, draft: !live, dueAt, assets: [{ video: { id: vid.data.id } }], metadata: { youtube: { type: 'short', title: s.youtubeTitle, categoryId: '24', madeForKids: false, privacy: 'public', notifySubscribers: true } } });
        p.ok ? (out.youtube = p.data.id) : notes.push(`YouTube: ${p.error}`);
      } else notes.push('No YouTube channel in Buffer.');
    }
  }
  const board = process.env.PINTEREST_BOARD_ID?.trim();
  if (pin && board) {
    const img = await uploadFile(r.pin, organizationId);
    if (!img.ok) notes.push(`Pin upload: ${img.error}`);
    else {
      const link = s.blogSlug ? `${SITE}/blog/${s.blogSlug}` : SITE;
      const p = await createPost({ channelId: pin.id, text: s.pinDescription, draft: !live, dueAt, assets: [{ image: { id: img.data.id, metadata: { altText: s.pinTitle } } }], metadata: { pinterest: { boardServiceId: board, title: s.pinTitle, url: link } } });
      p.ok ? (out.pinterest = p.data.id) : notes.push(`Pinterest: ${p.error}`);
    }
  } else if (pin) notes.push('Pinterest is connected, but PINTEREST_BOARD_ID is not set, so no pin was made.');
  return { buffer: out, dueAt, mode: Object.keys(out).length ? (live ? 'scheduled' : 'draft') : 'not-sent', notes };
}
