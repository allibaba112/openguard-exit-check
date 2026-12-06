// Records a real snapshot of one PUBLIC wallet into src/samples/sample.json.
// Runs keyless by default. Never writes headers or keys: only the parsed snapshot.
// Usage: node scripts/record-sample.ts <wallet>
import { writeFileSync } from "node:fs";
import { buildSnapshot } from "../src/report.ts";
import { isSolanaAddress } from "../src/lib/base58.ts";

const owner = process.argv[2] ?? "";
if (!isSolanaAddress(owner)) { console.error("usage: node scripts/record-sample.ts <solana wallet>"); process.exit(1); }
const snap = await buildSnapshot(owner, { CG_API_KEY: process.env.CG_API_KEY, CG_API_PLAN: process.env.CG_API_PLAN });
writeFileSync("src/samples/sample.json", JSON.stringify({ ...snap, wallet: owner }, null, 1) + "\n");
console.log(`recorded ${snap.holdings.length} holdings (${snap.totalMints} mints, plan ${snap.plan}, quotes ${snap.quotesOk}/${snap.quotesTried})`);
