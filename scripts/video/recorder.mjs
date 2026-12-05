// Shared demo recorder. Records a Playwright-driven Chrome tab at 1920x1080 via the CDP screencast
// (sharp JPEG frames with real timestamps), with an injected cursor / caption / title-card overlay,
// then encodes demo.mp4 + loop.mp4 + poster.jpg into public/media/<slug>/.
//
// Usage from a storyboard:
//   import { record } from "./recorder.mjs";
//   await record({ slug: "draftgenius" }, async (r) => {
//     await r.goto("http://localhost:5173");
//     await r.title({ kicker: "AI / ML", title: "DraftGenius", text: "…", chips: ["Python", "Flask"] });
//     await r.caption(1, "Pick two franchises", "…");
//     await r.click(r.page.getByText("Karachi Kings"));
//     r.mark("loopStart"); … r.mark("loopEnd");
//   });
import { chromium } from "playwright";
import { closeSync, mkdirSync, openSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { encode } from "./encode.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// One capture at a time across processes: parallel screen captures drop frames and the machine is RAM-tight.
const LOCK = path.join(os.tmpdir(), "portfolio-video", ".record.lock");
async function acquireLock(slug) {
  mkdirSync(path.dirname(LOCK), { recursive: true });
  for (;;) {
    try { closeSync(openSync(LOCK, "wx")); writeFileSync(LOCK, `${slug} ${process.pid} ${new Date().toISOString()}`); return; } catch {}
    try { if (Date.now() - statSync(LOCK).mtimeMs > 30 * 60 * 1000) unlinkSync(LOCK); } catch {} // stale (>30 min)
    await new Promise((r) => setTimeout(r, 3000));
  }
}
const releaseLock = () => { try { unlinkSync(LOCK); } catch {} };

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export async function record(opts, script) {
  const {
    slug,
    out = path.resolve(here, "../../public/media", slug),
    width = 1920,
    height = 1080,
    storageState,
    colorScheme = "light",
    blur = [],
    loopSpeed = 1,
    headless = true,
    dryRun = false, // run the storyboard without encoding (for probing)
  } = opts;
  const work = path.join(os.tmpdir(), "portfolio-video", slug);
  const frameDir = path.join(work, "frames");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(frameDir, { recursive: true });
  mkdirSync(out, { recursive: true });

  await acquireLock(slug);
  let browser;
  try {
  browser = await chromium.launch({ channel: "chrome", headless, args: ["--hide-scrollbars"] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme, ...(storageState ? { storageState } : {}) });
  await ctx.addInitScript({ path: path.join(here, "overlay.js") });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);

  // ---- capture ----
  const frames = [];
  let writing = Promise.resolve();
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const f = path.join(frameDir, String(frames.length).padStart(6, "0") + ".jpg");
    frames.push({ f, t: metadata.timestamp });
    writing = writing.then(() => writeFileSync(f, Buffer.from(data, "base64")));
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const marks = {};
  const splices = [];

  // ---- overlay state (re-applied after every navigation) ----
  const state = { caption: null, card: null, cursor: { x: width / 2, y: height / 2 } };
  const apply = async () => {
    await page.evaluate(({ caption, card, cursor }) => {
      const r = window.__rec;
      if (!r) return;
      r.setCursor(cursor.x, cursor.y);
      if (card) r.card(card, true); else r.hideCard();
      if (caption) r.caption(caption); else r.hideCaption();
    }, state).catch(() => {});
  };
  page.on("load", apply);

  const wait = (ms) => page.waitForTimeout(ms);
  const point = async (target) => {
    if (typeof target?.x === "number") return target;
    await target.scrollIntoViewIfNeeded().catch(() => {});
    const b = await target.boundingBox();
    if (!b) throw new Error("target not visible: " + target);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  const r = {
    page,
    wait,
    mark(name) { marks[name] = Date.now() / 1000; },
    splice(s) { splices.push(s); },
    async goto(url, o = {}) { await page.goto(url, { waitUntil: "networkidle", timeout: 90000, ...o }).catch(() => {}); await apply(); },
    async title(card, ms = 3200) {
      state.card = card; await apply(); await wait(ms);
      state.card = null; await page.evaluate(() => window.__rec?.hideCard()).catch(() => {}); await wait(700);
    },
    async endCard(card, ms = 2600) { state.caption = null; await apply(); state.card = card; await page.evaluate((c) => window.__rec?.card(c), card); await wait(ms); },
    async caption(n, title, text) { state.caption = { n, title, text }; await page.evaluate((c) => window.__rec?.caption(c), state.caption).catch(() => {}); await wait(450); },
    async clear() { state.caption = null; await page.evaluate(() => window.__rec?.hideCaption()).catch(() => {}); await wait(300); },
    /** Eased cursor glide to a locator centre or {x, y}. */
    async move(target, ms = 650) {
      const to = await point(target);
      const from = { ...state.cursor };
      const steps = Math.max(8, Math.round(ms / 16));
      const start = Date.now();
      for (let i = 1; i <= steps; i++) {
        const k = ease(i / steps);
        await page.mouse.move(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k);
        const lag = start + (ms * i) / steps - Date.now();
        if (lag > 0) await wait(lag);
      }
      state.cursor = to;
      return to;
    },
    async click(target, { ms = 650, after = 450 } = {}) {
      await r.move(target, ms);
      await page.mouse.down(); await wait(90); await page.mouse.up();
      await wait(after);
    },
    async type(target, text, { delay = 75, clear = false } = {}) {
      await r.click(target);
      if (clear) { await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace"); }
      await page.keyboard.type(text, { delay });
    },
    async press(key, after = 400) { await page.keyboard.press(key); await wait(after); },
    /** Smooth wheel scroll at the current cursor position. */
    async scroll(dy, ms = 1200) {
      const steps = Math.max(10, Math.round(ms / 16));
      for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await wait(ms / steps); }
      await wait(250);
    },
  };

  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
  let tEnd;
  try {
    await script(r);
  } finally {
    tEnd = Date.now() / 1000;
    await cdp.send("Page.stopScreencast").catch(() => {});
    await writing;
    await ctx.close();
    await browser.close();
  }
  writeFileSync(path.join(work, "marks.json"), JSON.stringify({ marks, tEnd, frames: frames.length }, null, 1));
  if (dryRun) return { frames: frames.length, work };
  const res = encode({ frames, tEnd, marks, out, work, blur, splices, loopSpeed });
  console.log(slug, JSON.stringify(res));
  return res;
  } finally {
    await browser?.close().catch(() => {});
    releaseLock();
  }
}
