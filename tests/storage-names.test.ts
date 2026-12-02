import { describe, expect, it } from 'vitest';

class MemStorage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

describe('old storage names', async () => {
  const { moveOldKeys } = await import('../src/storage-names');

  it('moves every tad. key to nod. and removes the old one', () => {
    const s = new MemStorage();
    s.setItem('tad.progress', '{"v":1,"sessions":3}'); s.setItem('tad.passes', '["code"]'); s.setItem('other', 'x');
    moveOldKeys(s as unknown as Storage);
    expect(s.getItem('nod.progress')).toBe('{"v":1,"sessions":3}');
    expect(s.getItem('nod.passes')).toBe('["code"]');
    expect(s.getItem('tad.progress')).toBeNull();
    expect(s.getItem('other')).toBe('x');
  });

  it('keeps a value already saved under the new name', () => {
    const s = new MemStorage();
    s.setItem('tad.name', 'old'); s.setItem('nod.name', 'new');
    moveOldKeys(s as unknown as Storage);
    expect(s.getItem('nod.name')).toBe('new');
    expect(s.getItem('tad.name')).toBeNull();
  });

  it('is a no-op the second time', () => {
    const s = new MemStorage(); s.setItem('tad.vibe', 'rose');
    moveOldKeys(s as unknown as Storage); moveOldKeys(s as unknown as Storage);
    expect([...s.m.entries()]).toEqual([['nod.vibe', 'rose']]);
  });
});
