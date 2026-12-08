import { ALWAYS_CLEAR, SPEEDS, THRESHOLDS, gradeFor, type Grade, type SpeedPct } from "./thresholds.ts";
import type { JupiterQuote, JupiterStatus } from "../jupiter.ts";

/** Market + balance facts for one holding, as cached (speed-independent). */
export interface HoldingInput {
  mint: string;
  symbol: string;
  name: string;
  /** Raw integer amount as a decimal string (u64 / u128 safe). */
  raw: string;
  decimals: number;
  priceUsd: number | null;
  /** Token-wide 24h volume in USD (CoinGecko volume_usd.h24). */
  volume24hUsd: number | null;
  /** Token-wide liquidity in USD (CoinGecko total_reserve_in_usd). */
  totalReserveUsd: number | null;
  /** Deepest pool reserve in USD, plus a few top pools for the detail sheet. */
  bestPoolReserveUsd: number | null;
  topPools: { name: string; address: string; reserveUsd: number; volume24hUsd: number }[];
  /** Live quote: USDC out (raw, 6 decimals) for selling the full balance. */
  quoteOutRaw: string | null;
  /** What Jupiter said, including failures. Absent if the holding was never quoted (or in older recordings). */
  jupiter?: JupiterQuote;
}

export type CostMethod = "quote" | "estimate" | "stable" | "none";

/** Jupiter quote next to our own constant-product model, for one holding. */
export interface ExitCheck {
  status: JupiterStatus | "not-checked";
  /** One plain sentence saying what happened. Always set. */
  note: string;
  /** USDC Jupiter would pay for the whole balance. */
  quoteUsd: number | null;
  /** 1 - quote / CoinGecko value. Can be negative when Jupiter pays more than CoinGecko's price. */
  quoteHaircut: number | null;
  /** Jupiter's own price-impact figure (fraction). */
  priceImpact: number | null;
  venues: string[];
  /** Our constant-product model: haircut, and value x (1 - haircut). */
  modelHaircut: number | null;
  modelExitUsd: number | null;
  /** quoteUsd - modelExitUsd. Positive means Jupiter pays more than our model said. */
  gapUsd: number | null;
  /** gapUsd as a share of the holding's paper value. */
  gapShare: number | null;
}

export interface HoldingResult {
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number | null;
  valueUsd: number;
  grade: Grade;
  cost: number | null;
  costMethod: CostMethod;
  days: number | null;
  daysCapped: boolean;
  sellableTodayUsd: number;
  quoteUsd: number | null;
  volume24hUsd: number | null;
  totalReserveUsd: number | null;
  bestPoolReserveUsd: number | null;
  positionShareOfLiquidity: number | null;
  topPools: HoldingInput["topPools"];
  sentence: string;
  check: ExitCheck;
}

