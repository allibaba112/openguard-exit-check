import { test } from "node:test";
import assert from "node:assert/strict";
import { clamp01, cpmmCost, daysToExit, evaluateHolding, evaluateWallet, quoteCost, toUiAmount, type HoldingInput } from "../src/risk/exit.ts";
import { gradeFor, parseSpeed, THRESHOLDS } from "../src/risk/thresholds.ts";

const base: HoldingInput = {
  mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP", name: "Jupiter", raw: "1000000000", decimals: 6,
  priceUsd: 1, volume24hUsd: 1_000_000, totalReserveUsd: 5_000_000, bestPoolReserveUsd: 2_000_000, topPools: [], quoteOutRaw: null,
};

test("toUiAmount uses BigInt precision", () => {
  assert.equal(toUiAmount("18446744073709551615", 9), 18446744073.709551615);
  assert.equal(toUiAmount("1500000", 6), 1.5);
  assert.throws(() => toUiAmount("-1", 6), RangeError);
  assert.throws(() => toUiAmount("1.5", 6), RangeError);
  assert.throws(() => toUiAmount("1", NaN), RangeError);
});

test("clamp01", () => { assert.equal(clamp01(-0.2), 0); assert.equal(clamp01(1.4), 1); assert.equal(clamp01(0.3), 0.3); });

test("quoteCost = 1 - usdcOut/value, clamped", () => {
  assert.ok(Math.abs(quoteCost("930000000", 1000) - 0.07) < 1e-12);
  assert.equal(quoteCost("2000000000", 1000), 0); // quote above CG value -> 0, not negative
  assert.throws(() => quoteCost("1", 0), RangeError);
  assert.throws(() => quoteCost("1", NaN), RangeError);
});

test("cpmmCost = v / (R/2 + v)", () => {
  assert.equal(cpmmCost(1000, 2000), 0.5);
  assert.ok(Math.abs(cpmmCost(1000, 2_000_000) - 1000 / 1_001_000) < 1e-15);
  assert.throws(() => cpmmCost(-1, 100), RangeError);
  assert.throws(() => cpmmCost(10, 0), RangeError);
});

test("daysToExit = value / (s*V)", () => {
  assert.equal(daysToExit(1000, 10_000, 0.1), 1);
  assert.equal(daysToExit(1000, 0, 0.1), Infinity);
  assert.throws(() => daysToExit(NaN, 1, 0.1), RangeError);
  assert.throws(() => daysToExit(1, 1, 0), RangeError);
});

test("gradeFor thresholds", () => {
  assert.equal(gradeFor(0.005, 1), "clear");
  assert.equal(gradeFor(0.01, 1), "watch");
  assert.equal(gradeFor(0.049, 7), "watch");
  assert.equal(gradeFor(0.05, 0.5), "stuck");
  assert.equal(gradeFor(0.001, 8), "stuck");
  assert.throws(() => gradeFor(1.2, 1), RangeError);
  assert.throws(() => gradeFor(0.1, NaN), RangeError);
});

test("parseSpeed accepts only 5/10/25", () => {
  assert.equal(parseSpeed(null), 10); assert.equal(parseSpeed("25"), 25);
  assert.equal(parseSpeed("50"), null); assert.equal(parseSpeed("10;drop"), null);
});

test("quote path beats estimate and is labelled", () => {
  const r = evaluateHolding({ ...base, quoteOutRaw: "990000000" }, 10);
  assert.equal(r.costMethod, "quote"); assert.ok(Math.abs((r.cost ?? 0) - 0.01) < 1e-9);
  assert.equal(r.quoteUsd, 990); assert.equal(r.days, 0.01); assert.equal(r.grade, "watch");
});

test("estimate path when no quote, sentence says estimate", () => {
  const r = evaluateHolding(base, 10);
  assert.equal(r.costMethod, "estimate"); assert.match(r.sentence, /estimate/);
  assert.equal(r.grade, "clear"); // 1000/(1e6+1000) < 1%, 0.01 days
});

test("speed changes days and sellable", () => {
  const thin = { ...base, volume24hUsd: 1000 };
  assert.equal(evaluateHolding(thin, 5).days, 20);
  assert.equal(evaluateHolding(thin, 25).days, 4);
  assert.equal(evaluateHolding(thin, 25).sellableTodayUsd, 250);
  assert.equal(evaluateHolding({ ...thin, raw: "1000000000000000" }, 5).daysCapped, true);
});

test("no market: no price, zero volume or no pool", () => {
  assert.equal(evaluateHolding({ ...base, priceUsd: null }, 10).grade, "no-market");
  assert.equal(evaluateHolding({ ...base, volume24hUsd: 0 }, 10).grade, "no-market");
  assert.equal(evaluateHolding({ ...base, bestPoolReserveUsd: null }, 10).grade, "no-market");
  assert.equal(evaluateHolding({ ...base, priceUsd: Number.NaN }, 10).grade, "no-market");
});

test("stablecoins and SOL are Clear without a quote", () => {
  const usdc = evaluateHolding({ ...base, mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", quoteOutRaw: null }, 10);
  assert.equal(usdc.grade, "clear"); assert.equal(usdc.costMethod, "stable"); assert.equal(usdc.cost, 0);
  assert.equal(evaluateHolding({ ...base, mint: "SOL", decimals: 9, volume24hUsd: 1 }, 10).grade, "clear");
});

test("wallet summary sums priced holdings, collapses dust, counts no-market", () => {
  const w = evaluateWallet([
    { ...base, quoteOutRaw: "900000000" },                 // $1000, cost 10%
    { ...base, mint: "A", raw: "1000", priceUsd: 1 },       // $0.001 dust
    { ...base, mint: "B", priceUsd: null },                 // no market
  ], 10);
  assert.equal(w.summary.paperValueUsd, 1000.001);
  assert.ok(Math.abs(w.summary.realisticExitUsd - (900 + 0.001 * (1 - 0.001 / (1e6 + 0.001)))) < 1e-6);
  assert.equal(w.summary.dustCount, 1); assert.equal(w.summary.noMarketCount, 1);
  assert.equal(w.holdings.length, 2); assert.equal(w.holdings.at(-1)?.grade, "no-market");
  assert.ok(THRESHOLDS.dustUsd === 0.01);
});
