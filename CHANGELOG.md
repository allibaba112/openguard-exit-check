# Changelog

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
