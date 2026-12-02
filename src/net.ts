// Connection to the room server, plus everything this phone keeps for itself.
import { io, type Socket } from 'socket.io-client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { emptyProgress, type Action, type Progress, type View } from '../shared/protocol';

const K = { age: 'nod.age2', name: 'nod.name', prog: 'nod.progress', sess: 'nod.session', vibe: 'nod.vibe', mode: 'nod.mode', sound: 'nod.haptics', plain: 'nod.plain', passes: 'nod.passes' };
export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* storage blocked: keep going */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export const keys = K;

export function loadProgress(): Progress {
  try { const p = JSON.parse(store.get(K.prog) || 'null'); if (p && p.v === 1) return { ...emptyProgress(), ...p }; } catch { /* corrupt */ }
  return emptyProgress();
}
export const saveProgress = (p: Progress) => store.set(K.prog, JSON.stringify(p));

/** Couple Pass codes kept on this phone. A code is a signed receipt; it works on any phone it's typed into. */
export function loadPasses(): string[] {
  try { const a = JSON.parse(store.get(K.passes) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 5) : []; } catch { return []; }
}
function savePass(code: string) { const a = loadPasses(); if (!a.includes(code)) store.set(K.passes, JSON.stringify([...a, code].slice(-5))); }

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || 'Something went wrong. Try again.');
  return j as T;
}
export interface StoreInfo { enabled: boolean; provider?: 'stripe' | 'gumroad'; url?: string; price?: string | null }
export const shop = {
  info: null as null | Promise<StoreInfo>,
  /** Whether payments are set up on this server, and the local price label. */
  get() { return (this.info ??= fetch('/api/store').then(r => r.json()).catch(() => ({ enabled: false }))); },
  async checkout() { const { url } = await post<{ url: string }>('/api/checkout', {}); location.assign(url); },
  /** Gumroad opens in a new tab from a plain link; this only adds one to the daily checkout total. */
  countCheckout() { try { navigator.sendBeacon?.('/api/checkout'); } catch { /* counting is best-effort */ } },
  /** Gumroad: swap the license key from the receipt for a pass code. */
  async redeem(key: string) { const { code } = await post<{ code: string }>('/api/redeem', { key: key.trim() }); savePass(code); net.sendPasses(); return code; },
  /** After Stripe sends the player back with ?paid=..., swap the session for a pass code. */
  async claim(session: string) { const { code } = await post<{ code: string }>('/api/claim', { session }); savePass(code); net.sendPasses(); return code; },
  async restore(code: string) {
    const c = code.trim();
    if (!c.startsWith('TAD1.') && /^[A-Za-z0-9-]{16,64}$/.test(c) && (await this.get()).provider === 'gumroad') { await this.redeem(c); return; }
    const { ok } = await post<{ ok: boolean }>('/api/verify', { code: c });
    if (!ok) throw new Error('That pass code didn’t work. Check it and try again.');
    savePass(c); net.sendPasses();
  },
};

interface Saved { code: string; token: string; secret?: string }
const loadSaved = (): Saved | null => { try { return JSON.parse(store.get(K.sess) || 'null'); } catch { return null; } };

type Status = 'idle' | 'connecting' | 'online' | 'offline';
type Listener = () => void;

class Net {
  socket: Socket;
  view: View | null = null;
  status: Status = 'idle';
  saved: Saved | null = loadSaved();
  offset = 0; // serverTime - localTime
  private ls = new Set<Listener>();
  private snap = { view: this.view, status: this.status, saved: this.saved };
  onReact: ((r: string) => void) | null = null;
  onCelebrate: ((levels: number[]) => void) | null = null;
  onTouch: (() => void) | null = null;

