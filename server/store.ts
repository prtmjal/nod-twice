// Couple Pass: a one-time purchase through Stripe Checkout or Gumroad. No database and no accounts.
// After payment the server checks the purchase with Stripe (Checkout Session) or Gumroad (license key) and hands
// the phone a signed pass code. The phone keeps the code; bringing it into a room turns the pass on for both partners.
//
// Payments stay off unless LICENSE_SECRET is set together with either STRIPE_SECRET_KEY and STRIPE_PRICE_PASS, or
// GUMROAD_PRODUCT_ID and GUMROAD_URL (Stripe wins when both are set), so the game is free by default. Optional regional prices: STRIPE_PRICE_PASS_IN, STRIPE_PRICE_PASS_BR, ... (ISO country code),
// chosen from the host's country header (cf-ipcountry, x-vercel-ip-country, fly-client-ip-country) when present.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export type Sku = 'pass';

export interface GumroadConfig { product: string; url: string; label: string | null; maxUses: number; api: string }
export interface StoreConfig {
  provider: 'stripe' | 'gumroad';
  key: string; price: string; secret: string; regional: Record<string, string>; api: string;
  gumroad?: GumroadConfig;
}

export function storeConfig(env: NodeJS.ProcessEnv = process.env): StoreConfig | null {
  const secret = env.LICENSE_SECRET;
  if (!secret || secret.length < 32) return null;
  const key = env.STRIPE_SECRET_KEY, price = env.STRIPE_PRICE_PASS;
  if (key && price) {
    const regional: Record<string, string> = {};
    for (const k in env) { const m = /^STRIPE_PRICE_PASS_([A-Z]{2})$/.exec(k); if (m && env[k]) regional[m[1]] = env[k]!; }
    return { provider: 'stripe', key, price, secret, regional, api: env.STRIPE_API_BASE || 'https://api.stripe.com' };
  }
  const product = env.GUMROAD_PRODUCT_ID, url = env.GUMROAD_URL;
  if (product && url && /^https:\/\/[^\s"<>]+$/.test(url)) {
    const max = Number(env.GUMROAD_MAX_USES);
    return {
      provider: 'gumroad', key: '', price: '', secret, regional: {}, api: '',
      gumroad: { product, url, label: env.GUMROAD_PRICE_LABEL?.slice(0, 20) || null, maxUses: max > 0 ? Math.floor(max) : 10, api: env.GUMROAD_API_BASE || 'https://api.gumroad.com' },
    };
  }
  return null;
}

/* ---------------- signed pass codes ---------------- */
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');

/** A pass code is "TAD1.<payload>.<signature>". The payload holds only the SKU, Stripe's session id and a timestamp. */
export function signLicense(secret: string, sku: Sku, sid: string, iat = Date.now()) {
  const payload = b64(JSON.stringify({ s: sku, i: sid, t: iat }));
  const sig = b64(createHmac('sha256', secret).update('TAD1.' + payload).digest()).slice(0, 32);
  return `TAD1.${payload}.${sig}`;
}

export function verifyLicense(secret: string, code: unknown): { sku: Sku; sid: string } | null {
  if (typeof code !== 'string' || code.length > 400) return null;
  const [v, payload, sig] = code.trim().split('.');
  if (v !== 'TAD1' || !payload || !sig) return null;
  const want = b64(createHmac('sha256', secret).update('TAD1.' + payload).digest()).slice(0, 32);
  const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return p && p.s === 'pass' && typeof p.i === 'string' ? { sku: 'pass', sid: p.i } : null;
  } catch { return null; }
}

/** The valid Couple Pass codes among those given (at most five are checked). */
export function validPasses(cfg: StoreConfig | null, codes: unknown): string[] {
  if (!cfg || !Array.isArray(codes)) return [];
  return codes.slice(0, 5).filter((c): c is string => verifyLicense(cfg.secret, c)?.sku === 'pass').map(c => c.trim());
}

/** True when any of the given codes is a valid Couple Pass. */
export function hasPass(cfg: StoreConfig | null, codes: unknown): boolean {
  if (!cfg || !Array.isArray(codes)) return false;
  return codes.slice(0, 5).some(c => verifyLicense(cfg.secret, c)?.sku === 'pass');
}

/* ---------------- Stripe (REST, no SDK) ---------------- */
async function stripe(cfg: StoreConfig, method: 'GET' | 'POST', path: string, form?: Record<string, string>) {
  const r = await fetch(cfg.api + path, {
    method,
    headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: { message?: string } })?.error?.message || `Stripe ${r.status}`);
  return j as Record<string, unknown>;
}

