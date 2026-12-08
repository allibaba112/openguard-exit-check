# OpenGuard Exit Check

Paste any Solana wallet and see which tokens you could really sell today, what dumping them would cost, and how many days it would take to leave without moving the price.

Read-only. No wallet connection. It never asks for keys. Not an audit, not financial advice.

**Live app:** https://openguard-exit-check.allibaba112.workers.dev  
**Demo video (1:21, on X):** https://x.com/OpenGuardLabs/status/2129632735983784334

On a phone, the address field wraps so a full 44-character Solana address stays visible.

<p>
<img src="docs/screens/360-1-home.png" width="180" alt="Home screen at 360px">
<img src="docs/screens/360-2-result.png" width="180" alt="Exit report totals">
<img src="docs/screens/390-3-holdings.png" width="180" alt="Holdings with grades">
<img src="docs/screens/360-4-detail.png" width="180" alt="Detail sheet for one holding">
</p>

Screenshots are real screens of this build, showing the recorded sample (a public exchange hot wallet, recorded 6 Dec 2026 with the keyless API).

## New: Jupiter quote check (added 8 Dec 2026)
**What is new in this build:** the app no longer just uses a quote behind the scenes. For the 8 largest non-stable holdings it asks Jupiter what the whole balance would really fetch when sold into USDC, then puts that **next to our own model** so you can see whether the numbers are right.

<p>
<img src="docs/screens/jupiter-390-1-result.png" width="180" alt="Jupiter check panel: our model, Jupiter pays, gap">
<img src="docs/screens/jupiter-390-2-holdings.png" width="180" alt="Per-holding line: Jupiter, model and gap">
<img src="docs/screens/jupiter-390-3-detail-quote.png" width="180" alt="Detail sheet with Jupiter quote, price impact and route">
<img src="docs/screens/jupiter-390-4-detail-noroute.png" width="180" alt="Detail sheet when Jupiter finds no route">
</p>

For each quoted holding you see:
- **Jupiter pays**: USDC out for selling the full balance (`GET /swap/v1/quote`, `slippageBps=50`; read-only, no swap is ever built or signed).
- **Jupiter's price impact** and the venues on its route.
- **Our model**: the constant-product haircut `value / (deepest pool reserve / 2 + value)` and the exit value it implies, `value × (1 − haircut)`.
- **Gap = Jupiter's USDC − our model's exit value** (positive: Jupiter pays more than the model said; negative: less), as dollars and as a share of the holding's value. The wallet-level "Jupiter check" panel adds these up over the holdings that were quoted.

When Jupiter cannot give a number, the card says why and shows no figure:

| Label | Meaning | What the app does |
| --- | --- | --- |
| no route | Jupiter found no route for the whole balance (the position may be too big for the pools it can reach, or the token may not trade) | exit cost stays the labelled estimate; the model is still shown |
| rate limited | Jupiter returned HTTP 429, or the Worker paused itself to stay inside the free limit | estimate; no more quotes until Jupiter's reset time (at most 60 s) |
| timed out | no answer within 4 s | estimate |
| unavailable | server error, redirect or unusable answer | estimate |
| not quoted | stablecoin or SOL (graded Clear), or outside the top 8 by value | nothing shown |

**Grades still use the Jupiter quote when there is one**, and the estimate when there is not, exactly as before; the check only adds the comparison. Only holdings whose quote succeeded count towards the gap totals.

