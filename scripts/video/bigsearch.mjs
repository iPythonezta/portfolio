// BigSearch demo storyboard. Needs the Flask API on :5100 (scripts/bigsearch/run_server.py) and the
// redesigned React UI (BigSearchServer-ui, built with VITE_API_BASE_URL=http://127.0.0.1:5100/api)
// served by `npm run preview -- --port 4173 --host 127.0.0.1`.
//   node scripts/video/bigsearch.mjs            full encode
//   DRY=1 SHOTS=dir node scripts/video/bigsearch.mjs   dry run with probe screenshots
import { record } from "file:///D:/Projects/portfolio/scripts/video/recorder.mjs";

const URL = process.env.BS_URL || "http://127.0.0.1:4173";
const dryRun = !!process.env.DRY;
const shots = process.env.SHOTS;

await record({ slug: "bigsearch", dryRun, colorScheme: "light" }, async (r) => {
  const p = r.page;
  const shot = async (name) => { if (shots) await p.screenshot({ path: `${shots}/${name}.png` }); };
  const field = () => p.locator('input[role="combobox"]');
  const filt = (n) => p.getByRole("tab", { name: new RegExp("^" + n) });
  const waitResults = async () => {
    await p.locator(".meta-count strong").first().waitFor({ timeout: 20000 }).catch(async (e) => { await p.screenshot({ path: "C:/Users/huzai/AppData/Local/Temp/shots/fail.png" }); console.log(await p.locator("body").innerText()); throw e; });
    await r.wait(500);
  };

  // 1. title card
  await r.goto(URL);
  await r.title({
    kicker: "Systems",
    title: "BigSearch",
    text: "A full-text search engine built from first principles.",
    chips: ["Python", "C++", "msgpack", "PageRank", "Trie"],
  }, 3000);

  // 2. home, light theme, documents-indexed line
  await r.wait(600);
  await r.move({ x: 960, y: 800 }, 500);
  await r.caption(1, "81,433 documents in one index", "48,148 crawled web pages plus 33,285 CORD-19 research papers, searchable together.");
  await shot("01-home");
  await r.wait(2200);

  // 3. autocomplete (loop start)
  r.mark("loopStart");
  await r.caption(2, "Trie-powered autocomplete", "Suggestions come from a trie built on term frequencies, updating as you type.");
  await r.click(field(), { after: 300 });
  await p.keyboard.type("machine lea", { delay: 120 });
  await r.wait(600);
  await p.keyboard.type("r", { delay: 120 }); // retype once the layout settles: resets stray hover highlight
  await r.wait(800);
  await shot("02-autocomplete");
  await r.wait(500);
  await r.press("ArrowDown", 700);
  await r.press("ArrowDown", 800);
  await shot("02b-arrow");
  await r.press("Enter", 100);
  await waitResults();
  await r.move({ x: 1400, y: 560 }, 700);
  await shot("03-results");
  await r.caption(3, "Zone-weighted hits plus rank signals", "Hits are weighted by zone, then combined with PageRank; each result shows its relevance and keyword score.");
  await r.wait(700);
  r.mark("poster");
  r.mark("loopEnd");

  // 4. results: count, time, ranking, scroll
  await r.move({ x: 780, y: 110 }, 700);
  await r.wait(1500);
  await r.move({ x: 1000, y: 500 }, 600);
  await r.scroll(520, 2000);
  await r.wait(1000);
  await shot("04-scrolled");
  await r.scroll(-520, 1400);
  await r.wait(400);

  // 4b. Web / Papers filter
  await r.caption(4, "Filter: web pages or papers", "Tabs split results by source: web pages and CORD-19 research papers, each with its own count.");
  await r.click(filt("Research"), { after: 1300 });
  await shot("05-papers");
  await r.click(filt("Web"), { after: 1300 });
  await shot("05b-web");
  await r.click(filt("All"), { after: 900 });

  // 5. second query: covid 19 vaccine
  await r.caption(5, "Web and paper badges", "Every hit is tagged Web or Research paper; the full lexicon holds about 1.4M terms.");
  await r.click(field(), { after: 200 });
  await p.keyboard.press("Control+A");
  await p.keyboard.press("Backspace");
  await p.keyboard.type("covid 19 vac", { delay: 120 });
  await r.wait(1100);
  await shot("06-covid-ac");
  await p.keyboard.type("cine", { delay: 120 });
  await r.press("Enter", 100);
  await p.locator(".meta-count strong", { hasText: /^28$/ }).waitFor({ timeout: 20000 }).catch(() => {});
  await r.wait(600);
  await r.move({ x: 1400, y: 560 }, 700);
  await shot("07-covid");
  await r.wait(1600);
  await r.scroll(450, 1800);
  await shot("07b-covid-scroll");
  await r.wait(1200);
  await r.scroll(-450, 1000);

  // 6. dark theme
  await r.caption(6, "Light and dark themes", "A React UI talks to the Flask server (BigSearchServer) over a REST API.");
  await r.click(p.getByLabel(/Switch to dark theme/), { after: 1500 });
  await shot("08-dark");
  await r.wait(1000);

  // 7. deep learning + pagination
  await r.caption(7, "Memory-mapped msgpack barrels", "Inverted-index barrels were converted from JSON to msgpack and are memory-mapped for fast loads.");
  await r.click(field(), { after: 200 });
  await p.keyboard.press("Control+A");
  await p.keyboard.press("Backspace");
  await p.keyboard.type("deep lea", { delay: 120 });
  await r.wait(1000);
  await p.keyboard.type("rning", { delay: 120 });
  await r.press("Enter", 100);
  await p.locator(".meta-count strong", { hasText: /^1,966$/ }).waitFor({ timeout: 20000 }).catch(() => {});
  await r.wait(600);
  await r.move({ x: 1400, y: 560 }, 700);
  await shot("09-deep");
  await r.wait(1500);
  await r.scroll(2400, 2800);
  await r.wait(600);
  await shot("10-pager");
  await r.caption(8, "Paginated results", "Thousands of hits stay navigable: 1,966 matches for deep learning, paged in the UI.");
  const next = p.locator(".pager .pager-btn", { hasText: /^2$/ }).first();
  await r.click(next, { after: 1200 });
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await r.wait(1500);
  await shot("11-page2");
  await r.wait(1800);

  // 8. quantum computing
  await r.caption(9, "Small query, sharp hits", "Five matches for quantum computing, including Wikipedia and IBM pages.");
  await r.click(field(), { after: 200 });
  await p.keyboard.press("Control+A");
  await p.keyboard.press("Backspace");
  await p.keyboard.type("quantum computing", { delay: 110 });
  await r.press("Enter", 100);
  await p.locator(".meta-count strong", { hasText: /^5$/ }).waitFor({ timeout: 20000 }).catch(() => {});
  await r.wait(700);
  await r.move({ x: 1400, y: 560 }, 700);
  await shot("12-quantum");
  await r.wait(2400);
  await r.caption(10, "Incremental indexing with delta barrels", "New documents can be added without rebuilding the whole index.");
  await r.move(p.getByRole("button", { name: /Add document/ }), 900);
  await r.wait(2800);
  await shot("13-adddoc");

  // 9. end card
  await r.endCard({ title: "BigSearch", text: "Lexicon, inverted index, PageRank, trie autocomplete: all built from scratch." }, 2600);
});
