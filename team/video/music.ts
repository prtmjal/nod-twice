// An original soft background track, made in code for each video, so there is never a licence question.
// Warm electric-piano style chords (sines with a soft attack) and a slow plucked arpeggio, 84 BPM.
import { writeFileSync } from 'node:fs';

const RATE = 44100;
const N = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// Cmaj7, Am7, Fmaj7, G6 in a comfortable middle register.
const CHORDS = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]];

export function writeMusic(path: string, seconds: number, seed = 0) {
  const len = Math.ceil(seconds * RATE), out = new Float32Array(len);
  const beat = 60 / 84, bar = beat * 4, shift = seed % 4;
  for (let i = 0; i < len; i++) {
    const t = i / RATE, b = Math.floor(t / bar), ch = CHORDS[(b + shift) % 4], tb = t - b * bar;
    let v = 0;
    const pad = Math.min(1, tb / 0.4) * Math.exp(-tb * 0.25);
    for (const m of ch) { const f = N(m); v += 0.06 * pad * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)); }
    const step = Math.floor(tb / (beat / 2)), ts = tb - step * (beat / 2), note = ch[step % 4] + 12;
    v += 0.05 * Math.exp(-ts * 5) * Math.sin(2 * Math.PI * N(note) * t);
    out[i] = v;
  }
  const fade = RATE * 1.5;
  for (let i = 0; i < len; i++) out[i] *= Math.min(1, i / fade, (len - i) / fade);
  const buf = Buffer.alloc(44 + len * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + len * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(len * 2, 40);
  for (let i = 0; i < len; i++) buf.writeInt16LE(Math.max(-1, Math.min(1, out[i])) * 32767 | 0, 44 + i * 2);
  writeFileSync(path, buf);
}