  constructor() {
    this.socket = io({ autoConnect: false, transports: ['websocket', 'polling'] });
    this.socket.on('connect', () => { this.setStatus('online'); this.syncClock(); if (this.saved) this.resume(); });
    this.socket.on('disconnect', () => this.setStatus('offline'));
    this.socket.on('connect_error', () => this.setStatus('offline'));
    this.socket.on('state', (v: View) => { this.view = v; this.emit(); });
    this.socket.on('progress', (p: Progress) => saveProgress(p));
    this.socket.on('react', (r: string) => this.onReact?.(r));
    this.socket.on('celebrate', (l: number[]) => this.onCelebrate?.(l));
    this.socket.on('touch', () => this.onTouch?.());
    // The partner's pass code arrives here, so one purchase is kept on both phones.
    this.socket.on('passcodes', (codes: unknown) => { if (Array.isArray(codes)) codes.forEach(c => { if (typeof c === 'string' && c.startsWith('TAD1.')) savePass(c); }); });
    this.socket.on('closed', () => this.forget());
    // Re-sync whenever the phone wakes up or comes back online.
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { if (!this.socket.connected) this.socket.connect(); else if (this.saved) this.resume(); }
    });
    if (this.saved) this.connect();
  }
  subscribe = (l: Listener) => { this.ls.add(l); return () => this.ls.delete(l); };
  getSnap = () => this.snap;
  private emit() { this.snap = { view: this.view, status: this.status, saved: this.saved }; this.ls.forEach(l => l()); }
  private setStatus(s: Status) { this.status = s; this.emit(); }
  connect() { if (!this.socket.connected) { this.setStatus('connecting'); this.socket.connect(); } }
  now() { return Date.now() + this.offset; }

  private syncClock() {
    const best: number[] = [];
    let n = 0;
    const ping = () => {
      const t0 = Date.now();
      this.socket.timeout(3000).emit('time', (err: unknown, server: number) => {
        if (!err) { const t1 = Date.now(); best.push(server - (t0 + (t1 - t0) / 2)); }
        if (++n < 4) setTimeout(ping, 150); else if (best.length) this.offset = best.sort((a, b) => a - b)[Math.floor(best.length / 2)];
      });
    };
    ping();
  }

  private save(s: Saved | null) { this.saved = s; if (s) store.set(K.sess, JSON.stringify(s)); else store.del(K.sess); this.emit(); }

  private call<T>(ev: string, msg: unknown): Promise<T> {
    this.connect();
    return new Promise((resolve, reject) => {
      this.socket.timeout(8000).emit(ev, msg, (err: unknown, res: T & { error?: string }) => {
        if (err) reject(new Error("Couldn't reach the server. Check your connection and try again."));
        else if (res?.error) reject(new Error(res.error));
        else resolve(res);
      });
    });
  }
  async create(name: string) {
    const r = await this.call<{ code: string; secret: string; token: string }>('create', { name, adult: true, progress: loadProgress(), passes: loadPasses() });
    this.save({ code: r.code, token: r.token, secret: r.secret });
    return r;
  }
  async join(code: string, name: string, secret?: string) {
    const r = await this.call<{ code: string; token: string }>('join', { code, name, secret, adult: true, progress: loadProgress(), passes: loadPasses() });
    this.save({ code: r.code, token: r.token });
  }
  private resume() {
    const s = this.saved; if (!s) return;
    this.socket.timeout(8000).emit('resume', { token: s.token }, (err: unknown, r: { error?: string; secret?: string }) => {
      if (err) return;
      if (r?.error) { this.forget(); return; }
      if (r.secret !== s.secret) this.save({ ...s, secret: r.secret });
      if (loadPasses().length) this.sendPasses();
    });
  }
  act(x: Action) { this.socket.emit('act', x); }
  react(r: string) { this.socket.emit('react', r); }
  touch() { this.socket.emit('touch'); }
  /** Restored progress: save it here, and if a game is open, merge it into the room for both phones. */
  restoreProgress(p: Progress) { saveProgress(p); if (this.saved) this.socket.emit('restore', { ...p, curious: {} }); }
  sendPasses() { if (this.saved) this.socket.emit('pass', loadPasses()); }
  forget() { this.socket.emit('leaveRoom'); this.view = null; this.save(null); }
}

export const net = new Net();
export function useNet() { return useSyncExternalStore(net.subscribe, net.getSnap); }

/** Seconds left until a server timestamp, ticking. */
export function useCountdown(at: number | null) {
  const [left, setLeft] = useState(() => (at ? Math.max(0, at - net.now()) : 0));
  const raf = useRef(0);
  useEffect(() => {
    if (!at) { setLeft(0); return; }
    const tick = () => { const l = Math.max(0, at - net.now()); setLeft(l); if (l > 0) raf.current = window.setTimeout(tick, 100); };
    tick();
    return () => clearTimeout(raf.current);
  }, [at]);
  return left;
}

/* ---------- small device helpers ---------- */

export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, live = true;
    const req = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch { /* denied: fine */ } };
    const vis = () => { if (document.visibilityState === 'visible' && live) req(); };
    req(); document.addEventListener('visibilitychange', vis);
    return () => { live = false; document.removeEventListener('visibilitychange', vis); lock?.release().catch(() => {}); };
  }, [on]);
}
