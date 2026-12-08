import { tokensMulti, walletBalancesCg, type CgEnv, type Plan } from "./coingecko.ts";
import { JUPITER_LABEL, quoteSell, type JupiterStatus } from "./jupiter.ts";
import { evaluateWallet, toUiAmount, type HoldingInput } from "./risk/exit.ts";
import { ALWAYS_CLEAR, THRESHOLDS, WSOL_MINT, type SpeedPct } from "./risk/thresholds.ts";
import { walletBalances, type RawBalance, type RpcEnv } from "./solana.ts";

export const MAX_MINTS = 100;
export const MAX_QUOTES = 8;

/** Speed-independent market snapshot; this is what gets cached and recorded. */
export interface Snapshot {
  asOf: string;
  plan: Plan;
  totalMints: number;
  processedMints: number;
  holdings: HoldingInput[];
  quotesTried: number;
  quotesOk: number;
  balancesSource: "coingecko" | "solana-rpc";
}

export type Env = CgEnv & RpcEnv & { JUPITER_BASE?: string };

export async function buildSnapshot(owner: string, env: Env, f: typeof fetch = fetch, now = new Date()): Promise<Snapshot> {
  // Analyst plan: CoinGecko's value-ranked wallet balances. Otherwise (or if it fails): Solana RPC.
  const cgBalances = await walletBalancesCg(owner, env, f);
  const balancesSource = cgBalances ? "coingecko" : "solana-rpc";
  const balances: RawBalance[] = cgBalances ?? await walletBalances(owner, env, f);
  const cgDecimals = new Map((cgBalances ?? []).map((b) => [b.mint, b.decimals]));
  const spl = balances.filter((b) => b.mint !== "SOL");
  const picked: RawBalance[] = spl.slice(0, MAX_MINTS);
  const sol = balances.find((b) => b.mint === "SOL");
  const lookup = [...new Set([WSOL_MINT, ...picked.map((b) => b.mint)])];
  const { plan, markets } = await tokensMulti(lookup, env, f);

  const holdings: HoldingInput[] = [];
  const add = (b: RawBalance, marketMint: string, symbol?: string, name?: string) => {
    const m = markets.get(marketMint);
    const decimals = b.mint === "SOL" ? 9 : m?.decimals ?? cgDecimals.get(b.mint) ?? null;
    holdings.push({
      mint: b.mint, symbol: symbol ?? m?.symbol ?? "?", name: name ?? m?.name ?? "Unknown token",
      raw: b.raw, decimals: decimals ?? 0,
      priceUsd: decimals === null ? null : m?.priceUsd ?? null,
      volume24hUsd: m?.volume24hUsd ?? null, totalReserveUsd: m?.totalReserveUsd ?? null,
      bestPoolReserveUsd: m?.topPools[0]?.reserveUsd ?? null, topPools: m?.topPools ?? [], quoteOutRaw: null,
    });
  };
  if (sol) add(sol, WSOL_MINT, "SOL", "Solana");
  for (const b of picked) add(b, b.mint);

  // Live quotes for the largest non-stable priced holdings.
  const value = (h: HoldingInput) => (h.priceUsd ? toUiAmount(h.raw, h.decimals) * h.priceUsd : 0);
  const toQuote = holdings.filter((h) => h.mint !== "SOL" && !ALWAYS_CLEAR.has(h.mint) && value(h) >= THRESHOLDS.dustUsd && h.bestPoolReserveUsd)
    .sort((a, b) => value(b) - value(a)).slice(0, MAX_QUOTES);
  let ok = 0;
  for (let i = 0; i < toQuote.length; i += 4) {
    await Promise.all(toQuote.slice(i, i + 4).map(async (h) => {
      h.jupiter = await quoteSell(h.mint, h.raw, f, { base: env.JUPITER_BASE });
      h.quoteOutRaw = h.jupiter.outRaw ?? null;
      if (h.jupiter.status === "ok") ok++;
    }));
  }
  return { asOf: now.toISOString(), plan, totalMints: spl.length, processedMints: picked.length, holdings, quotesTried: toQuote.length, quotesOk: ok, balancesSource };
}

function quoteStatusCounts(snap: Snapshot): Record<JupiterStatus, number> {
  const out: Record<JupiterStatus, number> = { ok: 0, "no-route": 0, "rate-limited": 0, timeout: 0, unavailable: 0 };
  for (const h of snap.holdings) {
    const s = h.jupiter?.status ?? (h.quoteOutRaw ? "ok" : null);
    if (s) out[s]++;
  }
  return out;
}

export function reportFrom(snap: Snapshot, speed: SpeedPct, source: "live" | "sample") {
  const { holdings, summary } = evaluateWallet(snap.holdings, speed);
  return {
    source, plan: snap.plan, asOf: snap.asOf, speed,
    totalMints: snap.totalMints, processedMints: snap.processedMints,
    quotes: { tried: snap.quotesTried, ok: snap.quotesOk, byStatus: quoteStatusCounts(snap), source: JUPITER_LABEL, max: MAX_QUOTES },
    balancesSource: snap.balancesSource ?? "solana-rpc",
    summary, holdings, thresholds: THRESHOLDS,
  };
}
export type Report = ReturnType<typeof reportFrom>;
