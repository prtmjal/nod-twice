import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, BODY, HEAD } from './theme.ts';
import { Fonts } from './Fonts.tsx';

export type PinProps = { title: string; lines: string[]; footer: string };

export const Pin: React.FC<PinProps> = ({ title, lines, footer }) => (
  <AbsoluteFill style={{ background: `linear-gradient(170deg, ${C.l1}, ${C.bg} 60%, ${C.l2})`, padding: 80 }}>
    <Fonts />
    <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 40, color: C.accent }}>Nod Twice</div>
    <div style={{ fontFamily: HEAD, fontWeight: 800, fontSize: 92, lineHeight: 1.05, color: C.ink, marginTop: 40 }}>{title}</div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26, marginTop: 56 }}>
      {lines.slice(0, 3).map((l, i) => (
        <div key={i} style={{ background: C.raised, borderRadius: 32, padding: '34px 40px', border: `3px solid ${C.l3}`, fontFamily: BODY, fontWeight: 650, fontSize: 40, lineHeight: 1.25, color: C.ink }}>{l}</div>
      ))}
    </div>
    <div style={{ position: 'absolute', bottom: 70, left: 80, right: 80, fontFamily: BODY, fontWeight: 700, fontSize: 32, color: C.muted }}>{footer}</div>
  </AbsoluteFill>
);
