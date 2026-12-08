// Phone-first UI. Every value is rendered with textContent; no innerHTML anywhere.
import type { Report } from "../src/report.ts";
import type { HoldingResult } from "../src/risk/exit.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>("form");
const input = $<HTMLTextAreaElement>("address");
const status = $("status");
const result = $("result");
const sheet = $<HTMLDialogElement>("sheet");
const submit = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
let current: { kind: "live"; address: string } | { kind: "sample" } | null = null;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
const usd = (v: number) => v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M`
  : `$${v.toLocaleString("en-US", { maximumFractionDigits: v < 1 ? 4 : v < 100 ? 2 : 0 })}`;
const pct = (x: number | null) => (x === null ? "–" : x < 0.001 ? "<0.1%" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`);
const days = (h: HoldingResult) => h.days === null ? "–" : h.daysCapped ? ">365 d" : h.days < 1 ? "<1 d" : `${Math.round(h.days)} d`;
const GRADE: Record<HoldingResult["grade"], string> = { clear: "Clear", watch: "Watch", stuck: "Stuck", "no-market": "No market" };
const METHOD: Record<HoldingResult["costMethod"], string> = {
  quote: "Live Jupiter Metis quote to USDC", estimate: "Estimate (constant-product). Concentrated-liquidity pools are usually deeper near the price, so this can overstate cost.",
  stable: "Not quoted: stablecoin or SOL, graded Clear", none: "No market",
};
const signed = (v: number) => `${v < 0 ? "−" : "+"}${usd(Math.abs(v))}`;
const STATUS_WORD: Record<string, string> = {
  ok: "quoted", "no-route": "no route", "rate-limited": "rate limited", timeout: "timed out", unavailable: "unavailable",
};
/** One short line for the card: the quote next to the model, or an honest reason there is none. */
function jupLine(h: HoldingResult): string | null {
  const c = h.check;
  if (c.status === "ok" && c.quoteUsd !== null) {
    return c.modelExitUsd !== null && c.gapUsd !== null
      ? `Jupiter ${usd(c.quoteUsd)} · model ${usd(c.modelExitUsd)} · gap ${signed(c.gapUsd)}`
      : `Jupiter ${usd(c.quoteUsd)} · no model (no pool data)`;
  }
  if (c.status === "not-checked") return h.costMethod === "stable" || h.grade === "no-market" ? null : "Jupiter: not quoted";
  return `Jupiter: ${STATUS_WORD[c.status] ?? "not quoted"}, using our estimate`;
}
const speed = () => (form.querySelector<HTMLInputElement>("input[name=speed]:checked")?.value ?? "10");

function setStatus(text: string, err = false) { status.textContent = text; status.classList.toggle("err", err); }

async function run(scroll = true) {
  if (!current) return;
  submit.disabled = true;
  setStatus(current.kind === "sample" ? "Loading the recorded sample…" : "Reading the wallet from Solana and pricing it with CoinGecko…");
  const url = current.kind === "sample" ? `/api/sample?speed=${speed()}` : `/api/exit?address=${encodeURIComponent(current.address)}&speed=${speed()}`;
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    const body = await res.json() as Report & { error?: string };
    if (!res.ok || body.error) throw new Error(body.error || `Request failed (${res.status})`);
    render(body, scroll);
    setStatus("");
  } catch (e) {
    result.hidden = true;
    setStatus(`${e instanceof Error ? e.message : "Something went wrong."} You can also try the sample wallet.`, true);
  } finally { submit.disabled = false; }
}

