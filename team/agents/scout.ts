// Scout: finds recent Reddit threads where couples ask for games or questions, and drafts a helpful
// reply for each. Once a week it also looks for small couple creators for the Valentine's push.
// It never posts or messages anyone: the founder sends what he wants from his own accounts.
import { PLAY } from '../config.ts';
import { askJson, arr, obj, str } from '../lib/claude.ts';
import type { TeamState } from '../lib/state.ts';
import { BRAND } from './brand.ts';

export interface Thread { url: string; subreddit: string; title: string; why: string; reply: string }
export interface Creator { name: string; platform: string; url: string; why: string; note: string }

export async function findThreads(state: TeamState): Promise<Thread[]> {
  const r = await askJson<{ threads: Thread[] }>({
    system: `${BRAND}\n\nYou are the scout for Nod Twice. You find Reddit threads where a couple is asking for games, questions or date-night ideas, and you draft a reply a kind, helpful person would write. Rules for replies: answer the question first with three or four genuinely useful ideas that work without any app; mention Nod Twice at most once, at the end, as "I made a free one for two phones, ${PLAY}", and say plainly that you made it; no marketing words; follow the subreddit's spirit. Skip threads older than 14 days, threads about breakups, abuse or anything sad, and subreddits that ban self-promotion.`,
    prompt: `Search Reddit for threads from the last 14 days in subreddits such as r/LongDistance, r/LDR, r/relationship_advice, r/datingoverthirty, r/Marriage and r/dating where someone asks for couples games, questions to ask a partner, or date night ideas at home or on a call. Return up to 5 of the best, newest first. Leave out these links, already handled:\n${state.seenThreads.slice(-100).join('\n') || 'none'}`,
    schema: obj({ threads: arr(obj({ url: str('The thread link exactly as found'), subreddit: str(), title: str(), why: str('Why this thread is a fit, in one line'), reply: str('The draft reply') })) }),
    webSearch: { allowedDomains: ['reddit.com'], maxUses: 6 }, effort: 'medium',
  });
  return r.threads.filter(t => /^https:\/\/(www\.|old\.)?reddit\.com\/r\/[^/]+\/comments\//.test(t.url) && !state.seenThreads.includes(t.url)).slice(0, 5);
}

export async function findCreators(): Promise<Creator[]> {
  const r = await askJson<{ creators: Creator[] }>({
    system: `${BRAND}\n\nYou find small couple creators (about 5,000 to 50,000 followers) on Instagram and YouTube who post relationship, date-night or long-distance content and might try Nod Twice for a free Couple Pass. You draft a short, warm first note the founder can send himself.`,
    prompt: 'Search for couple creators who post couples questions, date night ideas or long-distance relationship content, posting in English, active in the last month. Skip anyone who posts adult content or sells explicit products. Return up to 6. For each, write a note under 80 words: who the founder is (an indie maker of a free couples game), what Nod Twice is, the offer (a free Couple Pass to try it, no obligation to post), and an easy way to say no. Follower counts from search can be wrong, so say "about" and the founder will check.',
    schema: obj({ creators: arr(obj({ name: str(), platform: str(), url: str('Profile link exactly as found'), why: str('One line: their content and rough follower count'), note: str() })) }),
    webSearch: { maxUses: 6 }, effort: 'medium',
  });
  return r.creators.filter(c => /^https:\/\/(www\.)?(instagram\.com|youtube\.com)\//.test(c.url)).slice(0, 6);
}
