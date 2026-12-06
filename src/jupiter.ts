import { USDC_MINT } from "./risk/thresholds.ts";
import { fetchWithTimeout } from "./lib/http.ts";

/** Keyless Jupiter quote: USDC out (raw, 6 dp) for selling `raw` of `mint`. Null on any failure. */
export async function quoteToUsdc(mint: string, raw: string, f: typeof fetch = fetch): Promise<string | null> {
  const url = `https://lite-api.jup.ag/swap/v1/quote?inputMint=${mint}&outputMint=${USDC_MINT}&amount=${raw}&slippageBps=50`;
  try {
    const res = await fetchWithTimeout(f, url, { headers: { accept: "application/json" } }, 5000);
    if (!res.ok) return null;
    const body = (await res.json()) as { outAmount?: unknown };
    return typeof body.outAmount === "string" && /^\d{1,30}$/.test(body.outAmount) ? body.outAmount : null;
  } catch { return null; }
}
