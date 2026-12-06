# Second Long Tail entry: build spec (PLAN ONLY, nothing built, created or submitted)

Prepared 6 Dec 2026 (SAST). Deadline for every Long Tail track: **15 Dec 2026 23:59:59 UTC = 16 Dec 2026 01:59 SAST**. Results 22 Dec.
Raw captures of every page quoted below are in `/workspace/hackathon-submission/second-entry-research/` (listing JSON, track text, CoinGecko doc pages, hub JS).

**Pick: Trading & Financial Markets track. Product: OpenGuard Exit Check** (repo `allibaba112/openguard-exit-check`).

---

## 1. What the rules actually say (live, 6 Dec 2026)

Sources: the four track listings, read through Earn's public API (`https://superteam.fun/api/listings/details/<slug>`), and the hub page's FAQ text (it is hidden in a collapsed accordion in the browser, so I read it from the page's own JS bundle).
- Trading: https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data/
- AI Agents: https://superteam.fun/earn/listing/long-tail-ai-agents-with-coingecko-data/
- Analytics: https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/
- Consumer (entry 1): https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data/
- Hub + FAQ: https://superteam.fun/earn/hackathon/long-tail
- (A fifth track, Seeker Mobile Apps, is for native Android apps. Not applicable.)

The Eligibility block is identical on all four tracks. Exact text:

> "Open to individuals and teams worldwide. Participation is subject to Superteam Earn's terms and Coingecko's regional eligibility requirements (https://support.coingecko.com/hc/en-us/articles/51759637961881-Excluded-Countries-List)."

> "Projects must be built during the hackathon. An existing project may enter only with a new, clearly separate feature built from 1 Dec, which the README must describe."

> "One project, one track. A team may enter several tracks with different projects and win once per track."

> "Coingecko API data must be a core part of the product. Other APIs, data and infrastructure are welcome."

> "The project must use Solana: Solana onchain data, or a user connects a Solana wallet, signs a transaction, pays, or uses a Solana program."

> "Never commit API keys. Leaked keys or fabricated results take an entry out of the running."

"Not considered for prizes" (same on all tracks):

> "Slides, mock-ups or a concept video without a working build."
> "Projects that mention Coingecko but don't use the API in a meaningful way."
> "A template, starter or Builder Kit recipe with a new skin and little else."
> "Leaked API keys, fabricated results, or one project entered in several tracks."

Hub FAQ (https://superteam.fun/earn/hackathon/long-tail, from the page bundle):

> Q: "Can I enter more than one track?" A: "Yes, with a different project in each. The same project can't go into two tracks. You can win once per track."
> Q: "Can I submit something I built before?" A: "Only new work. Build from 1 Dec onwards, and if you extend an existing project, say in the README exactly what is new."
> Q: "Who can take part?" A: "Anyone, as an individual or a team. AI tools can help you build, but a real person must own the entry and receive the prize."

Listing FAQ: "Can I enter more than one track? Yes, with a different project in each. You can win once per track." / "Not sure which track fits? ... If it's a tool for trading or managing money, trading bots included, enter Trading. If people mainly read what it produces, enter Analytics. If they mainly use it to do something, enter Consumer. If the main thing you built is the agent, enter AI Agents."

### Findings that matter
| Question | Answer |
| --- | --- |
| Can one person win several tracks? | **Yes**, with a different project per track, one win per track. Entry 1 (Consumer) does not block a Trading entry. |
| Can code be reused from the Consumer entry? | **Not addressed in any rule text.** What the rules do say: the same project cannot be in two tracks, and everything must be built from 1 Dec. Entry 1 was itself started 6 Dec, so its code is inside the window, but a judge who sees the same codebase with a new skin can call it "the same project" (a disqualifier). **Recommendation (my judgement, not a rule):** brand-new repo from scratch; reuse only generic scaffolding Ayuba owns (security-headers helper, rate limiter, CSS token file, fetch-retry helper); do **not** copy the verdict engine, screens, copy or tests; say in the README what scaffolding is shared. See section 3.4. |
| "New since 1 Dec" | A new repo started after 1 Dec satisfies it. README must say what was built from 1 Dec (for a new repo: all of it, with the first-commit date). |
| CoinGecko core? | Required. Prices, liquidity, volume and pools must drive the product, with attribution wherever CoinGecko data is shown (https://brand.coingecko.com/resources/attribution-guide, also linked as https://docs.coingecko.com/docs/brand-guidelines). |
| Solana? | Required. Reading a wallet's onchain token accounts counts ("Solana onchain data"). No wallet connection is needed. |
| Region | Listing region is Global. CoinGecko's excluded-countries list does not include Nigeria or South Africa (checked 6 Dec in earlier notes). |
| Payout | 1st $3,000, 2nd $2,000, 3rd $1,250 USDC (+1-year API Lite plan each). 4th and 5th get an API plan only, no cash. USDC "paid by Superteam through Earn". Plan winners must send the email for the CoinGecko account within 14 days of 22 Dec. |
| Competition (6 Dec counts from earlier notes) | Trading 139, AI Agents 184, Analytics 163, Consumer 128 submissions. Trading is the least crowded of the three candidates. |

### Required submission fields (Trading listing, from the live payload)
Custom questions (all required except #7):
1. Public GitHub repository (link)
2. Demo video, up to 3 minutes (YouTube, Loom or X), viewable by anyone with the link (link)
3. Project name and one-line pitch (text)
4. What role does Coingecko API play in your project? (text)
5. How does your project use Solana? (text)
6. Team members' X handles (text)
7. Any feedback on building with Coingecko API? (text, optional)

Plus Earn's standard fields ("Link to Your Submission", optional "Tweet Link", "Anything Else?"). Entry 1's notes show "Link to Your Submission" was required on the Consumer listing; expect the same here (the Trading payload doesn't list it among custom questions, it is a standard field).

"What to submit" text: a link to the live app (repo link if no UI); a public GitHub repo; a demo video of up to 3 minutes; "A README with setup steps and an .env.example (no real keys), a short "How Coingecko API is used" section, a "How Solana is used" section, two to four screenshots or GIFs, and, for an existing project, what was built from 1 Dec onwards."; and "Coingecko API data attributed wherever it's shown".

### Judging criteria (Trading), exact text
- "Usefulness: a real problem for a specific user. Would someone use it next week?"
- "Coingecko data at work: the data drives the product, and it's used well."
- "Execution: it works end to end, and a judge can run it from the README."
- "Solana integration: meaningful use of Solana: onchain data, wallets, payments, programs, Actions or Blinks."
- "Design and demo: clear UX and a clear 3-minute story."
- **"This track's lens: are the numbers right, and is the risk handled?"**

Track brief: "Build tools that help traders, LPs and treasuries find, size, execute and manage positions on Solana. Trading bots, backtesters, risk dashboards, LP planners and execution tools all count. ... The numbers must be right and the risk visible. You don't need to show profits." FAQ: "Mainnet or devnet? Either." / "Do I need to show profits? No. Show how the tool works and the data behind it."

Also asked of builders: "Build in public. Share your progress on X and tag @coingecko_api and @superteam."

---

## 2. Options compared and the pick

| | A. Trading: **Exit Check** (wallet exit-liquidity report) | B. AI Agents: token due-diligence / new-pool scout | C. Analytics: launchpad "rug anatomy" survival study |
| --- | --- | --- | --- |
| Distinct from Consumer entry? | **Yes.** Input is a wallet (not one token), question is "what can I sell and at what cost" (not "is this token safe to buy"), output is a sized portfolio report | **No.** Token due-diligence is the same question as Pre-Swap Check, with a memo on top | Mostly (token risk), but as a study not a tool |
| Rivals / crowding | 139 entries, least crowded | 184, most crowded, LLM-memo agents everywhere | 163 |
| Free-tier feasibility | Fully (Workers free, Analyst key until 31 Dec, plain REST) | Weak. Needs an LLM (Workers AI free quota is unreliable for a demo) and the brief's delivery channel is a Telegram/Discord bot, and Ayuba's Telegram is not working | Needs `megafilter` (Analyst-only, key ends 31 Dec) and a data job over thousands of pools, so the "live" part dies on 1 Jan |
| Judging lens fit | "Numbers right, risk handled" matches OpenGuard's brand of risk with explicit method and checks | "Grounded answers", hard to show reliability in 3 minutes | "Original and accurate insight", hard to prove accuracy in 5 days |
| 5-day build risk | Low to medium | Medium (agent reliability) | High (data volume, correctness) |
| Mobile-first demo | Strong: one paste field, one headline number | OK | Charts, weaker on a phone |
| My odds of a top-3 cash place | ~4 to 6% (estimate; base rate is 3 of ~139, about 2%) | ~2 to 3% | ~3 to 5% |

**Why Exit Check wins:** it is the only option clearly different from entry 1, it fits the track's own prompts ("risk dashboards", "execution-quality report", "the numbers must be right and the risk visible"), it uses CoinGecko in a way that is hard to fake (wallet balances, pool liquidity, volume, real quotes cross-checked), it is a sturdier story for "would someone use it next week" (a treasury or trader sizing an exit), and nothing in it depends on Telegram, a paid LLM or anything past the free tiers. Honest caveat: one-in-twenty odds is still a long shot. Nothing is promised.

---

## 3. Build spec: OpenGuard Exit Check

### 3.1 Product
- **Name:** OpenGuard Exit Check
- **Repo:** `allibaba112/openguard-exit-check` (new, public; NOT `solana-openguard`, NOT `openguard-preswap`)
- **Worker:** `openguard-exit-check` on Cloudflare Workers free plan → `https://openguard-exit-check.allibaba112.workers.dev`
- **One-line pitch:** "Paste any Solana wallet and see which tokens you could really sell today, what dumping them would cost, and how many days it would take to leave without moving the price."
- **Primary user:** a trader, small fund or DAO treasury lead who holds a bag of long-tail tokens and wants one honest number for "if I had to leave, what do I get?" Secondary: anyone who got airdropped tokens and wants to know which are sellable.
- **Why "numbers right" can be defended:** every figure shows its source and formula; a live executable quote is cross-checked against CoinGecko's price; unpriced tokens are shown as "no market", never valued at zero-risk guesses.

### 3.2 User flow (mobile first, 360px)
1. Home: one input ("Solana wallet address"), a "Try a sample wallet" button, and a one-line note: "Read-only. No wallet connection. We never ask for keys." Selector "Sell speed": Careful 5% / Normal 10% (default) / Fast 25% of daily volume.
2. Result header: two numbers. **Paper value** (what the wallet shows) and **Realistic exit** (value after estimated cost of dumping everything now), then **Sellable today without moving the market** (how much fits inside the chosen share of each token's daily volume).
3. A list of holdings sorted by value, each a card: token, value, grade chip (Clear / Watch / Stuck / No market, text plus icon, not colour alone), exit cost %, days to exit, and one plain sentence ("Selling all of it would cost about 7% and take 12 days at 10% of daily volume").
4. Tap a card: details sheet with the numbers (position vs pool liquidity, 24h volume, top pools, quote vs CoinGecko price) and "How we calculated this".
5. Footer: attribution "On-chain market data provided by GeckoTerminal · Powered by CoinGecko API" (linked, per the attribution guide) under every result, plus a privacy line.

### 3.3 Calculations (put these in `src/risk/exit.ts`, unit-tested with fixtures)
For each holding (balance `b`, decimals `d`, CoinGecko `price_usd` `p`, token-wide `total_reserve_in_usd` `R_tok`, `volume_usd.h24` `V`, best pool = highest `reserve_in_usd` among `top_pools` with reserve `R`):
- `value = b·p`
- **Days to exit** `= value / (s·V)` where `s` = chosen sell speed (0.05, 0.10 or 0.25). Cap display at ">365 days". If `V` is 0 or missing → grade No market.
- **Exit cost (preferred): live quote.** Quote selling the full balance to USDC via Jupiter (`GET https://lite-api.jup.ag/swap/v1/quote?inputMint=<mint>&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=<raw>&slippageBps=50`, keyless; confirmed returning a route from this box on 6 Dec). `cost = 1 − (outAmount/1e6) / value`, floored at 0. This includes price impact and any gap to CoinGecko's price.
- **Exit cost (fallback): constant-product estimate** when no quote: `cost ≈ value / (R/2 + value)`. Derivation: for a constant-product pool with token-side reserve `R/2` (in USD), selling `v` gives an average price of `x/(x+v)` of mid. Label it "estimate. Concentrated-liquidity pools are usually deeper near the price, so this can overstate cost." Never show a quote-less number without that label.
- **Grade** (thresholds live in one file `src/risk/thresholds.ts` and are shown in "How we calculated this"):
  - **Clear:** cost < 1% and days ≤ 1
  - **Watch:** not Clear, cost < 5% and days ≤ 7
  - **Stuck:** cost ≥ 5% or days > 7
  - **No market:** no CoinGecko price, no pool, or zero 24h volume
  - Stablecoins (USDC, USDT, PYUSD) and SOL/wSOL are graded Clear without a quote (still shown).
- **Wallet summary:** Paper value `Σ value`; Realistic exit `Σ value·(1−cost)` over priced holdings; Sellable today `Σ min(value, s·V)`; count and total of "No market" tokens ("12 tokens have no market we can see; they are not counted").
- Sanity rules that must have tests: negative or NaN inputs rejected, balances use raw/10^decimals with BigInt/decimal-safe maths, cost clamped to [0,1], price from CoinGecko used only for display and the days/cost maths (never mixed with quote USDC amounts without conversion), dust under $0.01 collapsed into one line.
- Add a "data age" stamp and note CoinGecko's cache ("Cache / Update Frequency" differs per endpoint). Do not claim real time.

### 3.4 Code reuse policy (the rule is silent; this is the safe line)
- New repo, new commit history, first commit after 1 Dec (it will be 7 Dec or later).
- **Allowed to reuse:** small generic helpers Ayuba already owns: security-headers function, simple rate limiter, CSS design-token file, fetch retry/timeout. Re-type them; keep them in a `src/lib/` folder and list them in the README under "Shared scaffolding with other OpenGuard projects".
- **Not allowed:** the verdict engine, mint/freeze/Token-2022 checks, screens, copy, sample data, tests from Pre-Swap Check. Exit Check deliberately has no mint-authority verdict. The README states plainly: "OpenGuard Exit Check is a separate project from OpenGuard Pre-Swap Check (Consumer Apps track). Pre-Swap Check answers 'is this token safe to buy'. Exit Check answers 'what can I sell from this wallet, and at what cost'."
- Optional footer link to Pre-Swap Check as "Check one token before buying" is fine and shows the suite, but add no shared code or shared deployment.
- If Ayuba wants certainty, the only channel the listing names is the builders Telegram group (https://t.me/+uEoXo_kXpe84NjM9). His Telegram is not working, so this plan does not depend on it.

### 3.5 CoinGecko endpoints (docs read 6 Dec 2026, plan requirements from the docs)
Hosts and auth, verified in `docs/ENDPOINTS.md` of the preswap repo and in live tests today:
| Plan | Base | Header |
| --- | --- | --- |
| Analyst (hackathon key, until 31 Dec) | `https://pro-api.coingecko.com/api/v3` | `x-cg-pro-api-key` |
| Demo (free signup, also valid after 31 Dec) | `https://api.coingecko.com/api/v3` | `x-cg-demo-api-key` |
| Keyless | `https://api.geckoterminal.com/api/v2` (accept header `application/json;version=20230302`) | none |

(Live check today: `api.coingecko.com/api/v3/onchain/...` with no key returned 401 on token endpoints, `new_pools` returned 200. The keyless GeckoTerminal host returned 200 for `tokens/multi?include=top_pools`.)

| # | Endpoint (onchain, network `solana`) | Used for | Plan |
| --- | --- | --- | --- |
| 1 | `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | price, decimals, `total_reserve_in_usd`, `volume_usd.h24`, market cap/FDV, and each top pool's `reserve_in_usd`, `volume_usd`, `price_change_percentage`, `pool_created_at`. The workhorse. | Listed in Demo docs. The docs state "up to 50 contract addresses per request (Analyst plan or above)". Chunk by 30 on Demo and keyless; **verify the Demo cap with a real call** |
| 2 | `GET /onchain/wallets/{address}/balances?networks=solana` | Value-ranked holdings with `price_usd`, `value_usd`, `total_reserve_in_usd` per token; used for wallets with more than 100 token accounts and as fallback if the Solana RPC fails | **Analyst and above only** (docs: "This endpoint is only available to Analyst, Lite, Pro, and Enterprise plan") |
| 3 | `GET /onchain/networks/solana/pools/{pool}/trades` | optional: share of recent sells in the main pool shown in the detail sheet | Last 300 trades / 24h on Demo/keyless; `trading_period`, `cursor`, `per_page` need Analyst |
| 4 | `GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | optional: 7-day price range sparkline for the detail sheet (past 6 months on basic) | Demo/keyless OK; older history Analyst |
| 5 | `GET /onchain/networks/solana/tokens/{address}/top_holders` | optional "who else could sell" concentration line | **Analyst and above only** |

Ship order: #1 plus RPC balances first (works on every plan), then #2, then #3 to #5 only if time allows. Entry must still work after 31 Dec (Analyst expires), so the Demo/keyless path is mandatory and tested.

### 3.6 Solana data sources (free only)
- Primary balances: Solana JSON-RPC `https://api.mainnet-beta.solana.com` (confirmed returning `getTokenAccountsByOwner` from this box today). Workers egress was blocked (403) on this host during entry 1, so keep an ordered list `RPC_URLS` (env, no secrets) and try the next on 403/429/5xx. Do not sign up for any paid RPC. `solana-rpc.publicnode.com` returned "Request blocked" today, so don't rely on it.
- Calls: `getBalance` (SOL), `getTokenAccountsByOwner` for the Token program `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` and Token-2022 `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`.
- **CPU budget trick (Workers free = 10 ms CPU):** use `encoding: "base64"` with `dataSlice: {offset: 0, length: 72}` and decode mint (bytes 0 to 31) and amount (bytes 64 to 71, u64 little endian) yourself, instead of `jsonParsed`, so a wallet with hundreds of accounts doesn't burn CPU on parsing.
- Validate the address (base58, 32 bytes) before any outbound call. Reject everything else with a friendly message.
- Optional Solana extras if time allows: show the token's mint `supply` share ("you hold 0.4% of supply") via `getMultipleAccounts` on the mint accounts.

### 3.7 Architecture
- Cloudflare Worker (TypeScript, `strict`) with Workers Static Assets for the UI. No framework; vanilla TS + one CSS file with design tokens, bundled with esbuild or Vite. No inline scripts (CSP).
- Routes: `GET /` (UI), `GET /api/exit?address=<wallet>&speed=5|10|25` (JSON), `GET /api/sample` (recorded real response, labelled "recorded sample"), `GET /healthz`.
- Server-side only: the CoinGecko key is a Worker secret (`CG_API_KEY`, `CG_API_PLAN=analyst|demo`). **Reuse the Analyst key Ayuba already has** (set with `wrangler secret put`, never printed, never in the repo, logs or screenshots).
- **Subrequest budget (Workers free = 50 per request, max 6 simultaneous):** RPC 3 + CG multi 1 to 4 (chunks of 30 to 50) + Jupiter quotes for the top 8 non-stable holdings by value = at most about 16. Cap holdings processed at 100 token mints by value and say "showing top 100 of N".
- Cache: 60 s per wallet in the Cache API keyed by a SHA-256 of the address (so no readable address history is stored; POPIA). `Cache-Control: no-store` to the browser. Rate limit per client (Workers Rate Limiting binding if available on the free plan, otherwise a small in-isolate limiter plus `429`). Check the current docs for which is available at build time.
- Graceful degradation, each shown honestly in the UI: no quote → CPMM estimate (labelled); RPC down → CoinGecko wallet balances (Analyst) or a clear error; CoinGecko 429 → "data provider busy, retry in 30 seconds"; Analyst key gone after 31 Dec → Demo/keyless path.
- Fixtures: record real responses once (with the Analyst key on a dev machine) into `test/fixtures/`, never including headers or keys. Tests use fixtures only.

### 3.8 Security and mobile requirements (from `/workspace/engineering/ENGINEERING-STANDARDS.md`, v0.1 draft, section numbers as in that file)
The coding agent follows all MUST rules there. The ones that bind this build:
- **Sec 1 Security:** OWASP Top 10:2025 mapping in the PR; secrets only in Worker secrets (CoinGecko key "stays server-side and is never printed"); HTTPS only; headers on every HTML and API response: HSTS, CSP (`default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests`, no `unsafe-eval`, nonces or hashes not `unsafe-inline`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` disabling camera, mic, geolocation, payment; validate every input and encode every output; `npm audit` in CI and Dependabot on; least-privilege tokens; never request, store or log seed phrases or keys; rate limiting with `429`; POPIA minimality (a wallet address can be personal data, so no query log, plus a privacy notice naming the third parties: Solana RPC provider, CoinGecko, Jupiter).
- **Sec 2 Mobile-first:** design and test at **360px** first, then 390 and 414; tap targets ≥ 44×44 pt (iOS) and 48×48 dp (Android); body and form text ≥ 16px; WCAG 2.2 AA; light and dark via `prefers-color-scheme`; Lighthouse mobile Performance ≥ 90 and Accessibility ≥ 95 with scores and version in the PR; no sideways scroll at 360px. Grade chips must not rely on colour alone.
- **Sec 3 Design:** one token-based design system and one font pairing chosen for OpenGuard; no stock purple/neon gradients, emoji icons, stock illustrations or filler copy; screenshots in README and video are real screens of the shipped product; components portable to React Native later; **Ayuba approves any user-facing change before production**.
- **Sec 4 to 7:** strict TypeScript, ESLint + Prettier (or Biome), Conventional Commits, README with run/test/deploy + `.env.example`; unit tests for the risk maths (`exit.ts`, `thresholds.ts`: one passing and one failing case per exported function, plus the CPMM and quote paths), a Playwright smoke test at 360px on GitHub Actions free; CI required; every change by pull request, `main` protected; preview deploy first, rollback steps in the PR; `CHANGELOG.md`; free-tier monitoring only.
- **Sec 9 Cost:** free tiers only, no payment method, no trial, no upgrade. The only paid-looking thing is the Analyst plan, and it is a free hackathon grant.
- **Hard stops:** do not touch `solana-openguard`; do not add a paid plan; never handle keys or seed phrases.
- Note: the standards file is still a draft pending Ayuba's approval. Build as if approved, since he asked for it.

### 3.9 Build plan (about 5 working days, then buffer; dates SAST)
- **Mon 7 Dec:** repo, CI, Worker + assets skeleton, headers, address validation, RPC balances, CoinGecko `tokens/multi` integration; record fixtures. (Ayuba's CIPC morning is Monday, so the agent works alone.)
- **Tue 8:** exit maths, thresholds, Jupiter quote cross-check, unit tests.
- **Wed 9:** mobile UI at 360/390/414, light and dark, detail sheet, "how we calculated this".
- **Thu 10:** fallbacks (RPC list, CPMM, Demo/keyless), rate limit, cache, sample wallet, security review pass.
- **Fri 11:** Lighthouse, Playwright, preview deploy URL to Ayuba for approval, README and 2 to 4 real screenshots.
- **Sat 12 to Sun 13:** fixes from Ayuba's review; confirm everything works on the Demo plan; record the demo video.
- **Mon 14:** production deploy after his OK; X build-in-public post; upload video.
- **Tue 15 Dec:** submit by 18:00 SAST, six hours before the 01:59 cut-off. No work on the last evening.

### 3.10 Demo video script (target 2:40, hard cap 3:00; real screens only, phone-sized capture)
Voice-over in Ayuba's words; produce as in entry 1 (`/workspace/hackathon-video/`). Use a public treasury or protocol wallet for the live demo, not a private person's wallet, and avoid showing anything that identifies an individual.
- **0:00 to 0:15 hook.** Screen: phone browser, home screen. "Your wallet says it's worth $40,000. If you had to leave today, what would you actually get? OpenGuard Exit Check answers that."
- **0:15 to 0:40 input.** Paste a real public wallet. "Read-only. No wallet connection, no keys. It reads the tokens straight from Solana and prices them with CoinGecko's onchain API."
- **0:40 to 1:20 headline.** Result appears. "Paper value, realistic exit, and what I can sell today without moving the market." Point at the gap between them. "That gap is the risk."
- **1:20 to 2:00 one Clear and one Stuck holding.** Open a big liquid token: "Cost under 1%, out in a day." Open a thin one: "Selling it all would cost X% and take Y days at 10% of daily volume." Show the quote vs CoinGecko price line.
- **2:00 to 2:20 trust.** Open "How we calculated this": formulas and thresholds on screen. "If a quote isn't available it says so and shows an estimate, labelled."
- **2:20 to 2:40 close.** Flip the sell-speed selector. "Same wallet, different speed, different answer. Built by a solo founder in Johannesburg. Free, open source, mobile first. CoinGecko API data, Solana onchain, Cloudflare free tier."
- Rules: include on-screen attribution, show the repo URL once, no claims that aren't visible in the shipped app, no profits shown, no mockups.

### 3.11 Submission field drafts (do not paste until the build is real and Ayuba approves)
- **Link to Your Submission:** `https://openguard-exit-check.allibaba112.workers.dev`
- **Tweet Link (optional):** the build-in-public post URL once live.
- **Public GitHub repository:** `https://github.com/allibaba112/openguard-exit-check`
- **Demo video:** `[VIDEO_URL]` (X, YouTube or Loom; viewable without login; ≤ 3:00)
- **Project name and one-line pitch:** `OpenGuard Exit Check — paste any Solana wallet and see which tokens you could really sell today, what dumping them would cost, and how many days it would take to leave without moving the price.`
- **What role does Coingecko API play in your project?** `CoinGecko's onchain API is the market data behind every number. For each token in a wallet, one call to tokens/multi (with top_pools) returns price, decimals, total liquidity, 24h volume and each pool's reserves, and the app turns those into exit cost, days to exit and a grade. With the Analyst plan it also uses the wallet balances endpoint for value-ranked holdings. The cost estimate is cross-checked against a live executable quote and flagged when they differ. Data is attributed per CoinGecko's guide.` (Confirm each sentence matches the shipped build before submitting.)
- **How does your project use Solana?** `It reads the wallet directly from Solana mainnet (SOL balance and every SPL Token and Token-2022 account), with no wallet connection or signing, and prices exit against Solana DEX liquidity. It is read-only by design.`
- **Team members' X handles:** `@ayuba_alli` (brand: `@OpenGuardLabs`)
- **Feedback on building with Coingecko API (optional):** write only from real experience during the build (e.g. which Analyst-only gates mattered, the Demo-plan address cap if hit, response-size or latency notes). Do not pre-write it.
- **Anything Else?:** one paragraph stating this is separate from OpenGuard Pre-Swap Check (Consumer Apps track) and what shared scaffolding exists, plus the README's "what was built from 1 Dec" line.
- **README must contain:** purpose, run/test/deploy, `.env.example` without values, "How CoinGecko API is used" (endpoint table with plan needs), "How Solana is used", 2 to 4 real screenshots, "Built from 1 Dec: everything; first commit <date>", the separation statement, shared-scaffolding note, attribution, and how thresholds work.
- Build-in-public X post draft (needs Ayuba's go-ahead on wording and timing; tags required by the listing): `Day 1 of building OpenGuard Exit Check for the Long Tail hackathon: paste a Solana wallet, see what you could really sell, what it costs, and how long it takes. Read-only, no wallet connect. Data from @coingecko_api, built on @superteam rails. Repo soon.`

---

## 4. What Ayuba must do
1. **Analyst key:** the listing says claim by **12 Dec 23:59 UTC (= 13 Dec 01:59 SAST)** at https://tally.so/r/4arjxO. Entry 1's notes say a key already arrived and powers the live Pre-Swap demo. **If so, nothing to claim**, reuse that same key as a Worker secret on the new Worker (the access terms forbid requesting several keys: "No abuse, such as requesting several keys or working around rate limits"). If he has no key, claim it before the deadline. The key ends 31 Dec, which is why the Demo-plan path is mandatory.
2. Approve the Exit Check concept (and that this is entry 2, Trading track).
3. Review and approve the preview URL (Fri 11 Dec) and the screenshots before production, per the engineering standards.
4. Approve the demo video and the build-in-public post wording; submitting on Earn needs his explicit approval.
5. Check his Earn profile can receive a USDC payout (wallet/KYC); I have not verified what Earn asks for.
6. Decide later whether to enter anything else; a third entry (e.g. Analytics) would need yet another distinct project.

## 5. Unknowns and risks (stated plainly)
- Code reuse across the two entries is not covered by any rule text; the policy in 3.4 is a risk-reduction judgement.
- I could not test the Analyst-only endpoints (no key in this session). Plan requirements come from the docs; fixtures must be recorded with the real key before the UI is finalised.
- Jupiter's keyless `lite-api.jup.ag` may change or rate-limit; the app is designed to work without it.
- Workers egress to the public Solana RPC may be blocked (it was for entry 1); the RPC list and the CoinGecko wallet-balances fallback exist for that.
- CoinGecko numbers for tiny tokens can be thin or wash-traded; the app must say that volume-based days-to-exit is only as good as reported volume.
- Odds are an estimate; Trading has 139 entries so far and the count is still rising.