**Jupiter's free tier.** We call the keyless Metis Swap API at `api.jup.ag` (base URL `JUPITER_BASE` in `wrangler.toml`). Per [Jupiter's rate-limit docs](https://developers.jup.ag/docs/portal/rate-limits.md), keyless is 0.5 requests/second (30 a minute), shared across everyone behind the same IP, and 429 responses carry `x-ratelimit-reset`. `lite-api.jup.ag` is being phased out, so we do not use it. One wallet check makes at most 8 quote calls; the Worker also caps itself at 24 quotes a minute per isolate and goes quiet after any 429. No key, plan or payment method is involved. Jupiter's [SDK & API licence](https://developers.jup.ag/docs/legal/sdk-api-license-agreement.md) asks integrators to label the API they use, so the app says "Jupiter Metis" wherever the quote appears. If traffic ever outgrows the free limit the check degrades to the labelled estimate rather than failing.

**Reading Jupiter's price impact.** `priceImpactPct` is a fraction as a string (`"0.2025"` = 20.25%). It is Jupiter's own number against its mid price, so it is close to, but not the same as, `1 − quote ÷ CoinGecko value`; the app shows both.

## What it shows
- **Paper value**: what the wallet shows at CoinGecko prices.
- **Realistic exit**: value after the estimated cost of selling everything now.
- **Sellable today without moving the market**: how much fits inside the chosen share of each token's daily volume.
- One card per holding with a grade (**Clear / Watch / Stuck / No market**, text plus icon, never colour alone), exit cost, days to exit and one plain sentence. Tap a card for the numbers, top pools and the live quote compared with CoinGecko's price.
- **Sell speed** selector: Careful 5% / Normal 10% / Fast 25% of daily volume.

## How CoinGecko API is used
CoinGecko's onchain API is the market data behind every number.

| Endpoint (network `solana`) | Used for | Plan |
| --- | --- | --- |
| `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | price, decimals, total liquidity, 24h volume, each top pool's reserve and volume. Chunks of 30 (Demo/keyless) or 50 (Analyst). | Demo, Analyst, and keyless GeckoTerminal |
| `GET /onchain/wallets/{address}/balances?networks=solana` | value-ranked holdings (top 100 by value); used instead of the Solana RPC when the Analyst key is set | Analyst and above only |

Hosts: Analyst `pro-api.coingecko.com/api/v3` (`x-cg-pro-api-key`), Demo `api.coingecko.com/api/v3` (`x-cg-demo-api-key`), no key: `api.geckoterminal.com/api/v2`. The key is a Worker secret, used only in the outbound header, never sent to the browser, logged or committed.

## How Solana is used
The app reads the wallet straight from Solana mainnet: `getBalance` (SOL) and `getTokenAccountsByOwner` for both the Token program and Token-2022, with `base64` + `dataSlice` (72 bytes) decoded in the Worker to stay inside the free plan's CPU budget. Addresses are validated (base58, 32 bytes) before any outbound call. Exit cost comes from a live, keyless Jupiter quote that sells the full balance into USDC on Solana DEX liquidity.

## How the numbers work
All thresholds live in [`src/risk/thresholds.ts`](src/risk/thresholds.ts); the maths is in [`src/risk/exit.ts`](src/risk/exit.ts). The app shows the same values under "How we calculated this".
- `value = balance × price_usd` (balances use BigInt: `raw / 10^decimals`)
- `days to exit = value / (speed × 24h volume)`, shown as ">365 days" beyond a year
- `exit cost = 1 − quote USDC / value` from a live Jupiter quote (top 8 non-stable holdings by value), clamped to [0, 1]
- Jupiter check (shown beside it): `gap = quote USDC − value × (1 − model haircut)`, see "New: Jupiter quote check"
- fallback when there is no quote: `value / (deepest pool reserve / 2 + value)`, always labelled "estimate" (concentrated-liquidity pools are usually deeper near the price, so this can overstate cost)
- **Clear**: cost < 1% and ≤ 1 day · **Watch**: cost < 5% and ≤ 7 days · **Stuck**: otherwise · **No market**: no price, no pool or zero 24h volume (not counted)
- USDC, USDT, PYUSD and SOL are graded Clear without a quote. Dust under $0.01 is collapsed into one line.
- CoinGecko data is cached per endpoint, so the report shows a "data as of" stamp and never claims real time. Reported volume can be thin or wash-traded; days to exit is only as good as that volume.

## Run, test, deploy
Needs Node 22.18+ (tests run TypeScript directly).

```bash
npm ci
npm run typecheck   # strict TypeScript, Worker + browser
npm test            # unit tests for the risk maths, parsers and API guards (fixtures only)
npm run build       # bundles the phone UI into public/
npm run dev         # wrangler dev on http://localhost:8787
```

**Demo mode (no key):** works out of the box. CoinGecko data comes from the keyless GeckoTerminal API, and **Try a sample wallet** serves a recorded real response, labelled "Sample".

**With a key (optional):** copy `.env.example` to `.dev.vars` for local runs. For the Worker:
```bash
npx wrangler secret put CG_API_KEY      # paste the key at the prompt; never in files or chat
npm run deploy                          # Cloudflare Workers free plan
```
`CG_API_PLAN` in `wrangler.toml` is `analyst` (set `demo` for a free Demo key).

**Solana RPC note:** Solana's public RPC (`api.mainnet-beta.solana.com`) refuses requests from Cloudflare Workers (HTTP 403, "Your IP or provider is blocked"). Deployed live checks therefore need one of: the Analyst key (wallet balances come from CoinGecko instead), or an optional `SOLANA_RPC_URL` secret pointing at a free RPC. Without either, the app says so plainly and offers the sample. `RPC_URLS` (comma-separated, no keys) is tried in order on 403/429/5xx.

**Re-record the sample:** `node scripts/record-sample.ts <public wallet>` (runs from Node, keyless unless `CG_API_KEY` is in the environment; writes only parsed data, never headers or keys).

**Screenshots:** `BASE_URL=http://localhost:8787 node scripts/screenshots.mjs` (needs Chrome).

### Rollback
Cloudflare keeps previous Worker versions: `npx wrangler rollback` (or Workers → Deployments → Rollback in the dashboard). The app stores nothing, so a rollback has no data to migrate.

## Security and privacy
- Strict CSP (`default-src 'self'`, no inline script or style), HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, Permissions-Policy, COOP and CORP on every response.
- All output rendered with `textContent`; no `innerHTML`.
- Jupiter calls: GET only, no key, mint and amount validated first, 4 s timeout, redirects never followed, response parsed defensively and rendered as text.
- Input validated server-side (address, speed); `GET` only; per-client rate limit (20 checks a minute, `429`).
- No query log. The 60-second cache is keyed by a SHA-256 of the address, so no readable wallet history is kept (POPIA). Third parties: the Solana RPC provider, CoinGecko and Jupiter (which sees the token mint and amount being quoted, never the wallet address).
- `npm audit` in CI, Dependabot on.

## Built from 1 Dec
Everything in this repo was built during the hackathon; first commit 6 Dec 2026.

**Separate project.** OpenGuard Exit Check is a separate project from OpenGuard Pre-Swap Check (Consumer Apps track). Pre-Swap Check answers "is this token safe to buy". Exit Check answers "what can I sell from this wallet, and at what cost". It has no mint-authority verdict and shares no deployment.

**Shared scaffolding with other OpenGuard projects** (re-typed small generic helpers, in `src/lib/`): the security-headers function, the JSON response helper, fetch with timeout and the in-isolate rate limiter. The CoinGecko plan switch (Analyst / Demo / keyless) follows the same pattern as Pre-Swap Check.

## Attribution
On-chain market data provided by [GeckoTerminal](https://www.geckoterminal.com) · Powered by [CoinGecko API](https://www.coingecko.com/en/api). Quotes by [Jupiter](https://jup.ag) (Metis Swap API, keyless). MIT licence.
