import { HttpError, RateLimiter, json, sha256Hex, withSecurityHeaders } from "./lib/http.ts";
import { isSolanaAddress } from "./lib/base58.ts";
import { parseSpeed } from "./risk/thresholds.ts";
import { buildSnapshot, reportFrom, type Env, type Snapshot } from "./report.ts";
import sample from "./samples/sample.json" with { type: "json" };

interface WorkerEnv extends Env { ASSETS: Fetcher }

const limiter = new RateLimiter(20, 60_000);
const CACHE_TTL = 60;

async function cachedSnapshot(address: string, env: Env): Promise<Snapshot> {
  // Keyed by a hash so no readable wallet history is kept (POPIA minimality).
  const key = new Request(`https://cache.exit-check.invalid/v1/${await sha256Hex(address)}`);
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const hit = cache ? await cache.match(key) : undefined;
  if (hit) return (await hit.json()) as Snapshot;
  const snap = await buildSnapshot(address, env);
  if (cache) await cache.put(key, new Response(JSON.stringify(snap), { headers: { "cache-control": `max-age=${CACHE_TTL}` } }));
  return snap;
}

export async function handleApi(req: Request, url: URL, env: Env): Promise<Response> {
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405, { allow: "GET" });
  if (url.pathname === "/healthz") return json({ ok: true });
  const speed = parseSpeed(url.searchParams.get("speed"));
  if (speed === null) return json({ error: "Sell speed must be 5, 10 or 25." }, 400);
  if (url.pathname === "/api/sample") return json(reportFrom(sample as Snapshot, speed, "sample"));
  if (url.pathname !== "/api/exit") return json({ error: "Not found" }, 404);

  const address = (url.searchParams.get("address") || "").trim();
  if (!isSolanaAddress(address)) return json({ error: "That is not a Solana wallet address. It should be 32 to 44 letters and numbers." }, 400);
  const ip = req.headers.get("cf-connecting-ip") || "local";
  if (!limiter.allow(ip)) return json({ error: "Too many checks. Wait a minute and try again." }, 429, { "retry-after": "60" });
  try {
    return json(reportFrom(await cachedSnapshot(address, env), speed, "live"));
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    let msg = e instanceof HttpError ? e.message : "Something went wrong. Try again, or open the sample wallet.";
    if (msg.startsWith("Solana RPC unavailable")) msg = "The public Solana RPC refused this server. The operator can add an Analyst key or a free RPC URL; meanwhile, try the sample wallet.";
    return json({ error: msg }, status >= 400 && status < 600 ? status : 500);
  }
}

export default {
  async fetch(req: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/healthz") return handleApi(req, url, env);
    const res = await env.ASSETS.fetch(req);
    return withSecurityHeaders(res);
  },
} satisfies ExportedHandler<WorkerEnv>;
