// One way for every agent to call Claude: JSON out, checked before use, with a call budget per run.
import Anthropic from '@anthropic-ai/sdk';
import { MODEL } from '../config.ts';

let calls = 0;
const MAX_CALLS = Number(process.env.TEAM_MAX_CALLS || 30);

export const claudeConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

let client: Anthropic | null = null;
const api = () => (client ||= new Anthropic());

export type Effort = 'low' | 'medium' | 'high';

export interface AskOptions {
  system: string;
  prompt: string;
  /** JSON Schema for the reply. Every object needs additionalProperties: false and required. */
  schema: Record<string, unknown>;
  effort?: Effort;
  /** Pictures for the critic's look at a finished video: PNG files as base64. */
  images?: string[];
  /** Lets Claude search the web, limited to these sites. */
  webSearch?: { allowedDomains?: string[]; maxUses?: number };
  maxTokens?: number;
}

export class ClaudeError extends Error {}

/** Asks Claude and returns the parsed JSON reply. Throws ClaudeError when there is no usable answer. */
export async function askJson<T>(o: AskOptions): Promise<T> {
  if (!claudeConfigured()) throw new ClaudeError('ANTHROPIC_API_KEY is not set');
  if (++calls > MAX_CALLS) throw new ClaudeError(`call budget of ${MAX_CALLS} for this run is used up`);
  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [
    ...(o.images || []).map(data => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png' as const, data } })),
    { type: 'text', text: o.prompt },
  ];
  const stream = api().beta.messages.stream({
    model: MODEL,
    max_tokens: o.maxTokens ?? 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: o.system,
    messages: [{ role: 'user', content }],
    output_config: { effort: o.effort ?? 'medium', format: { type: 'json_schema', schema: o.schema } },
    ...(o.webSearch ? { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: o.webSearch.maxUses ?? 5, ...(o.webSearch.allowedDomains ? { allowed_domains: o.webSearch.allowedDomains } : {}) }] } : {}),
  } as Anthropic.Beta.Messages.MessageCreateParamsStreaming);
  const msg = await stream.finalMessage();
  if (msg.stop_reason !== 'end_turn') throw new ClaudeError(`no usable answer (stop reason: ${msg.stop_reason})`);
  const text = msg.content.filter(b => b.type === 'text').map(b => (b as { text: string }).text).join('').trim();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ClaudeError('the answer was not valid JSON');
  }
}

export const callsUsed = () => calls;

/** Helper for writing schemas: an object whose every listed property is required. */
export const obj = (properties: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });
export const str = (description?: string) => ({ type: 'string', ...(description ? { description } : {}) });
export const arr = (items: unknown, description?: string) => ({ type: 'array', items, ...(description ? { description } : {}) });
