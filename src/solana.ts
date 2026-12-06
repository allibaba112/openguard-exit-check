import { base58Encode } from "./lib/base58.ts";
import { HttpError, fetchWithTimeout } from "./lib/http.ts";

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

export interface RawBalance { mint: string; raw: string }

export type RpcEnv = { RPC_URLS?: string; SOLANA_RPC_URL?: string };

/** Optional SOLANA_RPC_URL secret first (it may hold a key), then the public RPC_URLS list. */
export function rpcUrls(env: RpcEnv): string[] {
  const list = [env.SOLANA_RPC_URL || "", ...(env.RPC_URLS || DEFAULT_RPC).split(",")].map((s) => s.trim()).filter((s) => s.startsWith("https://"));
  return list.length ? list : [DEFAULT_RPC];
}

async function rpc<T>(urls: string[], method: string, params: unknown[], f: typeof fetch): Promise<T> {
  let last = 0;
  for (const url of urls) {
    const res = await fetchWithTimeout(f, url, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }, 8000).catch(() => null);
    if (!res) { last = 504; continue; }
    if (res.status === 403 || res.status === 429 || res.status >= 500) { last = res.status; continue; }
    if (!res.ok) throw new HttpError(502, `Solana RPC ${res.status}`);
    const body = (await res.json()) as { result?: T; error?: { message?: string } };
    if (body.error || body.result === undefined) throw new HttpError(502, "Solana RPC error");
    return body.result;
  }
  throw new HttpError(503, `Solana RPC unavailable (${last})`);
}

/** Decode a base64 SPL token account slice (bytes 0..72): mint (0..32), amount u64 LE (64..72). */
export function decodeTokenAccount(b64: string): RawBalance | null {
  const bin = atob(b64);
  if (bin.length < 72) return null;
  const bytes = new Uint8Array(72);
  for (let i = 0; i < 72; i++) bytes[i] = bin.charCodeAt(i);
  let amount = 0n;
  for (let i = 71; i >= 64; i--) amount = (amount << 8n) + BigInt(bytes[i] as number);
  return { mint: base58Encode(bytes.subarray(0, 32)), raw: amount.toString() };
}

type TokenAccountsResult = { value: { account: { data: [string, string] } }[] };

/** Native SOL (as mint "SOL") plus every non-zero SPL / Token-2022 balance, merged per mint. */
export async function walletBalances(owner: string, env: RpcEnv, f: typeof fetch = fetch): Promise<RawBalance[]> {
  const urls = rpcUrls(env);
  const opts = { encoding: "base64", dataSlice: { offset: 0, length: 72 }, commitment: "confirmed" };
  const [sol, a, b] = await Promise.all([
    rpc<{ value: number }>(urls, "getBalance", [owner, { commitment: "confirmed" }], f),
    rpc<TokenAccountsResult>(urls, "getTokenAccountsByOwner", [owner, { programId: TOKEN_PROGRAM }, opts], f),
    rpc<TokenAccountsResult>(urls, "getTokenAccountsByOwner", [owner, { programId: TOKEN_2022_PROGRAM }, opts], f),
  ]);
  const byMint = new Map<string, bigint>();
  for (const acc of [...a.value, ...b.value]) {
    const d = decodeTokenAccount(acc.account.data[0]);
    if (!d || d.raw === "0") continue;
    byMint.set(d.mint, (byMint.get(d.mint) ?? 0n) + BigInt(d.raw));
  }
  const out: RawBalance[] = [...byMint].map(([mint, raw]) => ({ mint, raw: raw.toString() }));
  if (sol.value > 0) out.unshift({ mint: "SOL", raw: String(sol.value) });
  return out;
}
