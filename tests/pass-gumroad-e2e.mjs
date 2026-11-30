// Couple Pass end to end with a fake Gumroad: paste a license key on one phone, both phones get the pass decks.
// Starts its own game server (port 3003) and fake Gumroad (port 4011). Needs `npm run build` first.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const GOOD = 'ABCD1234-EF567890-12345678-90ABCDEF';
let uses = 0;
const gumroad = createServer((req, res) => {
  let body = ''; req.on('data', d => (body += d)); req.on('end', () => {
    const f = new URLSearchParams(body), send = (o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url !== '/v2/licenses/verify' || f.get('product_id') !== 'prod_test') return send({ success: false }, 404);
    if (f.get('license_key') !== GOOD) return send({ success: false, message: 'That license does not exist for the provided product.' }, 404);
    send({ success: true, uses: ++uses, purchase: { refunded: false, chargebacked: false, disputed: false } });
  });
}).listen(4011);

const srv = spawn('node', ['dist-server/index.js'], { env: { ...process.env, PORT: '3003', LICENSE_SECRET: 'z'.repeat(40), GUMROAD_PRODUCT_ID: 'prod_test', GUMROAD_URL: 'https://seller.example/l/pass', GUMROAD_PRICE_LABEL: '$9.99', GUMROAD_API_BASE: 'http://localhost:4011' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1500));
const PLAY = 'http://localhost:3003/play';
const errors = [];
let ok = false;
const browser = await chromium.launch();
try {
  const [A, B] = await Promise.all([1, 2].map(async () => (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()));
  for (const [n, p] of [['A', A], ['B', B]]) p.on('pageerror', e => errors.push(`${n}: ${e.message}`));
  const click = (p, name) => p.getByRole('button', { name, exact: false }).first().click();
  for (const p of [A, B]) { await p.goto(PLAY); await p.check('#adult'); await click(p, 'let’s go'); await click(p, 'Skip'); }
  await A.fill('#name', 'Asha'); await click(A, 'Start a room');
  await A.waitForSelector('.codebig');
  const code = (await A.textContent('.codebig')).trim();
  await click(B, 'I have a code'); await B.fill('#name', 'Sam'); await B.fill('#code', code); await click(B, 'Join room');
  const link = A.getByRole('link', { name: /Get the Couple Pass · \$9\.99/ });
  await link.waitFor();
  if ((await link.getAttribute('href')) !== 'https://seller.example/l/pass' || (await link.getAttribute('target')) !== '_blank') throw new Error('Gumroad link is wrong');
  const key = A.getByLabel('License key from your receipt');
  await key.fill('WRONG123-WRONG456-WRONG789-WRONG000'); await click(A, 'Unlock');
  await A.getByText('That key didn’t work').waitFor();
  await A.locator('.panel.pass').scrollIntoViewIfNeeded(); await A.screenshot({ path: 'tests/shots/pass-gumroad-offer.png' });
  await key.fill(GOOD); await click(A, 'Unlock');
  await A.getByText(/On for both of you/).waitFor({ timeout: 15000 });
  await B.getByText(/On for both of you/).waitFor();
  const stored = await A.evaluate(() => JSON.parse(localStorage.getItem('tad.passes') || '[]'));
  if (stored.length < 1 || stored.some(c => c.includes(GOOD))) throw new Error('pass code missing or contains the key');
  ok = errors.length === 0;
  console.log(JSON.stringify({ wrongKeyRefused: true, passOnBothPhones: true, keyNotStored: true, errors }, null, 2));
} catch (e) { console.error(e); } finally { await browser.close(); srv.kill(); gumroad.close(); process.exit(ok ? 0 : 1); }
