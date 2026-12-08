import { USDC_MINT } from "./risk/thresholds.ts";
import { fetchWithTimeout } from "./lib/http.ts";
import { isSolanaAddress } from "./lib/base58.ts";

/**
 * Keyless Jupiter quote check. Uses the Metis Swap API `/swap/v1/quote` on Jupiter's free, no-key tier
 * (documented limit: 0.5 requests/second, 30 per minute, shared by everyone behind the same Worker IP).
 * Jupiter's terms ask integrators to label the API used, so the UI says "Jupiter Metis".
 * Read-only: no swap transaction is ever requested, built or signed.
 */
export const JUPITER_LABEL = "Jupiter Metis (keyless)";
export const DEFAULT_JUPITER_BASE = "https://api.jup.ag";
export const JUPITER_TIMEOUT_MS = 4000;

/** What happened when we asked Jupiter. Anything but "ok" carries no number, and the UI says why. */
export type JupiterStatus = "ok" | "no-route" | "rate-limited" | "timeout" | "unavailable";

export interface JupiterQuote {
  status: JupiterStatus;
  /** USDC out (raw, 6 decimals) for selling the full balance. Only when status is "ok". */
  outRaw?: string;
  /** Jupiter's own price-impact figure as a fraction (0.01 = 1%). Null if Jupiter did not send a usable one. */
  priceImpact?: number | null;
  /** Venues on the route, de-duplicated, at most 4. */
  venues?: string[];
}

/** A small in-isolate guard so one busy Worker cannot burn Jupiter's free limit or hammer it after a 429. */
export class JupiterGate {
  private stamps: number[] = [];
  private coolUntil = 0;
  private perMinute: number;
  constructor(perMinute = 24) { this.perMinute = perMinute; }
  /** True if a request may go out now. Counts it against the per-minute budget. */
  take(now = Date.now()): boolean {
    if (now < this.coolUntil) return false;
    this.stamps = this.stamps.filter((t) => now - t < 60_000);
    if (this.stamps.length >= this.perMinute) return false;
    this.stamps.push(now);
    return true;
  }
  /** After a 429: stay quiet until Jupiter's reset time (clamped to 1..60 s, default 30 s). */
  cool(resetUnixSec: number | null, now = Date.now()): void {
    const ms = resetUnixSec && Number.isFinite(resetUnixSec) ? resetUnixSec * 1000 - now : 30_000;
    this.coolUntil = Math.max(this.coolUntil, now + Math.min(60_000, Math.max(1000, ms)));
  }
}
export const defaultGate = new JupiterGate();

const NO_ROUTE_CODES = /^(NO_ROUTES_FOUND|COULD_NOT_FIND_ANY_ROUTE|TOKEN_NOT_TRADABLE|ROUTE_PLAN_DOES_NOT_CONSUME_ALL_THE_AMOUNT)$/;

/** Parse Jupiter's priceImpactPct (a decimal string holding a fraction). Null unless it is a sane number. */
export function parseImpact(v: unknown): number | null {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 10 ? n : null;
}

export interface QuoteOpts { base?: string; gate?: JupiterGate; timeoutMs?: number }

/** Quote selling `raw` of `mint` into USDC. Never throws; every failure maps to a labelled status. */
export async function quoteSell(mint: string, raw: string, f: typeof fetch = fetch, opts: QuoteOpts = {}): Promise<JupiterQuote> {
  if (!isSolanaAddress(mint) || !/^[1-9]\d{0,29}$/.test(raw)) return { status: "unavailable" };
  if (!(opts.gate ?? defaultGate).take()) return { status: "rate-limited" };
  const base = (opts.base ?? DEFAULT_JUPITER_BASE).replace(/\/+$/, "");
  const url = `${base}/swap/v1/quote?inputMint=${encodeURIComponent(mint)}&outputMint=${USDC_MINT}&amount=${raw}&slippageBps=50`;
  try {
    const res = await fetchWithTimeout(f, url, { headers: { accept: "application/json" }, redirect: "manual" }, opts.timeoutMs ?? JUPITER_TIMEOUT_MS);
    // "manual" never follows a redirect (workerd needs a compat flag for "error"); any 3xx is treated as a failure.
    if (res.status >= 300 && res.status < 400) return { status: "unavailable" };
    if (res.status === 429) {
      (opts.gate ?? defaultGate).cool(Number(res.headers.get("x-ratelimit-reset")) || null);
      return { status: "rate-limited" };
    }
    let body: Record<string, unknown> = {};
    try { body = (await res.json()) as Record<string, unknown>; } catch { /* handled below */ }
    if (!res.ok) {
      return { status: typeof body.errorCode === "string" && NO_ROUTE_CODES.test(body.errorCode) ? "no-route" : "unavailable" };
    }
    const out = body.outAmount;
    if (typeof out !== "string" || !/^\d{1,30}$/.test(out)) return { status: "unavailable" };
    if (out === "0") return { status: "no-route" };
    const plan = Array.isArray(body.routePlan) ? body.routePlan : [];
    const venues = [...new Set(plan.flatMap((p) => {
      const label = (p as { swapInfo?: { label?: unknown } })?.swapInfo?.label;
      return typeof label === "string" && label.length <= 40 ? [label] : [];
    }))].slice(0, 4);
    return { status: "ok", outRaw: out, priceImpact: parseImpact(body.priceImpactPct), venues };
  } catch (e) {
    return { status: e instanceof DOMException && e.name === "AbortError" ? "timeout" : "unavailable" };
  }
}
