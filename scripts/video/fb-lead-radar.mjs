// FB Lead Radar: LIVE run on the owner's Facebook account (approved). The local app runs on :8081 (8080 is taken on this PC).
// Privacy: the Account page (real email) is never opened; the bot Chrome window is screen-grabbed with its whole page
// area blurred (other people's names/photos/posts); lead post text is blurred in the Leads feed.
// Usage: node scripts/video/fb-lead-radar.mjs [dry|record]
import os from "node:os";
import path from "node:path";
import { record } from "./recorder.mjs";
import { captionPng, startGrab, waitForWindow, findWindow } from "./grab.mjs";

const BASE = "http://localhost:8081";
const mode = process.argv[2] ?? "record";
const work = path.join(os.tmpdir(), "portfolio-video");
const api = async (p, init) => (await fetch(BASE + "/api" + p, { headers: { "Content-Type": "application/json" }, ...init })).json();

const NAME = "Python help requests";
const CRITERIA = "The post is from a person asking for help, feedback or advice about Python or machine-learning code, or looking for a tutor, mentor or developer to work with.";

for (const c of (await api("/campaigns")).filter((c) => c.name === NAME)) await api(`/campaigns/${c.id}`, { method: "DELETE" }); // idempotent reruns
if (mode === "dry") { console.log("dry mode would run a LIVE scan; refusing. Use: record"); process.exit(0); }

await record({ slug: "fb-lead-radar", dryRun: mode === "dry" }, async (r) => {
  const p = r.page;
  const nav = async (id) => { await r.click(p.locator(`[data-page="${id}"]`), { ms: 700, after: 1200 }); };
  await r.goto(BASE + "/");
  await r.title({ kicker: "Python · Selenium · FastAPI", title: "FB Lead Radar", text: "Watches Facebook groups, asks GPT-4o which posts are real leads, and alerts you.", chips: ["FastAPI", "undetected-chromedriver", "OpenAI GPT-4o", "APScheduler", "SQLite"] });

  await r.caption(1, "One dashboard for every campaign", "Totals for leads, liked posts, active campaigns and unread alerts.");
  await r.move({ x: 700, y: 210 }, 900); await r.wait(2200);

  await nav("groups");
  await r.caption(2, "Groups to watch", "Public and joined groups, organised into folders and reused across campaigns.");
  await r.wait(2600);

  await nav("campaigns");
  await r.caption(3, "Create a campaign", "Pick groups, describe a good lead in plain English, set scan interval and scroll depth.");
  await r.click(p.getByRole("button", { name: /new campaign/i }), { after: 1000 });
  r.mark("loopStart");
  await r.type(p.locator("#campaign-name"), NAME, { delay: 70 });
  await r.click(p.locator("#campaign-criteria"), { after: 300 });
  await p.locator("#campaign-criteria").fill(""); await p.keyboard.type(CRITERIA, { delay: 18 });
  await r.wait(600);
  for (const cb of await p.locator(".campaign-group-cb").all()) await r.click(cb, { ms: 500, after: 250 });
  await r.wait(700);
  await r.click(p.locator("#campaign-modal-save-btn"), { after: 1600 });
  r.mark("loopEnd");

  // keep the live scan small: 4 posts per group (hidden tweak through the app's own API)
  const created = (await api("/campaigns")).find((c) => c.name === NAME);
  await api(`/campaigns/${created.id}`, { method: "PUT", body: JSON.stringify({ max_scrolls: 2, posts_per_source: 4, scan_interval_minutes: 30 }) });
  await nav("campaigns");
  const card = p.locator(".campaign-card", { hasText: NAME });
  await r.move(card, 700); await r.wait(900);

  await r.caption(4, "Run it now", "The scheduler opens Chrome with saved cookies, scrolls each group and collects posts.");
  await r.click(card.getByRole("button", { name: /run now/i }), { after: 1500 });
  await r.click(card.locator("button").first(), { ms: 600, after: 600 }); // open the log drawer (>_)
  await r.wait(2500);

  // ---- bot window: screen-grab it, page area blurred ----
  await r.caption(5, "Live: the bot browses the group", "People's names, photos and posts are blurred in this recording.");
  const win0 = await waitForWindow(/facebook/i, 150000).catch(() => null);
  if (win0) {
    await r.wait(2500);
    const w = findWindow(/facebook/i) ?? win0;
    const x = Math.max(0, w.x), y = Math.max(0, w.y);
    const win = { x, y, w: Math.min(1920 - x, w.w - (x - w.x)), h: Math.min(1020 - y, w.h - (y - w.y)) };
    const png = path.join(work, "fb-cap.png");
    await captionPng({ n: 5, title: "Live: the bot browses the group", text: "People's names, photos and posts are blurred in this recording." }, png);
    const g = await startGrab({ dir: path.join(work, "fb-grab"), win, blur: [{ x: 0, y: 120, w: win.w, h: win.h - 120 }], caption: { png }, fps: 15 });
    let gone = 0;
    const end = Date.now() + 14 * 60 * 1000;
    while (Date.now() < end && gone < 3) {
      await r.wait(2500);
      gone = findWindow(/facebook/i) ? 0 : gone + 1;
    }
    const to = Date.now() / 1000;
    const frames = await g.stop();
    const real = to - g.t0, speed = Math.max(1, Math.ceil(real / 38));
    console.log("bot window grabbed", { frames, real: +real.toFixed(1), speed });
    r.splice({ dir: g.dir, from: g.t0, to, fps: 15 * speed });
  } else console.log("WARNING: bot window never appeared");

  await r.wait(2500);
  await r.caption(6, "Scan log", "Each post is screened by GPT-4o against your criteria; matches are liked and saved as leads.");
  await r.wait(3500);

  await nav("leads");
  // blur other people's post text (lead.post_text); the AI's verdict and reason stay readable
  await p.addStyleTag({ content: ".lead-text{filter:blur(9px);user-select:none}" });
  await r.caption(7, "Qualified leads, with the AI's reason", "Post text is blurred here; the GPT-4o verdict and reason are what the owner reads.");
  await r.wait(2500);
  await r.scroll(420, 1400); await r.wait(2200);
  await r.scroll(-420, 900);

  await p.locator("#notif-btn").click().catch(() => {});
  await r.caption(8, "Bell alerts", "Every lead raises an in-app notification (email alerts are optional).");
  await r.wait(2600);
  await r.endCard({ title: "FB Lead Radar", text: "FastAPI · undetected-chromedriver · GPT-4o · APScheduler · SQLite" });
});
