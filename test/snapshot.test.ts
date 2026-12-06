import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot, reportFrom } from "../src/report.ts";
import { parseWalletBalances } from "../src/coingecko.ts";
import multi from "./fixtures/multi.json" with { type: "json" };

const OWNER = "H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
// Shape from CoinGecko's documented example for /onchain/wallets/{address}/balances, Solana values.
const balancesDoc = { data: { attributes: { balances: [
  { network: "solana", token_type: "native", address: "x", decimals: 9, balance_raw: "2000000000" },
  { network: "solana", token_type: "spl", address: JUP, decimals: 6, balance_raw: "5000000000" },
  { network: "solana", token_type: "spl", address: "bad", decimals: 6, balance_raw: "-1" },
  { network: "eth", token_type: "erc20", address: "0xabc", decimals: 18, balance_raw: "1" },
] } } };

test("parseWalletBalances keeps valid Solana rows and maps native to SOL", () => {
  assert.deepEqual(parseWalletBalances(balancesDoc), [
    { mint: "SOL", raw: "2000000000", decimals: 9 }, { mint: JUP, raw: "5000000000", decimals: 6 },
  ]);
});

const fake = (routes: { match: RegExp; status?: number; body: unknown }[], seen: string[]) =>
  (async (input: RequestInfo | URL) => {
    const url = String(input); seen.push(url);
    const r = routes.find((x) => x.match.test(url));
    return new Response(JSON.stringify(r?.body ?? {}), { status: r ? r.status ?? 200 : 404 });
  }) as typeof fetch;

test("Analyst plan: balances from CoinGecko, key only in header, quote applied", async () => {
  const seen: string[] = [];
  const f = fake([
    { match: /wallets\/.+\/balances/, body: balancesDoc },
    { match: /tokens\/multi/, body: multi },
    { match: /lite-api\.jup\.ag/, body: { outAmount: "1000000" } },
  ], seen);
  const snap = await buildSnapshot(OWNER, { CG_API_KEY: "SECRET_TEST_KEY", CG_API_PLAN: "analyst" }, f);
  assert.equal(snap.balancesSource, "coingecko"); assert.equal(snap.plan, "analyst");
  assert.ok(seen.every((u) => !u.includes("SECRET_TEST_KEY")));
  assert.ok(!seen.some((u) => u.includes("mainnet-beta"))); // no RPC needed
  const jup = snap.holdings.find((h) => h.mint === JUP);
  assert.equal(jup?.quoteOutRaw, "1000000");
  const rep = reportFrom(snap, 10, "live");
  assert.equal(rep.holdings.find((h) => h.mint === JUP)?.costMethod, "quote");
  assert.equal(rep.holdings.find((h) => h.mint === "SOL")?.grade, "clear");
});

test("Keyless: falls through 403 RPC to the next URL, then a clear error when all refuse", async () => {
  const seen: string[] = [];
  const f = fake([{ match: /rpc-a/, status: 403, body: {} }, { match: /rpc-b/, status: 403, body: {} }], seen);
  await assert.rejects(buildSnapshot(OWNER, { RPC_URLS: "https://rpc-a.test,https://rpc-b.test" }, f), /Solana RPC unavailable/);
  assert.ok(seen.some((u) => u.includes("rpc-b")));
});