export interface WalletSummary {
  paperValueUsd: number;
  realisticExitUsd: number;
  sellableTodayUsd: number;
  noMarketCount: number;
  dustCount: number;
  dustValueUsd: number;
  /** Totals over holdings that got a real Jupiter quote only. */
  jupiter: { quoted: number; paperUsd: number; modelExitUsd: number; quotedExitUsd: number; gapUsd: number };
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** raw / 10^decimals with BigInt, so large u64 balances keep their precision. */
export function toUiAmount(raw: string, decimals: number): number {
  if (!/^\d{1,40}$/.test(raw)) throw new RangeError("raw amount must be a non-negative integer string");
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 30) throw new RangeError("bad decimals");
  const big = BigInt(raw);
  const base = 10n ** BigInt(decimals);
  const whole = big / base;
  const frac = big % base;
  return Number(whole) + (decimals === 0 ? 0 : Number(frac) / Number(base));
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** cost = 1 - quoteUsdc / value, clamped to [0,1]. Quote is USDC raw (6 dp). */
export function quoteCost(quoteOutRaw: string, valueUsd: number): number {
  if (!isNum(valueUsd) || valueUsd <= 0) throw new RangeError("value must be > 0");
  const out = toUiAmount(quoteOutRaw, 6);
  return clamp01(1 - out / valueUsd);
}

/** Constant-product estimate: token-side reserve R/2; cost = v / (R/2 + v). */
export function cpmmCost(valueUsd: number, poolReserveUsd: number): number {
  if (!isNum(valueUsd) || valueUsd < 0) throw new RangeError("value must be >= 0");
  if (!isNum(poolReserveUsd) || poolReserveUsd <= 0) throw new RangeError("reserve must be > 0");
  return clamp01(valueUsd / (poolReserveUsd / 2 + valueUsd));
}

/** Days to exit = value / (s * V). Infinity when V is 0. */
export function daysToExit(valueUsd: number, volume24hUsd: number, share: number): number {
  if (!isNum(valueUsd) || valueUsd < 0) throw new RangeError("value must be >= 0");
  if (!isNum(volume24hUsd) || volume24hUsd < 0) throw new RangeError("volume must be >= 0");
  if (!isNum(share) || share <= 0 || share > 1) throw new RangeError("share must be in (0,1]");
  if (volume24hUsd === 0) return Infinity;
  return valueUsd / (share * volume24hUsd);
}

const pct = (x: number) => (x < 0.001 ? "under 0.1%" : `about ${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`);
function daysText(d: number, capped: boolean): string {
  if (capped) return `more than ${THRESHOLDS.daysDisplayCap} days`;
  if (d < 1) return "under a day";
  const r = Math.round(d);
  return `${r} day${r === 1 ? "" : "s"}`;
}

const EMPTY_CHECK = { quoteUsd: null, quoteHaircut: null, priceImpact: null, venues: [], modelHaircut: null, modelExitUsd: null, gapUsd: null, gapShare: null } as const;
const FAIL_NOTE: Record<Exclude<JupiterStatus, "ok">, string> = {
  "no-route": "Jupiter found no route to sell the whole balance into USDC, so there is no quote to compare. The position may be too big for the pools it can reach, or the token may not trade. Treat the exit cost as unconfirmed.",
  "rate-limited": "Jupiter's free quote limit was reached, so this was not quoted. The exit cost is our estimate. Try again in a minute.",
  timeout: "Jupiter did not answer in time, so this was not quoted. The exit cost is our estimate.",
  unavailable: "Jupiter's quote service gave no usable answer, so this was not quoted. The exit cost is our estimate.",
};

/** Compare Jupiter's quote with our model. Never invents a number: failures keep every figure null. */
export function buildCheck(h: HoldingInput, valueUsd: number, reserve: number | null, stable: boolean): ExitCheck {
  if (stable) return { ...EMPTY_CHECK, venues: [], status: "not-checked", note: "Not quoted: stablecoins and SOL are graded Clear without a quote." };
  // Older recordings only kept the raw quote; treat it as an "ok" quote with no impact figure.
  const jq: JupiterQuote | undefined = h.jupiter ?? (h.quoteOutRaw ? { status: "ok", outRaw: h.quoteOutRaw, priceImpact: null } : undefined);
  if (!jq) return { ...EMPTY_CHECK, venues: [], status: "not-checked", note: "Not quoted: only the largest holdings by value are checked, to stay inside Jupiter's free limit." };
  const modelHaircut = reserve && valueUsd > 0 ? cpmmCost(valueUsd, reserve) : null;
  const modelExitUsd = modelHaircut === null ? null : valueUsd * (1 - modelHaircut);
  if (jq.status !== "ok" || !jq.outRaw || valueUsd <= 0) {
    return { ...EMPTY_CHECK, venues: [], status: jq.status === "ok" ? "unavailable" : jq.status, note: FAIL_NOTE[jq.status === "ok" ? "unavailable" : jq.status], modelHaircut, modelExitUsd };
  }
  const quoteUsd = toUiAmount(jq.outRaw, 6);
  const gapUsd = modelExitUsd === null ? null : quoteUsd - modelExitUsd;
  return {
    status: "ok", quoteUsd, quoteHaircut: 1 - quoteUsd / valueUsd, priceImpact: jq.priceImpact ?? null, venues: jq.venues ?? [],
    modelHaircut, modelExitUsd, gapUsd, gapShare: gapUsd === null ? null : gapUsd / valueUsd,
    note: "Jupiter quote for selling the whole balance into USDC, next to our model.",
  };
}

export function evaluateHolding(h: HoldingInput, speed: SpeedPct): HoldingResult {
  const share = SPEEDS[speed];
  const amount = toUiAmount(h.raw, h.decimals);
  const price = isNum(h.priceUsd) && h.priceUsd > 0 ? h.priceUsd : null;
  const valueUsd = price ? amount * price : 0;
  const vol = isNum(h.volume24hUsd) && h.volume24hUsd >= 0 ? h.volume24hUsd : null;
  const reserve = isNum(h.bestPoolReserveUsd) && h.bestPoolReserveUsd > 0 ? h.bestPoolReserveUsd : null;
  const base = {
    mint: h.mint, symbol: h.symbol, name: h.name, amount, priceUsd: price, valueUsd,
    volume24hUsd: vol, totalReserveUsd: isNum(h.totalReserveUsd) ? h.totalReserveUsd : null,
    bestPoolReserveUsd: reserve, topPools: h.topPools,
    positionShareOfLiquidity: reserve && valueUsd > 0 ? valueUsd / reserve : null,
  };
  const stable = ALWAYS_CLEAR.has(h.mint) || h.mint === "SOL";
  if (!price || (!stable && (!vol || !reserve))) {
    return { ...base, grade: "no-market", cost: null, costMethod: "none", days: null, daysCapped: false,
      sellableTodayUsd: 0, quoteUsd: null,
      check: { ...EMPTY_CHECK, venues: [], status: "not-checked", note: "Not quoted: there is no market we can see." },
      sentence: !price ? "CoinGecko has no price for this token, so it is not counted." : "No pool or no trading in the last 24 hours, so there is no market we can see." };
  }
  const days = vol ? daysToExit(valueUsd, vol, share) : 0;
  const daysCapped = days > THRESHOLDS.daysDisplayCap;
  const sellableTodayUsd = vol ? Math.min(valueUsd, share * vol) : valueUsd;
  let cost: number;
  let costMethod: CostMethod;
  let quoteUsd: number | null = null;
  if (stable) { cost = 0; costMethod = "stable"; }
  else if (h.quoteOutRaw && valueUsd > 0) {
    cost = quoteCost(h.quoteOutRaw, valueUsd); costMethod = "quote"; quoteUsd = toUiAmount(h.quoteOutRaw, 6);
  } else { cost = cpmmCost(valueUsd, reserve as number); costMethod = "estimate"; }
  const grade = stable ? "clear" : gradeFor(cost, days);
  const speedTxt = `${speed}% of daily volume`;
  const sentence = stable
    ? `Deep market; not quoted. Selling all of it would take ${daysText(days, daysCapped)} at ${speedTxt}.`
    : `Selling all of it would cost ${pct(cost)}${costMethod === "estimate" ? " (estimate)" : ""} and take ${daysText(days, daysCapped)} at ${speedTxt}.`;
  const check = buildCheck(h, valueUsd, reserve, stable);
  return { ...base, grade, cost, costMethod, days, daysCapped, sellableTodayUsd, quoteUsd, sentence, check };
}

export function evaluateWallet(holdings: HoldingInput[], speed: SpeedPct): { holdings: HoldingResult[]; summary: WalletSummary } {
  const all = holdings.map((h) => evaluateHolding(h, speed)).sort((a, b) => b.valueUsd - a.valueUsd);
  const summary: WalletSummary = { paperValueUsd: 0, realisticExitUsd: 0, sellableTodayUsd: 0, noMarketCount: 0, dustCount: 0, dustValueUsd: 0,
    jupiter: { quoted: 0, paperUsd: 0, modelExitUsd: 0, quotedExitUsd: 0, gapUsd: 0 } };
  const shown: HoldingResult[] = [];
  for (const r of all) {
    if (r.grade === "no-market") { summary.noMarketCount++; shown.push(r); continue; }
    summary.paperValueUsd += r.valueUsd;
    summary.realisticExitUsd += r.valueUsd * (1 - (r.cost ?? 0));
    summary.sellableTodayUsd += r.sellableTodayUsd;
    const c = r.check;
    if (c.status === "ok" && c.quoteUsd !== null && c.modelExitUsd !== null && c.gapUsd !== null) {
      const j = summary.jupiter;
      j.quoted++; j.paperUsd += r.valueUsd; j.modelExitUsd += c.modelExitUsd; j.quotedExitUsd += c.quoteUsd; j.gapUsd += c.gapUsd;
    }
    if (r.valueUsd < THRESHOLDS.dustUsd) { summary.dustCount++; summary.dustValueUsd += r.valueUsd; continue; }
    shown.push(r);
  }
  // Priced holdings first (by value), then no-market tokens.
  shown.sort((a, b) => (a.grade === "no-market" ? 1 : 0) - (b.grade === "no-market" ? 1 : 0) || b.valueUsd - a.valueUsd);
  return { holdings: shown, summary };
}
