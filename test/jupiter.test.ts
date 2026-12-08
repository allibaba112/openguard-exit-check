import { test } from "node:test";
import assert from "node:assert/strict";
import { JupiterGate, parseImpact, quoteSell } from "../src/jupiter.ts";
import { buildCheck, evaluateHolding, evaluateWallet, type HoldingInput } from "../src/risk/exit.ts";
import { buildSnapshot, reportFrom } from "../src/report.ts";
import multi from "./fixtures/multi.json" with { type: "json" };

const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const gate = () => new JupiterGate(100);
const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  (async () => new Response(JSON.stringify(body), { status, headers })) as typeof fetch;

test("ok quote: outRaw, impact as a fraction, venues de-duplicated; request is keyless, GET-only and never follows redirects", async () => {
  let seenUrl = ""; let seenInit: RequestInit | undefined;
  const f = (async (u: RequestInfo | URL, init?: RequestInit) => {
    seenUrl = String(u); seenInit = init;
    return new Response(JSON.stringify({ outAmount: "1234567", priceImpactPct: "0.0123", routePlan: [{ swapInfo: { label: "Orca" } }, { swapInfo: { label: "Orca" } }, { swapInfo: { label: "Raydium" } }] }));
  }) as typeof fetch;
  const q = await quoteSell(MINT, "5000000000", f, { gate: gate() });
  assert.deepEqual(q, { status: "ok", outRaw: "1234567", priceImpact: 0.0123, venues: ["Orca", "Raydium"] });
  assert.match(seenUrl, /^https:\/\/api\.jup\.ag\/swap\/v1\/quote\?inputMint=JUPyi.*&amount=5000000000/);
  assert.equal(seenInit?.redirect, "manual");
  assert.equal(seenInit?.method, undefined);
  assert.ok(!/api[-_]?key/i.test(seenUrl) && !JSON.stringify(seenInit).toLowerCase().includes("x-api-key"));
});

test("no route is labelled no-route, never a number", async () => {
  const q = await quoteSell(MINT, "1000", reply(400, { error: "No routes found", errorCode: "NO_ROUTES_FOUND" }), { gate: gate() });
  assert.deepEqual(q, { status: "no-route" });
  assert.equal((await quoteSell(MINT, "1000", reply(400, { errorCode: "TOKEN_NOT_TRADABLE" }), { gate: gate() })).status, "no-route");
  assert.equal((await quoteSell(MINT, "1000", reply(200, { outAmount: "0" }), { gate: gate() })).status, "no-route");
});

