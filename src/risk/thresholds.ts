// Every grade threshold lives here, and the UI shows these same values in
// "How we calculated this". Change them here and nowhere else.
export const THRESHOLDS = {
  clear: { maxCost: 0.01, maxDays: 1 },
  watch: { maxCost: 0.05, maxDays: 7 },
  daysDisplayCap: 365,
  dustUsd: 0.01,
} as const;

export const SPEEDS = { 5: 0.05, 10: 0.1, 25: 0.25 } as const;
export type SpeedPct = keyof typeof SPEEDS;
export const DEFAULT_SPEED: SpeedPct = 10;

export function parseSpeed(raw: string | null | undefined): SpeedPct | null {
  if (raw == null || raw === "") return DEFAULT_SPEED;
  if (raw === "5" || raw === "10" || raw === "25") return Number(raw) as SpeedPct;
  return null;
}

export type Grade = "clear" | "watch" | "stuck" | "no-market";

/** Grade from exit cost (0..1) and days to exit. Throws on invalid input. */
export function gradeFor(cost: number, days: number): Exclude<Grade, "no-market"> {
  if (!Number.isFinite(cost) || cost < 0 || cost > 1) throw new RangeError("cost must be in [0,1]");
  if (Number.isNaN(days) || days < 0) throw new RangeError("days must be >= 0");
  if (cost < THRESHOLDS.clear.maxCost && days <= THRESHOLDS.clear.maxDays) return "clear";
  if (cost < THRESHOLDS.watch.maxCost && days <= THRESHOLDS.watch.maxDays) return "watch";
  return "stuck";
}

/** Mints graded Clear without a quote: USDC, USDT, PYUSD, wSOL (and native SOL). */
export const ALWAYS_CLEAR = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
  "So11111111111111111111111111111111111111112",
]);
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";
