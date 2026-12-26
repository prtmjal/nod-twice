// Video editor: renders the approved script as a 9:16 Reel with original music, plus a Pinterest pin,
// and takes three frames for the critic to look at.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { ROOT } from '../lib/blog.ts';
import type { Script } from '../lib/rules.ts';
import { publicCards, pickForDay } from '../lib/cards.ts';
import { writeMusic } from '../video/music.ts';
import { reelFrames } from '../video/QuizReel.tsx';

const HERE = join(ROOT, 'team');
const PUBLIC = join(HERE, 'video', 'public');
let served: string | null = null;

async function serveUrl() {
  if (served) return served;
  mkdirSync(PUBLIC, { recursive: true });
  const fonts = join(ROOT, 'node_modules', '@fontsource-variable');
  copyFileSync(join(fonts, 'bricolage-grotesque', 'files', 'bricolage-grotesque-latin-wght-normal.woff2'), join(PUBLIC, 'bricolage.woff2'));
  copyFileSync(join(fonts, 'figtree', 'files', 'figtree-latin-wght-normal.woff2'), join(PUBLIC, 'figtree.woff2'));
  served = await bundle({ entryPoint: join(HERE, 'video', 'index.ts'), publicDir: PUBLIC });
  return served;
}

export interface Rendered { video: string; pin: string; frames: string[] }

export async function renderPost(s: Script, outDir: string, code: string): Promise<Rendered> {
  mkdirSync(outDir, { recursive: true });
  const seconds = reelFrames(s.slides.length) / 30 + 1;
  const music = `music-${code}.wav`;
  // The music has to be in public before bundling, so write it first and bundle again for each post.
  mkdirSync(PUBLIC, { recursive: true });
  writeMusic(join(PUBLIC, music), seconds, code.charCodeAt(code.length - 1));
  served = null;
  const url = await serveUrl();
  const props = { hook: s.hook, slides: s.slides, endCard: s.endCard, label: 'Send this to your partner', music };
  const comp = await selectComposition({ serveUrl: url, id: 'QuizReel', inputProps: props });
  const video = join(outDir, `${code}.mp4`);
  await renderMedia({ composition: comp, serveUrl: url, codec: 'h264', outputLocation: video, inputProps: props, crf: 20, audioBitrate: '192k' });
  const frames: string[] = [];
  for (const [i, frame] of [0, Math.floor(comp.durationInFrames / 2), comp.durationInFrames - 5].entries()) {
    const out = join(outDir, `${code}-frame${i}.png`);
    await renderStill({ composition: comp, serveUrl: url, output: out, frame, inputProps: props, scale: 0.5 });
    frames.push(readFileSync(out).toString('base64'));
  }
  const pinProps = { title: s.pinTitle, lines: pinLines(s, code), footer: 'nodtwice.com · free couples game for two phones' };
  const pinComp = await selectComposition({ serveUrl: url, id: 'Pin', inputProps: pinProps });
  const pin = join(outDir, `${code}-pin.png`);
  await renderStill({ composition: pinComp, serveUrl: url, output: pin, inputProps: pinProps });
  return { video, pin, frames };
}

function pinLines(s: Script, code: string) {
  const fromScript = s.slides.slice(0, 3);
  return fromScript.length >= 3 ? fromScript : [...fromScript, ...pickForDay(publicCards(), code, 3).map(c => c.text)].slice(0, 3);
}
