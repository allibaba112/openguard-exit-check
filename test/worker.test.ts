import { test } from "node:test";
import assert from "node:assert/strict";
import { handleApi } from "../src/worker.ts";
import { isSolanaAddress } from "../src/lib/base58.ts";
import { decodeTokenAccount } from "../src/solana.ts";
import { parseMulti, cgConfig } from "../src/coingecko.ts";
import multi from "./fixtures/multi.json" with { type: "json" };

const call = (path: string, init?: RequestInit) => { const u = new URL("https://x.test" + path); return handleApi(new Request(u, init), u, {}); };

test("address validation", () => {
  assert.equal(isSolanaAddress("H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS"), true);
  assert.equal(isSolanaAddress("0xabc"), false);
  assert.equal(isSolanaAddress("H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjI"), false); // I not base58
  assert.equal(isSolanaAddress("<script>alert(1)</script>xxxxxxxxxxxxxxxxxx"), false);
});

test("API rejects bad input before any outbound call, with security headers", async () => {
  const r = await call("/api/exit?address=nope");
  assert.equal(r.status, 400);
  assert.match(r.headers.get("content-security-policy") ?? "", /default-src 'self'/);
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.equal((await call("/api/exit?address=H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS&speed=7")).status, 400);
  assert.equal((await call("/api/sample", { method: "POST" })).status, 405);
});

test("sample endpoint serves the recorded snapshot, labelled", async () => {
  const r = await call("/api/sample?speed=25");
  const body = await r.json() as { source: string; speed: number; holdings: unknown[]; summary: { paperValueUsd: number } };
  assert.equal(body.source, "sample"); assert.equal(body.speed, 25);
  assert.ok(body.holdings.length > 0); assert.ok(body.summary.paperValueUsd > 0);
});

test("decodeTokenAccount reads mint and u64 LE amount", () => {
  const bytes = new Uint8Array(72); bytes.fill(0, 0, 32); bytes[0] = 1; bytes[64] = 0x10; bytes[65] = 0x27; // 10000
  const d = decodeTokenAccount(btoa(String.fromCharCode(...bytes)));
  assert.equal(d?.raw, "10000"); assert.ok(isSolanaAddress(d?.mint));
  assert.equal(decodeTokenAccount(btoa("short")), null);
});

test("parseMulti reads recorded CoinGecko fixture", () => {
  const m = parseMulti(multi);
  const jup = m.get("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN");
  assert.ok(jup && jup.priceUsd && jup.priceUsd > 0 && jup.decimals === 6);
  assert.ok(jup.topPools.length > 0 && jup.topPools[0]!.reserveUsd >= (jup.topPools[1]?.reserveUsd ?? 0));
});

test("cgConfig picks plan; key only in header", () => {
  assert.equal(cgConfig({}).plan, "keyless");
  assert.equal(cgConfig({ CG_API_KEY: "k", CG_API_PLAN: "demo" }).plan, "demo");
  const a = cgConfig({ CG_API_KEY: "k", CG_API_PLAN: "analyst" });
  assert.equal(a.plan, "analyst"); assert.ok(!a.base.includes("k=")); assert.equal(a.headers["x-cg-pro-api-key"], "k");
});