function render(r: Report, scroll: boolean) {
  const s = r.summary;
  $("paper").textContent = usd(s.paperValueUsd);
  $("realistic").textContent = usd(s.realisticExitUsd);
  $("sellable").textContent = usd(s.sellableTodayUsd);
  const lost = s.paperValueUsd - s.realisticExitUsd;
  $("gap").textContent = s.paperValueUsd > 0 ? `${usd(lost)} (${pct(lost / s.paperValueUsd)}) lost to exit cost if you sold everything now` : "";
  const badge = $("badge");
  badge.hidden = false;
  badge.textContent = r.source === "sample" ? "Sample" : r.plan === "keyless" ? "Live" : `Live · ${r.plan}`;
  const age = new Date(r.asOf);
  const bits = [
    `Data as of ${age.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}${r.source === "sample" ? " (recorded)" : ""}; CoinGecko data is cached, not real time.`,
    `Sell speed ${r.speed}% of daily volume.`,
    `Jupiter quotes ${r.quotes.ok} of ${r.quotes.tried}.`,
  ];
  if (r.processedMints < r.totalMints) bits.push(`Showing the first ${r.processedMints} of ${r.totalMints} tokens.`);
  if (s.noMarketCount) bits.push(`${s.noMarketCount} token${s.noMarketCount === 1 ? " has" : "s have"} no market we can see; not counted.`);
  if (s.dustCount) bits.push(`${s.dustCount} dust holdings under $0.01 (${usd(s.dustValueUsd)} total) collapsed.`);
  $("meta").textContent = bits.join(" ");
  renderJupiter(r);

  const list = $("list");
  list.replaceChildren(...r.holdings.map((h) => {
    const li = el("li");
    const b = el("button", "card");
    b.type = "button";
    b.append(el("span", "sym", h.symbol), el("span", "val", h.grade === "no-market" ? "–" : usd(h.valueUsd)));
    const chip = el("span", `chip g-${h.grade}`, GRADE[h.grade]);
    const nums = el("span", "nums");
    if (h.grade !== "no-market") nums.append(el("span", undefined, `cost ${pct(h.cost)}${h.costMethod === "estimate" ? " est." : ""}`), el("span", undefined, `exit ${days(h)}`));
    nums.prepend(chip);
    b.append(nums);
    const jl = jupLine(h);
    if (jl) b.append(el("span", `jline${h.check.status === "ok" ? "" : " off"}`, jl));
    b.append(el("span", "line", h.sentence));
    b.addEventListener("click", () => openSheet(h, r));
    li.append(b);
    return li;
  }));
  renderHow(r);
  result.hidden = false;
  if (scroll) result.scrollIntoView({ block: "start" });
}

function renderJupiter(r: Report) {
  const box = $("jup");
  const j = r.summary.jupiter;
  const q = r.quotes;
  const rows = $("jup-rows");
  const bad = (["no-route", "rate-limited", "timeout", "unavailable"] as const).filter((k) => q.byStatus[k] > 0).map((k) => `${q.byStatus[k]} ${STATUS_WORD[k]}`);
  if (q.tried === 0 && q.ok === 0) { box.hidden = true; return; }
  box.hidden = false;
  const note = [`Quoted ${q.ok} of ${q.tried} holdings with ${q.source}${bad.length ? `; ${bad.join(", ")}` : ""}.`,
    q.tried >= q.max ? `Only the ${q.max} largest holdings by value are quoted, to respect Jupiter's free limit.` : ""].filter(Boolean).join(" ");
  $("jup-note").textContent = j.quoted > 0
    ? `${note} Totals cover the ${j.quoted} quoted holding${j.quoted === 1 ? "" : "s"}, worth ${usd(j.paperUsd)} on paper. Gap = Jupiter − model; the % is of that paper value.`
    : note;
  if (j.quoted === 0) { rows.replaceChildren(el("p", "jup-none", "No Jupiter quote came back, so every exit cost below is our estimate and says so.")); return; }
  const mk = (k: string, v: string, cls = "") => { const d = el("div", cls); d.append(el("dt", undefined, k), el("dd", undefined, v)); return d; };
  rows.replaceChildren(
    mk("Our model says", usd(j.modelExitUsd)),
    mk("Jupiter pays", usd(j.quotedExitUsd)),
    mk("Gap", `${signed(j.gapUsd)}${j.paperUsd > 0 ? ` (${pct(Math.abs(j.gapUsd) / j.paperUsd)})` : ""}`, "gapcell"),
  );
}

