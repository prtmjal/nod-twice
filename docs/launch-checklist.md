# Launch checklist

Status as of November 2026. ✅ done in code · 🟡 needs you · ⬜ not started

## 1. Private test launch (can happen now)

- ✅ Blog (Markdown files in `blog/`), sitemap and the home/game address split are built; the split switches on with `SITE_URL` and `PLAY_URL`.
- ✅ Game, landing page, privacy page, payments (off), email list (off), backups, share cards and apart mode are built.
- ✅ 122 unit tests (including content rules on every card and privacy of the match list, "Who's more likely" picks and secret roles) and three browser tests (together, apart, purchase) pass. npm audit reports 0 vulnerabilities.
- ✅ A production build from a clean install serves every page and API.
- ✅ Live on Railway (Hobby plan): the home page and blog at https://www.nodtwice.com, the game at https://play.nodtwice.com. Old `/play` and invite links on www redirect to the game address, keeping the code.
- ✅ Railway setup (checked 30 November 2026): variables `PUBLIC_URL`, `SITE_URL`, `PLAY_URL` and `STATS_TOKEN`, a volume at `/data` with `STATS_FILE=/data/stats.json`, Healthcheck path `/healthz`, serverless off.
- 🟡 Play several real nights on two real phones. Use one iPhone and one Android if you can, and include:
  - [ ] the invite link opened from WhatsApp and from Instagram (their built-in browsers)
  - [ ] sounds, music on one phone, vibration (Android), "send a touch"
  - [ ] the iPhone silent switch on and off
  - [ ] locking a phone mid-night, then coming back (it should reconnect)
  - [ ] one apart night on a real video call
  - [ ] a share card posted to Instagram Stories
  - [ ] a backup made on one phone and restored on another
  - [ ] Add to Home Screen, then play from the icon
  - [ ] sealed answers and messages, together and apart
- 🟡 Invite 5–10 couples you trust and ask what confused them.

## 2. Before a public launch

- 🟡 **Name and domain.** The name is **Nod Twice** and nodtwice.com is bought (November 2026). Still to do: a trademark search for "Nod Twice" (US and UK first; classes 9 and 41), then:
  - [x] registered at GoDaddy with auto-renew on (renews 15 November 2027). DNS is on Cloudflare (free plan): `www` and `play` are DNS-only CNAMEs to Railway (keep them grey-clouded so Railway can renew their certificates), and a Redirect Rule sends `nodtwice.com/*` to `https://www.nodtwice.com/*`, keeping the path and query
  - [x] `play.nodtwice.com` added in Railway, with `SITE_URL=https://www.nodtwice.com` and `PLAY_URL=https://play.nodtwice.com` (30 November 2026). The Hobby plan's two custom domains are both used
  - [ ] submit `https://www.nodtwice.com/sitemap.xml` in Google Search Console
  - [ ] tell early testers that the game moved to play.nodtwice.com: progress is saved per address, so they restore a backup code made on www
- 🟡 **Legal review** with a lawyer:
  - [ ] terms of service and a full privacy policy (`/privacy` today is a plain-language summary)
  - [ ] the 18+ approach, and Brazil (ECA Digital may not accept a self-declared age)
  - [ ] India IT Act 67/67A and the DPDP Act
  - [ ] EU accessibility and consumer law, if selling in the EU
- 🟡 **Content review** of all 679 cards (536 free together, 43 free apart, 100 Couple Pass) plus 83 match-list ideas and the secret roles by an LGBTQ+ sex educator.
- 🟡 **Payments**, if you want them at launch. Without a Stripe account (an individual seller in India), use Gumroad instead: ✅ license-key checkout is built; 🟡 get Gumroad's written OK, create the product with license keys, then set `GUMROAD_PRODUCT_ID`, `GUMROAD_URL`, `GUMROAD_PRICE_LABEL` and `LICENSE_SECRET` (see README). For Stripe:
  - [ ] get Stripe's written approval (describe it as a couples' relationship and conversation game)
  - [ ] create the one-time price, plus optional regional prices
  - [ ] set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PASS` and `LICENSE_SECRET` (keep it forever)
  - [ ] set a discreet statement descriptor in Stripe
  - [ ] change the "Is it free?" answer in `index.html`
- 🟡 **Email list:** a Klaviyo account for this product, a double opt-in list, then `KLAVIYO_COMPANY_ID` and `KLAVIYO_LIST_ID`.
- 🟡 **Shop links (affiliate):** on as plain "Gift ideas" links (no commission) in approved countries; `SHOP_OFF=1` hides them. To earn from them, after the domain: follow the sign-up order in `reports/Sexual wellness affiliate programs.md` (bank account and accountant first, then W-8BEN, Awin, Impact, Commission Factory, Indian networks). Check each rate in the network dashboard, then set the `SHOP_*` templates. Ask the lawyer about Brazil, Singapore and the Philippines before adding them.
- ⬜ **Uptime alert** on `/healthz` (for example UptimeRobot or Better Stack, free tier).
- ✅ **Privacy-friendly counts** are live at `/stats` (`STATS_TOKEN` set; totals kept on the `/data` volume, so they survive deploys).

## 3. Known limits

- **Deploys end live games.** Rooms live in server memory, so a deploy or restart closes every game in progress. Progress is safe on the phones, but couples mid-night are dropped. Deploy at quiet hours (for example, mid-morning in your main market).
- **One server.** One instance handles many couples. Running more than one needs a shared store (Redis), which is a later step.
- **Bundle size.** The game's first load is about 151 KB of JavaScript (gzip), on the 150 KB target. Card text is no longer in the download; it arrives one card at a time.
- **Card art** is matched to card text by keywords; a few cards may get a loosely related picture. Report any that look wrong.
- **Music** is a generated loop. Commission real loops before a big launch if you want richer sound.
- **Self-declared 18+ only.** It's the norm for non-explicit apps, but get the lawyer's view per country (see above).
