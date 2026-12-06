import { HttpError, fetchWithTimeout } from "./lib/http.ts";

export type Plan = "analyst" | "demo" | "keyless";
export interface CgEnv { CG_API_KEY?: string; CG_API_PLAN?: string }
interface CgConfig { plan: Plan; base: string; headers: Record<string, string>; chunk: number }

/** The key stays in the Worker env and only ever goes into the outbound header. */
export function cgConfig(env: CgEnv): CgConfig {
  const key = (env.CG_API_KEY || "").trim();
  const plan = (env.CG_API_PLAN || "demo").trim().toLowerCase();
  if (key && ["analyst", "lite", "pro", "enterprise"].includes(plan))
    return { plan: "analyst", base: "https://pro-api.coingecko.com/api/v3/onchain", headers: { "x-cg-pro-api-key": key, accept: "application/json" }, chunk: 50 };
  if (key)
    return { plan: "demo", base: "https://api.coingecko.com/api/v3/onchain", headers: { "x-cg-demo-api-key": key, accept: "application/json" }, chunk: 30 };
  return { plan: "keyless", base: "https://api.geckoterminal.com/api/v2", headers: { accept: "application/json;version=20230302" }, chunk: 30 };
}

export interface TokenMarket {
  symbol: string; name: string; decimals: number | null; priceUsd: number | null;
  volume24hUsd: number | null; totalReserveUsd: number | null;
  topPools: { name: string; address: string; reserveUsd: number; volume24hUsd: number }[];
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown, max = 64): string => (typeof v === "string" ? v.slice(0, max) : "");

interface MultiResponse {
  data?: { attributes?: Record<string, unknown>; relationships?: { top_pools?: { data?: { id?: string }[] } } }[];
  included?: { id?: string; type?: string; attributes?: Record<string, unknown> }[];
}

/** Parse one tokens/multi?include=top_pools response into a map keyed by mint. */
export function parseMulti(body: MultiResponse): Map<string, TokenMarket> {
  const pools = new Map<string, TokenMarket["topPools"][number]>();
  for (const p of body.included ?? []) {
    if (p.type !== "pool" || !p.id || !p.attributes) continue;
    const a = p.attributes;
    pools.set(p.id, {
      name: str(a.name, 80), address: str(a.address),
      reserveUsd: num(a.reserve_in_usd) ?? 0,
      volume24hUsd: num((a.volume_usd as Record<string, unknown> | undefined)?.h24) ?? 0,
    });
  }
  const out = new Map<string, TokenMarket>();
  for (const t of body.data ?? []) {
    const a = t.attributes ?? {};
    const mint = str(a.address);
    if (!mint) continue;
    const top = (t.relationships?.top_pools?.data ?? []).map((r) => (r.id ? pools.get(r.id) : undefined))
      .filter((p): p is NonNullable<typeof p> => !!p).sort((x, y) => y.reserveUsd - x.reserveUsd).slice(0, 3);
    const dec = num(a.decimals);
    out.set(mint, {
      symbol: str(a.symbol, 16) || "?", name: str(a.name, 64) || "Unknown token",
      decimals: dec !== null && Number.isInteger(dec) ? dec : null,
      priceUsd: num(a.price_usd), totalReserveUsd: num(a.total_reserve_in_usd),
      volume24hUsd: num((a.volume_usd as Record<string, unknown> | undefined)?.h24), topPools: top,
    });
  }
  return out;
}

export async function tokensMulti(mints: string[], env: CgEnv, f: typeof fetch = fetch): Promise<{ plan: Plan; markets: Map<string, TokenMarket>; calls: number }> {
  const cfg = cgConfig(env);
  const markets = new Map<string, TokenMarket>();
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += cfg.chunk) chunks.push(mints.slice(i, i + cfg.chunk));
  const results = await Promise.all(chunks.map(async (c) => {
    const res = await fetchWithTimeout(f, `${cfg.base}/networks/solana/tokens/multi/${c.join(",")}?include=top_pools`, { headers: cfg.headers }, 8000);
    if (res.status === 429) throw new HttpError(503, "Data provider busy, retry in 30 seconds");
    if (!res.ok) throw new HttpError(502, `CoinGecko ${res.status}`);
    return parseMulti((await res.json()) as MultiResponse);
  }));
  for (const m of results) for (const [k, v] of m) markets.set(k, v);
  return { plan: cfg.plan, markets, calls: chunks.length };
}

export interface WalletBalance { mint: string; raw: string; decimals: number | null }

/**
 * Analyst plan only: value-ranked Solana holdings (GET /onchain/wallets/{address}/balances).
 * Returns null on any other plan or on failure, so callers fall back to the Solana RPC.
 */
export async function walletBalancesCg(owner: string, env: CgEnv, f: typeof fetch = fetch, perPage = 100): Promise<WalletBalance[] | null> {
  const cfg = cgConfig(env);
  if (cfg.plan !== "analyst") return null;
  try {
    const res = await fetchWithTimeout(f, `${cfg.base}/wallets/${owner}/balances?networks=solana&sort=value_usd_desc&per_page=${perPage}`, { headers: cfg.headers }, 8000);
    if (!res.ok) return null;
    return parseWalletBalances((await res.json()) as WalletBalancesResponse);
  } catch { return null; }
}

interface WalletBalancesResponse { data?: { attributes?: { balances?: Record<string, unknown>[] } } }

export function parseWalletBalances(body: WalletBalancesResponse): WalletBalance[] {
  const out: WalletBalance[] = [];
  for (const b of body.data?.attributes?.balances ?? []) {
    if (b.network !== "solana") continue;
    const raw = typeof b.balance_raw === "string" && /^\d{1,40}$/.test(b.balance_raw) ? b.balance_raw : null;
    if (!raw || raw === "0") continue;
    const native = b.token_type === "native";
    const mint = native ? "SOL" : str(b.address);
    if (!mint) continue;
    const dec = num(b.decimals);
    out.push({ mint, raw, decimals: native ? 9 : dec !== null && Number.isInteger(dec) ? dec : null });
  }
  return out;
}
