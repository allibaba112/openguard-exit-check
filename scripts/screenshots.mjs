// Phone-width screenshots of the real app (needs `npm run dev` running and Chrome).
// Usage: BASE_URL=http://localhost:8787 OUT=docs/screens node scripts/screenshots.mjs
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
const base = process.env.BASE_URL || "http://localhost:8787";
const out = process.env.OUT || "docs/screens";
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: true });
const page = await browser.newPage();
for (const w of [360, 390]) {
  await page.setViewport({ width: w, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(base + "/", { waitUntil: "networkidle0" });
  await page.screenshot({ path: `${out}/${w}-1-home.png` });
  await page.goto(base + "/?sample=1", { waitUntil: "networkidle0" });
  await page.waitForSelector("#result:not([hidden])");
  await page.evaluate(() => document.getElementById("result")?.scrollIntoView());
  await page.screenshot({ path: `${out}/${w}-2-result.png` });
  await page.evaluate(() => document.querySelector(".list")?.scrollIntoView());
  await page.screenshot({ path: `${out}/${w}-3-holdings.png` });
  await page.click(".list li:nth-child(2) .card");
  await page.waitForSelector("dialog[open]");
  await page.screenshot({ path: `${out}/${w}-4-detail.png` });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log(`${w}px: scrollWidth ${sw}`);
}
await browser.close();
