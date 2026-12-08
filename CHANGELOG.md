# Changelog

## [Unreleased]
### Added
- Jupiter quote check: for the 8 largest non-stable holdings, the live Jupiter Metis quote (USDC out, price impact, route venues) is shown next to our constant-product model, with the dollar gap per holding and a wallet-level panel.
- Honest labels when there is no quote: no route, rate limited, timed out, unavailable, not quoted. The grade falls back to the labelled estimate.
- `JupiterGate`: stays inside Jupiter's free keyless limit (24 quotes a minute per isolate, cool-down after a 429).
### Changed
- Jupiter base URL is now `api.jup.ag` (keyless, 0.5 requests/second) instead of `lite-api.jup.ag`, which Jupiter is retiring. Set by `JUPITER_BASE` in `wrangler.toml`.
- Recorded sample re-recorded with per-holding Jupiter status and price impact.

## [0.1.1] - 2026-12-06
### Fixed
- Wallet address field wraps a full 44-character Solana address at 360px and 390px, so the whole address stays visible.

## [0.1.0] - 2026-12-06
### Added
- Exit report for any Solana wallet: paper value, realistic exit, sellable today, per-holding grade, exit cost and days to exit.
- CoinGecko onchain `tokens/multi` (all plans) and Analyst `wallets/{address}/balances`; keyless demo mode and a recorded sample.
- Solana RPC balances (Token + Token-2022, base64 dataSlice), Jupiter live quote with labelled constant-product fallback.
- Phone-first UI (360px), light and dark, detail sheet, "How we calculated this".
- Security headers, input validation, rate limit, hashed 60 s cache, CI with `npm audit`, Dependabot.
