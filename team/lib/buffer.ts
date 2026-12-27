// Buffer's public API (GraphQL at https://api.buffer.com, uploads at https://uploads.buffer.com).
// Needs BUFFER_API_KEY from a Buffer account used only for Nod Twice. Without it the publisher keeps
// the finished files as workflow downloads and posts nothing. Field names follow developers.buffer.com.
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';

const ENDPOINT = 'https://api.buffer.com';
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };
export const bufferConfigured = () => (process.env.BUFFER_API_KEY || '').trim().length > 10;
const key = () => (process.env.BUFFER_API_KEY || '').trim();

export async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<Result<T>> {
  if (!bufferConfigured()) return { ok: false, error: 'BUFFER_API_KEY is not set' };
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key()}` },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = (await res.json().catch(() => null)) as { data?: T; errors?: { message?: string }[] } | null;
    if (!res.ok) return { ok: false, error: `Buffer answered ${res.status}${body?.errors?.[0]?.message ? `: ${body.errors[0].message}` : ''}` };
    if (body?.errors?.length) return { ok: false, error: body.errors.map(e => readableError(e.message ?? 'error')).join('; ').slice(0, 600) };
    if (!body?.data) return { ok: false, error: 'Buffer sent no data' };
    return { ok: true, data: body.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** GraphQL repeats the whole rejected input before saying what was wrong with it; keep only the reason. */
export function readableError(m: string): string {
  if (!/^Variable "\$\w+" got invalid value/.test(m)) return m;
  const reason = m.slice(m.lastIndexOf('; ') + 2).trim();
  return reason && reason !== m ? `Buffer rejected the post: ${reason}` : m;
}

export interface Channel { id: string; name: string; service: string }

export async function loadChannels(): Promise<Result<{ organizationId: string; channels: Channel[] }>> {
  const acct = await graphql<{ account: { organizations: { id: string }[] } }>('query { account { organizations { id } } }');
  if (!acct.ok) return acct;
  const organizationId = process.env.BUFFER_ORGANIZATION_ID?.trim() || acct.data.account?.organizations?.[0]?.id;
  if (!organizationId) return { ok: false, error: 'No Buffer organization found' };
  const ch = await graphql<{ channels: Channel[] }>('query Channels($input: ChannelsInput!) { channels(input: $input) { id name service } }', { input: { organizationId } });
  if (!ch.ok) return ch;
  return { ok: true, data: { organizationId, channels: ch.data.channels ?? [] } };
}

export const channelFor = (channels: Channel[], service: 'instagram' | 'youtube' | 'pinterest') =>
  channels.find(c => c.service?.toLowerCase() === service) ?? null;

const b64 = (s: string) => Buffer.from(s).toString('base64');

/** Uploads a local file (up to 100 MB) in one request and waits until Buffer has processed it. Returns the asset id. */
export async function uploadFile(path: string, organizationId: string): Promise<Result<{ id: string; type: string }>> {
  if (!bufferConfigured()) return { ok: false, error: 'BUFFER_API_KEY is not set' };
  const size = statSync(path).size;
  if (size > 100 * 1024 * 1024) return { ok: false, error: 'file is over 100 MB' };
  try {
    const res = await fetch('https://uploads.buffer.com/uploads', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key()}`, 'tus-resumable': '1.0.0', 'content-type': 'application/offset+octet-stream',
        'upload-length': String(size), 'upload-metadata': `filename ${b64(basename(path))},organizationId ${b64(organizationId)}`,
      },
      body: readFileSync(path),
      signal: AbortSignal.timeout(180_000),
    });
    const body = (await res.json().catch(() => null)) as { id?: string; type?: string; status?: string; message?: string } | null;
    if (res.status !== 201 || !body?.id) return { ok: false, error: `upload refused (${res.status}${body?.message ? `: ${body.message}` : ''})` };
    if (body.status !== 'ready') {
      const ready = await waitReady(body.id, organizationId);
      if (!ready.ok) return ready;
    }
    return { ok: true, data: { id: body.id, type: body.type || 'video' } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

async function waitReady(id: string, organizationId: string): Promise<Result<true>> {
  let wait = 5000;
  for (let i = 0; i < 8; i++) {
    await new Promise(r => setTimeout(r, wait));
    const q = await graphql<{ assets: { edges: { node: { id: string; status: string } }[] } }>(
      'query Assets($input: AssetsInput!) { assets(input: $input) { edges { node { id status } } } }',
      { input: { organizationId, ids: [id] } });
    if (!q.ok) return q;
    const status = q.data.assets?.edges?.[0]?.node?.status;
    if (status === 'ready') return { ok: true, data: true };
    if (status === 'failed') return { ok: false, error: 'Buffer could not process the file' };
    wait = Math.min(60_000, wait * 2);
  }
  return { ok: false, error: 'Buffer was still processing the file after about 8 minutes' };
}

/**
 * Creates one post. With draft true it is saved as a Buffer draft and never published.
 * With draft false it is scheduled for dueAt and Buffer publishes it then.
 */
export async function createPost(input: {
  channelId: string; text: string; draft: boolean; dueAt: string | null;
  assets: unknown[]; metadata: Record<string, unknown>;
}): Promise<Result<{ id: string }>> {
  // Buffer needs a mode on every post, drafts included; a draft uses the queue mode and is never sent.
  const vars: Record<string, unknown> = { channelId: input.channelId, text: input.text, schedulingType: 'automatic', assets: input.assets, metadata: input.metadata };
  if (input.draft) { vars.mode = 'addToQueue'; vars.saveToDraft = true; }
  else { vars.mode = 'customScheduled'; vars.dueAt = input.dueAt; }
  const res = await graphql<{ createPost: { post?: { id: string }; message?: string } }>(
    `mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } }
    }`, { input: vars });
  if (!res.ok) return res;
  const p = res.data.createPost;
  return p?.post?.id ? { ok: true, data: { id: p.post.id } } : { ok: false, error: p?.message ?? 'Buffer did not create the post' };
}

export interface Board { serviceId: string; name: string }

/** The Pinterest boards of the connected Pinterest account, read from the channel's own settings in Buffer. */
export async function pinterestBoards(organizationId: string, channelId: string): Promise<Result<Board[]>> {
  const res = await graphql<{ channels: { id: string; metadata?: { boards?: Board[] } | null }[] }>(
    `query Boards($input: ChannelsInput!) { channels(input: $input) { id metadata { __typename ... on PinterestMetadata { boards { serviceId name } } } } }`,
    { input: { organizationId } });
  if (!res.ok) return res;
  const boards = res.data.channels?.find(c => c.id === channelId)?.metadata?.boards ?? [];
  return { ok: true, data: boards.filter(b => b?.serviceId) };
}

/** PINTEREST_BOARD_ID if it's set, else a board named for the game or for couples, else the first board. */
export function pickBoard(boards: Board[], wanted?: string): Board | null {
  if (wanted) return boards.find(b => b.serviceId === wanted) ?? { serviceId: wanted, name: wanted };
  return boards.find(b => /nod\s*twice/i.test(b.name)) ?? boards.find(b => /couple|date\s*night|relationship/i.test(b.name)) ?? boards[0] ?? null;
}

/** Removes a queued or draft post, so it never goes out. */
export async function deletePost(id: string): Promise<Result<true>> {
  const res = await graphql<{ deletePost: { __typename?: string; message?: string } }>(
    `mutation DeletePost($input: DeletePostInput!) {
      deletePost(input: $input) { __typename ... on MutationError { message } }
    }`, { input: { id } });
  if (!res.ok) return res;
  return res.data.deletePost?.message ? { ok: false, error: res.data.deletePost.message } : { ok: true, data: true };
}
