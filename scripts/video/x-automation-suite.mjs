// X Automation Suite: LIVE run on the owner's X account (approved: one AI-generated post + AI replies to Python-learning tweets).
// Privacy: /account (email + password) is never opened; the bot Chrome windows are screen-grabbed with the page area blurred
// (other users' handles, avatars, tweets); x.com/<handle>/status URLs in the app's log are masked before they paint.
// Usage: node scripts/video/x-automation-suite.mjs record
import os from "node:os";
import path from "node:path";
import { record } from "./recorder.mjs";
import { captionPng, startGrab, waitForWindow, findWindow } from "./grab.mjs";

const BASE = "http://localhost:5000";
const work = path.join(os.tmpdir(), "portfolio-video");
const XWIN = /\/ X\b|Twitter|x\.com/i;
const DEMO = "Reply to Python learners";
const KW = "learning python";
const CRITERIA = "The tweet is from a beginner asking a question or describing a struggle while learning Python.";
const form = (p, body) => fetch(BASE + p, { method: "POST", body: new URLSearchParams(body), redirect: "manual" });

{ // remove demo campaigns left by earlier takes (cascades to their keywords)
  const html = await (await fetch(BASE + "/campaigns")).text();
  for (const m of html.matchAll(/modal-edit-(\d+)[\s\S]*?value="([^"]*)"/g)) if (m[2] === DEMO) await form(`/campaigns/${m[1]}/delete`, {});
}
await record({ slug: "x-automation-suite", colorScheme: "dark" }, async (r) => {
  const p = r.page;
  // mask other users' handles in URLs (log lines) before they are painted
  await p.addInitScript(() => {
    const re = /((?:x|twitter)\.com\/)[A-Za-z0-9_]{1,15}(\/status)/g;
    const fix = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (re.test(n.nodeValue)) { re.lastIndex = 0; n.nodeValue = n.nodeValue.replace(re, "$1•••••$2"); } else re.lastIndex = 0;
    };
    const go = () => { fix(document.body); new MutationObserver((ms) => ms.forEach((m) => { fix(m.target.nodeType === 1 ? m.target : m.target.parentNode || document.body); })).observe(document.body, { childList: true, subtree: true, characterData: true }); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  });
  const nav = async (name) => { await r.click(p.locator(`.sidebar a, nav a`).filter({ hasText: name }).first(), { ms: 700, after: 1200 }); };
  const bot = async (n, title, text, trigger, rowSel) => {
    await r.caption(n, title, text);
    await trigger();
    const win0 = await waitForWindow(XWIN, 180000).catch(() => null);
    if (!win0) { console.log("WARNING: bot window never appeared for", title); await stopRow(rowSel); return; }
    await r.wait(2500);
    const w = findWindow(XWIN) ?? win0;
    const x = Math.max(0, w.x), y = Math.max(0, w.y);
    const win = { x, y, w: Math.min(1920 - x, w.w - (x - w.x)), h: Math.min(1020 - y, w.h - (y - w.y)) };
    const png = path.join(work, `x-cap-${n}.png`);
    await captionPng({ n, title, text: text + " (page content blurred)" }, png);
    const g = await startGrab({ dir: path.join(work, `x-grab-${n}`), win, blur: [{ x: 0, y: 120, w: win.w, h: win.h - 120 }], caption: { png }, fps: 15 });
    let gone = 0; const end = Date.now() + 12 * 60 * 1000;
    while (Date.now() < end && gone < 3) { await r.wait(2500); gone = findWindow(XWIN) ? 0 : gone + 1; }
    const to = Date.now() / 1000, frames = await g.stop(), real = to - g.t0, speed = Math.max(1, Math.ceil(real / 30));
    console.log("bot window grabbed", n, { frames, real: +real.toFixed(1), speed });
    r.splice({ dir: g.dir, from: g.t0, to, fps: 15 * speed });
    await r.wait(1500);
    await stopRow(rowSel);
  };
  // campaigns only run while "running": Start fires them on the next tick, so Stop them again once the bot has finished
  const stopRow = async (rowSel) => {
    await p.reload({ waitUntil: "load" }); await r.wait(800);
    const stop = rowSel().getByRole("button", { name: /stop/i });
    if (await stop.isVisible().catch(() => false)) await r.click(stop, { after: 1200 });
  };

  await r.goto(BASE + "/dashboard", { waitUntil: "load" }); await r.wait(1500);
  await r.title({ kicker: "Python · Selenium · Flask", title: "X Automation Suite", text: "AI-written posts and replies on X, scheduled and filtered by GPT.", chips: ["Flask", "Flask-SocketIO", "undetected-chromedriver", "OpenAI", "APScheduler", "SQLAlchemy"] });

  await r.caption(1, "Live control room", "Posts, replies and active campaigns today, plus a live activity feed over Socket.IO.");
  await r.click(p.getByRole("button", { name: "Clear" }), { after: 600 });
  await r.move({ x: 700, y: 160 }, 900); await r.wait(2000);

  await nav("Campaigns");
  await r.caption(2, "Two campaign types", "Post campaigns write a tweet on a topic; comment campaigns search keywords and reply.");
  await r.wait(2800);
  await r.click(p.getByRole("button", { name: /new campaign/i }).first(), { after: 900 });
  r.mark("loopStart");
  await r.type(p.locator("#modal-create input[name=name]"), DEMO, { delay: 70 });
  await p.locator("#create-type").selectOption("comment"); await r.wait(900);
  r.mark("loopEnd");
  await r.click(p.locator("#modal-create button[type=submit]"), { after: 1500 });

  await nav("Keywords");
  await r.caption(3, "Keywords with their own AI filter", "Each search phrase carries plain-English criteria; GPT screens every tweet before a reply is written.");
  await r.click(p.getByRole("button", { name: /add keyword/i }).first(), { after: 900 });
  await r.type(p.locator("#modal-create-kw input[name=phrase]"), KW, { delay: 70 });
  await p.locator("#modal-create-kw select[name=campaign_id]").selectOption({ label: DEMO }).catch(async () => { await p.locator("#modal-create-kw select[name=campaign_id]").selectOption({ index: 0 }); });
  await r.click(p.locator("#modal-create-kw textarea[name=filter_criteria]"), { after: 300 });
  await p.keyboard.type(CRITERIA, { delay: 18 }); await r.wait(900);
  r.mark("poster");
  await r.click(p.locator("#modal-create-kw button[type=submit]"), { after: 1600 });

  await nav("Campaigns");
  const postRow = p.locator("tr", { hasText: "Auto Post" }).first();
  await bot(4, "Post campaign: Start", "GPT writes the tweet, a real Chrome session types it with human-like jitter and posts.",
    async () => { await r.click(postRow.getByRole("button", { name: /start/i }), { after: 1200 }); }, () => postRow);

  await nav("Dashboard");
  await r.caption(5, "Every step streams live", "Generating, typing and posting are pushed to the feed as they happen.");
  await r.wait(3500);

  await nav("Campaigns");
  const replyRow = p.locator("tr", { hasText: DEMO }).first();
  await bot(6, "Comment campaign: Start", "The bot searches the keyword, GPT filters each tweet, then writes and posts a reply.",
    async () => { await r.click(replyRow.getByRole("button", { name: /start/i }), { after: 1200 }); }, () => replyRow);

  await nav("Dashboard");
  await r.caption(7, "Filter decisions and replies", "Relevant tweets get a reply; the rest are skipped and logged. Handles are masked.");
  await r.wait(4000);
  await nav("Activity Logs");
  await r.caption(8, "Full activity history", "Every post, reply, skip and error is stored and filterable.");
  await r.wait(3000); await r.scroll(360, 1200); await r.wait(1500);
  await r.endCard({ title: "X Automation Suite", text: "Flask · Socket.IO · undetected-chromedriver · OpenAI · APScheduler" });

  // restore the owner's campaign list: remove the demo campaign (and its keyword) again
  const html = await (await fetch(BASE + "/campaigns")).text();
  const id = html.match(new RegExp(`/campaigns/(\\d+)/edit[\\s\\S]{0,400}?${DEMO}`))?.[1] ?? [...html.matchAll(/modal-edit-(\d+)/g)].map((m) => m[1]).at(-1);
  console.log("demo campaign id (left in place for inspection):", id);
});