test("429 is rate-limited and cools the gate so no further calls go out", async () => {
  let calls = 0;
  const f = (async () => { calls++; return new Response("{}", { status: 429, headers: { "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 20) } }); }) as typeof fetch;
  const g = gate();
  assert.equal((await quoteSell(MINT, "1000", f, { gate: g })).status, "rate-limited");
  assert.equal((await quoteSell(MINT, "1000", f, { gate: g })).status, "rate-limited");
  assert.equal(calls, 1);
});

test("gate: per-minute budget, cooldown is clamped to 60 s, and it recovers", () => {
  const g = new JupiterGate(2);
  assert.ok(g.take(0) && g.take(10));
  assert.ok(!g.take(20));
  assert.ok(g.take(60_001));
  const c = new JupiterGate(10);
  c.cool(1e12, 0); // absurd reset header
  assert.ok(!c.take(59_000));
  assert.ok(c.take(60_001));
  const d = new JupiterGate(10);
  d.cool(null, 0); // no header: 30 s
  assert.ok(!d.take(29_000)); assert.ok(d.take(30_001));
});

test("timeout: a stalled fetch aborts and is labelled timeout", async () => {
  const f = ((_u: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_res, rej) => {
    init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
  })) as typeof fetch;
  const t0 = Date.now();
  const q = await quoteSell(MINT, "1000", f, { gate: gate(), timeoutMs: 40 });
  assert.equal(q.status, "timeout");
  assert.ok(Date.now() - t0 < 1000);
});

test("network error, 5xx, junk body and bad input are unavailable, and bad input makes no request", async () => {
  assert.equal((await quoteSell(MINT, "1000", (async () => { throw new TypeError("net"); }) as typeof fetch, { gate: gate() })).status, "unavailable");
  assert.equal((await quoteSell(MINT, "1000", reply(503, { error: "x" }), { gate: gate() })).status, "unavailable");
  assert.equal((await quoteSell(MINT, "1000", reply(200, { outAmount: "12.5" }), { gate: gate() })).status, "unavailable");
  assert.equal((await quoteSell(MINT, "1000", (async () => new Response("<html>", { status: 200 })) as typeof fetch, { gate: gate() })).status, "unavailable");
  let calls = 0;
  const f = (async () => { calls++; return new Response("{}"); }) as typeof fetch;
  assert.equal((await quoteSell("not-a-mint?x=1", "1000", f, { gate: gate() })).status, "unavailable");
  assert.equal((await quoteSell(MINT, "-5", f, { gate: gate() })).status, "unavailable");
  assert.equal(calls, 0);
});

test("a redirect is never followed and counts as unavailable", async () => {
  const f = (async () => new Response(null, { status: 302, headers: { location: "https://evil.example/" } })) as typeof fetch;
  assert.equal((await quoteSell(MINT, "1000", f, { gate: gate() })).status, "unavailable");
});

test("parseImpact accepts sane fractions only", () => {
  assert.equal(parseImpact("0.0123"), 0.0123);
  assert.equal(parseImpact("0"), 0);
  assert.equal(parseImpact("-1"), null);
  assert.equal(parseImpact("abc"), null);
  assert.equal(parseImpact(undefined), null);
  assert.equal(parseImpact("99"), null);
});

const base: HoldingInput = {
  mint: MINT, symbol: "JUP", name: "Jupiter", raw: "1000000000", decimals: 6,
  priceUsd: 1, volume24hUsd: 1_000_000, totalReserveUsd: 5_000_000, bestPoolReserveUsd: 2_000_000, topPools: [], quoteOutRaw: null,
};

test("check: gap = Jupiter USDC - model exit, with the arithmetic checked by hand", () => {
  // value $1000; model haircut = 1000 / (1_000_000 + 1000) = 0.000999...; model exit = 999.000999
  const h = { ...base, quoteOutRaw: "990000000", jupiter: { status: "ok" as const, outRaw: "990000000", priceImpact: 0.011, venues: ["Orca"] } };
  const c = evaluateHolding(h, 10).check;
  assert.equal(c.status, "ok");
  assert.equal(c.quoteUsd, 990);
  assert.ok(Math.abs((c.modelHaircut as number) - 1000 / 1_001_000) < 1e-12);
  assert.ok(Math.abs((c.modelExitUsd as number) - 1000 * (1 - 1000 / 1_001_000)) < 1e-9);
  assert.ok(Math.abs((c.gapUsd as number) - (990 - 1000 * (1 - 1000 / 1_001_000))) < 1e-9);
  assert.ok((c.gapUsd as number) < 0); // Jupiter pays less than the model
  assert.ok(Math.abs((c.quoteHaircut as number) - 0.01) < 1e-12);
  assert.equal(c.priceImpact, 0.011);
  assert.deepEqual(c.venues, ["Orca"]);
});

test("check: Jupiter paying more than CoinGecko's price gives a negative haircut and a positive gap", () => {
  const c = evaluateHolding({ ...base, jupiter: { status: "ok", outRaw: "1010000000" } }, 10).check;
  assert.ok((c.quoteHaircut as number) < 0);
  assert.ok((c.gapUsd as number) > 0);
});

test("check: every failure keeps numbers null, still shows the model, and says why", () => {
  for (const status of ["no-route", "rate-limited", "timeout", "unavailable"] as const) {
    const r = evaluateHolding({ ...base, jupiter: { status } }, 10);
    assert.equal(r.check.status, status);
    assert.equal(r.check.quoteUsd, null); assert.equal(r.check.gapUsd, null); assert.equal(r.check.priceImpact, null);
    assert.ok((r.check.modelExitUsd as number) > 0);
    assert.equal(r.costMethod, "estimate"); // grade falls back to the labelled estimate
    assert.match(r.check.note, /Jupiter/);
  }
});

test("check: stablecoins and unquoted holdings are 'not-checked' with an honest note", () => {
  const usdc = evaluateHolding({ ...base, mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" }, 10).check;
  assert.equal(usdc.status, "not-checked"); assert.match(usdc.note, /stablecoins and SOL/);
  const none = evaluateHolding(base, 10).check;
  assert.equal(none.status, "not-checked"); assert.match(none.note, /largest holdings/);
  const nm = evaluateHolding({ ...base, priceUsd: null }, 10).check;
  assert.equal(nm.status, "not-checked");
  assert.equal(buildCheck(base, 0, null, false).status, "not-checked");
});

test("legacy recordings (raw quote only) still produce a check, with no impact figure", () => {
  const c = evaluateHolding({ ...base, quoteOutRaw: "900000000" }, 10).check;
  assert.equal(c.status, "ok"); assert.equal(c.priceImpact, null); assert.equal(c.quoteUsd, 900);
});

test("wallet summary totals only count holdings with a real quote", () => {
  const a = { ...base, jupiter: { status: "ok" as const, outRaw: "900000000" }, quoteOutRaw: "900000000" };
  const b = { ...base, mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", jupiter: { status: "no-route" as const } };
  const { summary } = evaluateWallet([a, b], 10);
  assert.equal(summary.jupiter.quoted, 1);
  assert.equal(summary.jupiter.paperUsd, 1000);
  assert.equal(summary.jupiter.quotedExitUsd, 900);
  assert.ok(Math.abs(summary.jupiter.gapUsd - (900 - summary.jupiter.modelExitUsd)) < 1e-9);
});

const balancesDoc = { data: { attributes: { balances: [
  { network: "solana", token_type: "native", address: "x", decimals: 9, balance_raw: "2000000000" },
  { network: "solana", token_type: "spl", address: MINT, decimals: 6, balance_raw: "5000000000" },
] } } };

test("snapshot: a Jupiter 429 degrades that holding to a labelled estimate; the wallet still returns (runs last: it cools the shared gate)", async () => {
  const f = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (/api\.jup\.ag/.test(url)) return new Response("{}", { status: 429 });
    if (/wallets\/.+\/balances/.test(url)) return new Response(JSON.stringify(balancesDoc));
    return new Response(JSON.stringify(multi));
  }) as typeof fetch;
  const snap = await buildSnapshot("H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS", { CG_API_KEY: "K", CG_API_PLAN: "analyst" }, f);
  const rep = reportFrom(snap, 10, "live");
  assert.equal(rep.quotes.source, "Jupiter Metis (keyless)");
  assert.equal(rep.quotes.ok, 0);
  assert.equal(rep.quotes.byStatus["rate-limited"], rep.quotes.tried);
  assert.ok(rep.quotes.tried >= 1);
  const jup = rep.holdings.find((h) => h.mint === MINT)!;
  assert.equal(jup.check.status, "rate-limited");
  assert.equal(jup.costMethod, "estimate");
  assert.equal(rep.summary.jupiter.quoted, 0);
});
