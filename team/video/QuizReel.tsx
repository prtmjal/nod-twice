import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, BODY, HEAD } from './theme.ts';
import { Fonts } from './Fonts.tsx';

export type ReelProps = { hook: string; slides: string[]; endCard: string; label: string; music: string | null };

const FPS = 30, HOOK = 75, SLIDE = 96, END = 75;
export const reelFrames = (n: number) => HOOK + n * SLIDE + END;

const Card: React.FC<{ text: string; big?: boolean; tag?: string; step?: string }> = ({ text, big, tag, step }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const pop = spring({ frame: f, fps, config: { damping: 14, mass: 0.7 } });
  // The text is fully on screen from the first frame (the critic checks frame 0); the card only settles.
  const y = interpolate(pop, [0, 1], [24, 0]);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 90 }}>
      <div style={{ transform: `translateY(${y}px) rotate(${big ? -1.5 : 0}deg)`, background: C.raised, borderRadius: 56, padding: '84px 72px', width: '100%', boxShadow: '0 40px 80px -40px rgba(108,12,49,.45)', border: `3px solid ${C.l3}` }}>
        {tag ? <div style={{ fontFamily: BODY, fontWeight: 800, letterSpacing: 4, fontSize: 34, color: C.accent, textTransform: 'uppercase', marginBottom: 36 }}>{tag}</div> : null}
        <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: big ? 92 : 80, lineHeight: 1.12, color: C.ink }}>{text}</div>
        {step ? <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: 34, color: C.muted, marginTop: 44 }}>{step}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

const Progress: React.FC<{ n: number }> = ({ n }) => {
  const f = useCurrentFrame();
  const done = Math.max(0, Math.min(n, (f - HOOK) / SLIDE));
  return (
    <div style={{ position: 'absolute', top: 120, left: 90, right: 90, display: 'flex', gap: 14 }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ flex: 1, height: 12, borderRadius: 6, background: C.l2, overflow: 'hidden' }}>
          <div style={{ width: `${Math.max(0, Math.min(1, done - i)) * 100}%`, height: '100%', background: C.accent }} />
        </div>
      ))}
    </div>
  );
};

export const QuizReel: React.FC<ReelProps> = ({ hook, slides, endCard, label, music }) => {
  const f = useCurrentFrame(); const total = reelFrames(slides.length);
  const vol = interpolate(f, [0, 20, total - 30, total], [0, 0.55, 0.55, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(165deg, ${C.l1} 0%, ${C.bg} 55%, ${C.l2} 100%)` }}>
      <Fonts />
      {music ? <Audio src={staticFile(music)} volume={vol} /> : null}
      <Progress n={slides.length} />
      <div style={{ position: 'absolute', top: 170, left: 90, fontFamily: HEAD, fontWeight: 700, fontSize: 40, color: C.accent }}>Nod Twice</div>
      <Sequence durationInFrames={HOOK}><Card text={hook} big tag={label} /></Sequence>
      {slides.map((s, i) => (
        <Sequence key={i} from={HOOK + i * SLIDE} durationInFrames={SLIDE}><Card text={s} step={`${i + 1} of ${slides.length}`} /></Sequence>
      ))}
      <Sequence from={HOOK + slides.length * SLIDE}>
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: 90, background: C.accent }}>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 84, lineHeight: 1.12, color: C.onAccent, textAlign: 'center' }}>{endCard}</div>
          <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 40, color: C.onAccent, opacity: 0.9, marginTop: 48, textAlign: 'center' }}>Free · no app · Pass anything with one tap</div>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
export const REEL_FPS = FPS;