function openSheet(h: HoldingResult, r: Report) {
  $("sheet-h").textContent = `${h.symbol} · ${GRADE[h.grade]}`;
  const facts: [string, string][] = [
    ["Token", `${h.name} (${h.mint})`],
    ["Value", h.priceUsd ? `${usd(h.valueUsd)} = ${h.amount.toLocaleString("en-US", { maximumFractionDigits: 6 })} × ${usd(h.priceUsd)} (CoinGecko price)` : "No CoinGecko price"],
    ["Exit cost", `${pct(h.cost)} · ${METHOD[h.costMethod]}`],
  ];
  if (h.quoteUsd !== null) facts.push(["Quote vs CoinGecko", `Selling all returns ${usd(h.quoteUsd)} USDC vs ${usd(h.valueUsd)} at CoinGecko's price`]);
  const c = h.check;
  facts.push(["Jupiter check", c.status === "ok" ? "Quoted" : c.note]);
  if (c.status === "ok" && c.quoteUsd !== null) {
    facts.push(["Jupiter would pay", `${usd(c.quoteUsd)} USDC for the whole balance`]);
    facts.push(["Jupiter price impact", c.priceImpact === null ? "not reported" : pct(c.priceImpact)]);
    if (c.venues.length) facts.push(["Route", c.venues.join(", ")]);
  }
  if (c.modelExitUsd !== null && c.modelHaircut !== null) facts.push(["Our model", `haircut ${pct(c.modelHaircut)} → exit ${usd(c.modelExitUsd)} (constant-product estimate)`]);
  if (c.gapUsd !== null && c.gapShare !== null) {
    facts.push(["Gap (Jupiter − model)", `${signed(c.gapUsd)} (${c.gapShare < 0 ? "−" : "+"}${pct(Math.abs(c.gapShare))} of value). ${c.gapUsd >= 0 ? "Jupiter pays more than our model." : "Jupiter pays less than our model."}`]);
  }
  facts.push(
    ["Days to exit", `${days(h)} at ${r.speed}% of 24h volume`],
    ["24h volume (all pools)", h.volume24hUsd === null ? "–" : usd(h.volume24hUsd)],
    ["Total liquidity", h.totalReserveUsd === null ? "–" : usd(h.totalReserveUsd)],
    ["Position vs deepest pool", h.positionShareOfLiquidity === null ? "–" : `${pct(h.positionShareOfLiquidity)} of ${usd(h.bestPoolReserveUsd ?? 0)}`],
  );
  for (const p of h.topPools) facts.push([`Pool ${p.name}`, `liquidity ${usd(p.reserveUsd)} · 24h volume ${usd(p.volume24hUsd)}`]);
  $("sheet-body").replaceChildren(...facts.flatMap(([k, v]) => [el("dt", undefined, k), el("dd", undefined, v)]));
  sheet.showModal();
}

function renderHow(r: Report) {
  const t = r.thresholds;
  const items: [string, string][] = [
    ["Value", "balance × CoinGecko price_usd"],
    ["Days to exit", `value ÷ (sell speed × 24h volume). Shown as >${t.daysDisplayCap} days beyond a year.`],
    ["Exit cost (preferred)", "1 − USDC from a live Jupiter Metis quote for the full balance ÷ value"],
    ["Exit cost (fallback)", "value ÷ (deepest pool liquidity ÷ 2 + value). Labelled as an estimate."],
    ["Clear", `cost < ${t.clear.maxCost * 100}% and ≤ ${t.clear.maxDays} day`],
    ["Watch", `not Clear, cost < ${t.watch.maxCost * 100}% and ≤ ${t.watch.maxDays} days`],
    ["Stuck", `cost ≥ ${t.watch.maxCost * 100}% or more than ${t.watch.maxDays} days`],
    ["No market", "no CoinGecko price, no pool, or zero 24h volume. Not counted in totals."],
    ["Jupiter check", `the ${r.quotes.max} largest holdings are quoted for a full sale into USDC. Shown next to our model: gap = Jupiter's USDC − value × (1 − model haircut)`],
    ["If Jupiter cannot quote", "no route, rate limited, timed out or unavailable are each labelled, and that holding falls back to the estimate"],
    ["Realistic exit", "sum of value × (1 − cost) over priced holdings"],
    ["Sellable today", "sum of min(value, sell speed × 24h volume)"],
  ];
  const ul = el("ul");
  ul.append(...items.map(([k, v]) => { const li = el("li"); li.append(el("strong", undefined, `${k}: `), el("code", undefined, v)); return li; }));
  const note = el("p", undefined, "USDC, USDT, PYUSD and SOL are graded Clear without a quote. Reported volume can be thin or wash-traded, so days to exit is only as good as that volume.");
  $("how").replaceChildren(ul, note);
}

input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); form.requestSubmit(); }
});
input.addEventListener("input", () => {
  const cleaned = input.value.replace(/\s+/g, "");
  if (cleaned !== input.value) input.value = cleaned;
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const a = input.value.trim();
  if (!B58.test(a)) { setStatus("That is not a Solana wallet address. It should be 32 to 44 letters and numbers.", true); input.focus(); return; }
  current = { kind: "live", address: a };
  void run();
});
$("sample").addEventListener("click", () => { current = { kind: "sample" }; input.value = ""; void run(); });
form.querySelectorAll("input[name=speed]").forEach((r) => r.addEventListener("change", () => { if (current) void run(); }));
$("close").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
if (new URLSearchParams(location.search).has("sample")) { current = { kind: "sample" }; void run(false); }