export const priceFor = (cfg: StoreConfig, country?: string) => (country && cfg.regional[country.toUpperCase()]) || cfg.price;

const priceCache = new Map<string, { at: number; label: string }>();
/** A display label such as "$19.99" or "₹499", read from Stripe and cached for an hour (Gumroad: GUMROAD_PRICE_LABEL). */
export async function priceLabel(cfg: StoreConfig, priceId: string): Promise<string | null> {
  if (cfg.gumroad) return cfg.gumroad.label;
  const hit = priceCache.get(priceId);
  if (hit && Date.now() - hit.at < 3600_000) return hit.label;
  try {
    const p = await stripe(cfg, 'GET', `/v1/prices/${encodeURIComponent(priceId)}`);
    const amount = Number(p.unit_amount) / 100, currency = String(p.currency || 'usd').toUpperCase();
    const label = new Intl.NumberFormat('en', { style: 'currency', currency, minimumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
    priceCache.set(priceId, { at: Date.now(), label });
    return label;
  } catch { return null; }
}

/** Starts a Stripe Checkout Session (or returns the Gumroad product page). The line item and statement text are deliberately discreet. */
export async function createCheckout(cfg: StoreConfig, origin: string, country?: string) {
  if (cfg.gumroad) return cfg.gumroad.url;
  const s = await stripe(cfg, 'POST', '/v1/checkout/sessions', {
    mode: 'payment',
    'line_items[0][price]': priceFor(cfg, country),
    'line_items[0][quantity]': '1',
    success_url: `${origin}/play?paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/play`,
    'metadata[sku]': 'pass',
    'payment_intent_data[statement_descriptor_suffix]': 'GAME',
    allow_promotion_codes: 'true',
  });
  return String(s.url);
}

/** Confirms a paid Checkout Session with Stripe and returns a pass code, or null if it is not paid. */
export async function claim(cfg: StoreConfig, sessionId: unknown): Promise<string | null> {
  if (cfg.provider !== 'stripe') return null;
  if (typeof sessionId !== 'string' || !/^cs_[A-Za-z0-9_]{8,200}$/.test(sessionId)) return null;
  const s = await stripe(cfg, 'GET', `/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
  const meta = s.metadata as Record<string, string> | undefined;
  if (s.payment_status !== 'paid' || meta?.sku !== 'pass') return null;
  return signLicense(cfg.secret, 'pass', sessionId);
}

/* ---------------- Gumroad license keys (REST, no SDK) ---------------- */
/** Why a Gumroad key didn't become a pass code, in words the player can act on. */
export class RedeemError extends Error {}

/**
 * Checks a Gumroad license key with Gumroad and returns a pass code. The key itself never goes into the code:
 * only a short hash of it, so the code can't be turned back into the key. Each check counts as one use on Gumroad;
 * one purchase covers both partners, so a few phones is plenty and GUMROAD_MAX_USES (default 10) stops wide sharing.
 * `first` is true the first time the key is used, so the purchase is counted once.
 */
export async function redeem(cfg: StoreConfig, key: unknown): Promise<{ code: string; first: boolean } | null> {
  const g = cfg.gumroad;
  if (!g || typeof key !== 'string') return null;
  const k = key.trim();
  if (!/^[A-Za-z0-9-]{16,64}$/.test(k)) return null;
  const r = await fetch(g.api + '/v2/licenses/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ product_id: g.product, license_key: k, increment_uses_count: 'true' }).toString(),
  });
  const j = await r.json().catch(() => ({})) as { success?: boolean; uses?: number; purchase?: Record<string, unknown> };
  if (r.status === 404 || j.success === false) return null;
  if (!r.ok || !j.purchase) throw new Error(`Gumroad ${r.status}`);
  const p = j.purchase;
  if (p.refunded || p.chargebacked || p.disputed) throw new RedeemError('That purchase was refunded, so the pass is off.');
  const uses = Number(j.uses) || 1;
  if (uses > g.maxUses) throw new RedeemError('That key has been used on too many phones. Write to us and we’ll sort it out.');
  const id = 'gr_' + createHash('sha256').update(k).digest('base64url').slice(0, 22);
  return { code: signLicense(cfg.secret, 'pass', id), first: uses === 1 };
}
