// PakWarera demo, recorded on the LIVE site. Only public market pages + the owner's own analytics are shown;
// /recon, /comms and /admin (other players' data) are never visited.
// Phase 1 (once): a visible, NON-recorded Chrome window where the owner logs in with Discord; the session is
// saved to a storageState file in the temp folder. Phase 2: the recording reuses that session.
// Usage: node scripts/video/pakwarera.mjs [login|probe|dry|record]
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { record } from "./recorder.mjs";

const BASE = "https://pakwarera.azurewebsites.net";
const dir = path.join(os.tmpdir(), "portfolio-video");
const STATE = path.join(dir, "pakwarera-state.json");
const mode = process.argv[2] ?? "record";
mkdirSync(dir, { recursive: true });

if (mode === "login" || !existsSync(STATE)) {
  const b = await chromium.launch({ channel: "chrome", headless: false });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/login");
  console.log("LOGIN_WINDOW_OPEN: log in with Discord in the Chrome window (waiting up to 10 minutes)...");
  await page.waitForURL((u) => u.origin === BASE && !/^\/(login|auth)/.test(u.pathname), { timeout: 600000 });
  await page.waitForTimeout(2500);
  await ctx.storageState({ path: STATE });
  console.log("LOGIN_SAVED", STATE);
  await b.close();
  if (mode === "login") process.exit(0);
}

const PAGES = { hub: "/", overview: "/trading/dashboard", depth: "/trading/market-depth", predictions: "/trading/predictions", analytics: "/trading/analytics" };

if (mode === "probe") {
  const b = await chromium.launch({ channel: "chrome" });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, storageState: STATE });
  const page = await ctx.newPage();
  for (const [name, route] of Object.entries(PAGES)) {
    await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(dir, `pw-probe-${name}.png`), fullPage: true });
    console.log("probe", name, page.url());
  }
  await b.close();
  process.exit(0);
}

// ---------------- recording ----------------
const dismiss = async (r) => {
  const later = r.page.getByRole("button", { name: /maybe later/i });
  if (await later.isVisible().catch(() => false)) { await r.click(later, { after: 600 }); }
};
const go = async (r, route) => { await r.goto(BASE + route); await r.wait(1500); await dismiss(r); };

await record({ slug: "pakwarera", storageState: STATE, dryRun: mode === "dry" }, async (r) => {
  const p = r.page;
  await go(r, "/");
  await r.title({ kicker: "Full-stack", title: "PakWarera", text: "Market forecasting and country intelligence for a live strategy game.", chips: ["Python 3.12", "Flask", "Prophet", "Turso", "Azure", "Discord OAuth2"] });

  await r.caption(1, "Discord login, role-based access", "Citizenship resolved from Discord server roles: guest, user, admin, president.");
  await r.move({ x: 960, y: 520 }, 900);
  await r.wait(2200);

  await go(r, "/trading/dashboard");
  await r.caption(2, "Live market overview", "An hourly Modal cron scrapes every item's price into Turso; the app reads it live.");
  await r.wait(1200);
  const card = (n) => p.locator(`[onclick="selectItem('${n}')"]`).first();
  for (const name of ["Ammo", "Bread", "Elite Case"]) await r.move(card(name), 600);
  await r.click(card("Elite Case"), { after: 1500 });
  await r.scroll(780, 1400);
  await r.caption(3, "Price history per item", "Pick an item and a range to see its full price curve.");
  const range = p.getByRole("button", { name: "7D", exact: true }).first();
  if (await range.isVisible().catch(() => false)) await r.click(range, { after: 1800 });
  await r.scroll(520, 1200);
  const gainers = p.getByRole("button", { name: "Gainers", exact: true }).first();
  if (await gainers.isVisible().catch(() => false)) { await r.caption(4, "Market rankings", "Top gainers and losers over 1 day, 7 days or 30 days."); await r.click(gainers, { after: 1800 }); }

  await go(r, "/trading/predictions");
  await r.caption(5, "Prophet forecasts for every item", "One model per item predicts 6h, 12h and 24h prices, scored on a 3-day holdout.");
  r.mark("loopStart");
  await r.wait(1500);
  await r.move(p.getByText(/94\.|Avg model accuracy/i).first(), 700);
  await r.wait(1200);
  await r.scroll(420, 1300);
  for (const name of ["Scraps", "Oil", "Pill"]) await r.move(p.getByText(name, { exact: true }).first(), 550);
  r.mark("poster");
  const bull = p.getByRole("button", { name: "Bullish", exact: true }).first();
  if (await bull.isVisible().catch(() => false)) await r.click(bull, { after: 1600 });
  r.mark("loopEnd");
  const all = p.getByRole("button", { name: "All", exact: true }).first();
  if (await all.isVisible().catch(() => false)) await r.click(all, { after: 900 });

  await go(r, "/trading/market-depth");
  await r.caption(6, "Order-book depth", "Live buy and sell walls, spreads and buy pressure for every item.");
  await r.wait(1500);
  await r.scroll(360, 1000);
  const row = p.getByText("Iron", { exact: true }).first();
  await r.click(row, { after: 1800 });
  await r.scroll(420, 1200);
  await r.wait(1200);

  await go(r, "/trading/analytics");
  await r.caption(7, "P&L analytics", "Realised profit and loss from completed trades, with best and worst performers.");
  await r.wait(1200);
  await r.move(p.getByText(/Cumulative Realized P&L/i).first(), 800);
  await r.wait(1800);
  await r.scroll(380, 1200);
  await r.wait(1500);

  await r.endCard({ title: "PakWarera", text: "Flask · Prophet · Turso · Azure · Discord OAuth2 · Web Push" });
});
