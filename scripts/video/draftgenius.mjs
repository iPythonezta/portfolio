// DraftGenius demo. Needs the app running: Flask :5000 + Vite :5173 (python run.py --with-frontend).
// Prereq: curl the players endpoint once to %TEMP%/dg-cache/players.json (real server output).
// Usage: node scripts/video/draftgenius.mjs [dry]   (PROBE=1 saves screenshots to %TEMP%/dg-probe)
import os from "node:os";
import path from "node:path";
import { mkdirSync, readFileSync } from "node:fs";
import { record } from "file:///D:/Projects/portfolio/scripts/video/recorder.mjs";

const BASE = "http://localhost:5173";
const dryRun = process.argv[2] === "dry";
const probeDir = path.join(os.tmpdir(), "dg-probe");
if (process.env.PROBE) mkdirSync(probeDir, { recursive: true });

// /api/players refits per-player models on every call (30-90 s), which would leave a long skeleton screen
// in the video. The real server response is fetched once beforehand (see header) and replayed instantly.
const playersJson = readFileSync(path.join(os.tmpdir(), "dg-cache", "players.json"), "utf8");

await record({ slug: "draftgenius", dryRun, colorScheme: "dark", loopSpeed: 1 }, async (r) => {
  const { page } = r;
  await page.route("**/api/players**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: playersJson })
  );
  const shot = async (name) => { if (process.env.PROBE) await page.screenshot({ path: path.join(probeDir, name + ".png") }); };

  // Warm-up (not shown): the first request fits per-player models and can take a while.
  await r.title(
    {
      kicker: "AI / ML",
      title: "DraftGenius",
      text: "AI fantasy-cricket team optimiser for the PSL.",
      chips: ["Python", "Flask", "hmmlearn", "React", "TypeScript"],
    },
    3600
  );

  // 1. Home: pick two franchises
  await r.goto(BASE);
  // The app's chart wrappers resolve to 0px height (ResponsiveContainer height=100% in an auto-height flex child);
  // give them a height so the fitness curves are visible.
  await page.addStyleTag({ content: ".recharts-responsive-container { height: 160px !important; }" });
  await page.waitForTimeout(1200);
  await r.caption(1, "Pick two franchises", "Choose Team A and Team B from the PSL franchises.");
  await shot("01-home");
  await r.click(page.getByRole("button", { name: /Select Team A/ }), { after: 700 });
  await shot("02-dropdown");
  await r.click(page.getByText("Karachi Kings", { exact: true }).first(), { after: 600 });
  await r.click(page.getByRole("button", { name: /Select Team B/ }), { after: 700 });
  await r.click(page.getByText("Lahore Qalandars", { exact: true }).first(), { after: 1100 });
  await shot("03-picked");
  await r.click(page.getByRole("button", { name: /Player Pool/ }), { after: 600 });

  // 2. Player pool
  await page.waitForFunction(() => /Showing [1-9]\d* players/.test(document.body.innerText), null, { timeout: 120000 });
  await page.waitForTimeout(1200);
  await r.caption(2, "Player pool with credits", "Each card shows expected points, credits, a form badge and an Elo bar.");
  await r.move({ x: 700, y: 400 }, 800);
  await shot("04-pool");
  await r.wait(2200);
  await r.scroll(420, 1500);
  await r.wait(1500);
  await shot("05-pool-scrolled");
  await r.scroll(-1200, 900);

  // 3. Role filters
  await r.caption(3, "Filter by role", "Role tabs narrow the pool to wicket-keepers, batters, all-rounders or bowlers.");
  const tab = (n) => page.getByRole("button", { name: n, exact: true });
  await r.click(tab("BAT"), { after: 1300 });
  await shot("06-bat");
  await r.click(tab("BWL"), { after: 1300 });
  await r.click(tab("ALL"), { after: 700 });

  // 4. Sort by form (HMM) and Elo-based score
  await r.caption(4, "Sort by HMM form", "A Hidden Markov Model labels each player hot, average or cold.");
  await r.click(tab("Form"), { after: 2000 });
  await shot("07-form");
  await r.caption(5, "Cross-league Elo multiplier", "Elo from eight T20 leagues becomes a bounded score multiplier on each card.");
  await r.move({ x: 700, y: 420 }, 700);
  await r.wait(2600);
  await r.click(tab("Credits"), { after: 600 });

  // 5. Search
  await r.caption(6, "Search any player", "Type a name to find a player across both squads.");
  await r.type(page.getByPlaceholder(/Search player/), "Fakhar", { delay: 160 });
  await r.wait(1600);
  await shot("08-search");
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await r.wait(700);

  // 6. Generate -> constraints
  await r.caption(7, "Set budget and role limits", "Budget, per-role and per-team limits define the optimisation problem.");
  await r.click(page.getByRole("button", { name: /Generate XI/ }), { after: 1500 });
  await shot("09-constraints");
  const inputs = page.locator("form input[type=number]");
  await r.click(inputs.nth(0), { after: 200 });
  await page.keyboard.press("Control+A");
  await page.keyboard.type("95", { delay: 140 });
  await r.wait(1000);
  await r.click(inputs.nth(7), { after: 100 }); // bowlers min
  await page.keyboard.press("Control+A");
  await page.keyboard.type("3", { delay: 140 });
  await r.wait(1500);
  await shot("10-constraints-edited");
  await r.clear();
  await r.click(page.getByRole("button", { name: /Generate Fantasy XI/ }), { after: 300 });

  // 7. Live evolution (~15 s of server-side scoring, then streamed generations)
  await page.getByText(/Genetic Algorithm Running/i).first().waitFor({ timeout: 60000 });
  await r.caption(8, "Score players, then evolve", "Players are scored with HMM form and Elo, then the genetic algorithm searches legal teams.");
  await shot("11-evo-wait");
  await page.waitForFunction(() => /Safe\s+[1-9]\d*\/150/.test(document.body.innerText), null, { timeout: 120000 });
  r.mark("loopStart");
  await r.caption(9, "Fitness streams live over SSE", "Each generation's best fitness is pushed to the charts as it is computed.");
  await r.wait(4500);
  await shot("12-evo-a");
  await page.waitForFunction(() => /Explosive\s+[1-9]\d*\/150/.test(document.body.innerText), null, { timeout: 120000 }).catch(() => {});
  await r.caption(10, "Safe, Explosive, Balanced in turn", "Each strategy gets its own fitness curve under the same constraints.");
  await r.wait(1500);
  r.mark("loopEnd");
  await shot("13-evo-b");
  await page.getByText("WAR ROOM").first().waitFor({ timeout: 180000 });
  await r.clear();

  // 8. War room
  r.mark("poster");
  await r.wait(1400);
  await shot("14-warroom-top");
  await r.caption(11, "WAR ROOM: three optimised XIs", "Safe, Balanced and Explosive teams built from the same constraints.");
  await r.move({ x: 1000, y: 330 }, 900);
  await r.wait(2800);
  await r.caption(12, "Floor, expected and ceiling points", "Each XI shows a points range plus captain and vice-captain picks.");
  await r.wait(2600);
  await r.scroll(400, 1700);
  await shot("15-warroom-xi");
  await r.caption(13, "Full XI with roles and credits", "Players are tagged by role and franchise; composition shows the team split.");
  await r.wait(3000);
  await r.scroll(500, 1700);
  await shot("16-warroom-shared");
  await r.caption(14, "Shared players across strategies", "Core picks appear in all three XIs; suggested picks appear in two.");
  await r.wait(3200);

  await r.endCard({ title: "DraftGenius", text: "HMM form, cross-league Elo and a genetic algorithm in one pipeline." }, 2600);
});
