// Critic: checks every script against the rules, then scores it; and looks at the finished video's frames.
import { PASS_SCORE } from '../config.ts';
import { askJson, arr, obj, str } from '../lib/claude.ts';
import { checkScript, type Script } from '../lib/rules.ts';
import { blogPosts } from '../lib/blog.ts';
import type { TeamState } from '../lib/state.ts';
import { BRAND } from './brand.ts';

export interface Verdict { pass: boolean; score: number; problems: string[] }

const SCORE = obj({
  score: { type: 'integer', description: '1 to 10. 7 means good enough to post; 9 means likely to be sent between partners.' },
  problems: arr(str('A specific fix, in one sentence.')),
});

export async function reviewScript(s: Script, state: TeamState): Promise<Verdict> {
  const rules = checkScript(s, state.recentLines.map(l => l.text), blogPosts().map(p => p.slug));
  if (rules.length) return { pass: false, score: 0, problems: rules };
  const v = await askJson<{ score: number; problems: string[] }>({
    system: `${BRAND}\n\nYou are the critic for the Nod Twice team. You are hard to please. You pass a post only if a real couple scrolling at night would stop, answer it out loud, and send it to their partner. You also catch anything that breaks the rules, sounds like an ad, or repeats a tired couples-content cliche.`,
    prompt: `Score this script.\n\n${JSON.stringify(s, null, 2)}\n\nCheck: does the first screen stop the scroll on its own? Is every screen readable in about 3 seconds? Would someone send it to their partner? Is it on-brand and within every rule? Is the caption natural, not salesy? List only the problems that matter, most important first. No problems means an empty list.`,
    schema: SCORE, effort: 'medium',
  });
  return { pass: v.score >= PASS_SCORE, score: v.score, problems: v.problems };
}

const LOOK = obj({
  ok: { type: 'boolean', description: 'True if the video is fit to post as it is.' },
  problems: arr(str('A specific problem you can see.')),
});

/** Looks at three frames of the rendered video: the first, the middle and the last. */
export async function reviewFrames(frames: string[], s: Script): Promise<Verdict> {
  const v = await askJson<{ ok: boolean; problems: string[] }>({
    system: `${BRAND}\n\nYou are the critic for the Nod Twice team, checking a finished video before it is queued.`,
    prompt: `These are the first, middle and last frames of a 9:16 Reel made from this script: ${JSON.stringify({ hook: s.hook, endCard: s.endCard })}.\nCheck that text is readable on a phone, nothing is cut off at the edges, the hook is on screen in the first frame, the colours have enough contrast, and nothing looks broken. Fit to post only if all of that holds.`,
    images: frames, schema: LOOK, effort: 'low',
  });
  return { pass: v.ok, score: v.ok ? 10 : 0, problems: v.problems };
}
