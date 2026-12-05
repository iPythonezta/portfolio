// ACORD Form Filler demo. Needs the app running from a SANITISED temp copy (no real client data) on :6060:
//   %TEMP%/portfolio-video/acord-app  (fresh SQLite DB seeded only with OpenAI settings + "Demo Agency")
//   python -c "from app import create_app; create_app().run(port=6060, debug=False, use_reloader=False)"
// Fictional inputs live in %TEMP%/portfolio-video/acord-inputs (client_notes.txt, coverage_summary.docx,
// umbrella_declarations.pdf, ACORD_25_blank.pdf). Real OpenAI calls (~70 s of waiting) are kept real.
// Usage: node scripts/video/acord-form-filler.mjs [dry]   (PROBE=1 saves screenshots to %TEMP%/acord-probe)
import os from "node:os";
import path from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { record } from "file:///D:/Projects/portfolio/scripts/video/recorder.mjs";

const BASE = "http://127.0.0.1:6060";
const dryRun = process.argv[2] === "dry";
const root = path.join(os.tmpdir(), "portfolio-video");
const inputs = path.join(root, "acord-inputs");
const probeDir = path.join(os.tmpdir(), "acord-probe");
if (process.env.PROBE) mkdirSync(probeDir, { recursive: true });

await record({ slug: "acord-form-filler", dryRun, colorScheme: "light" }, async (r) => {
  const { page } = r;
  const shot = async (name) => { if (process.env.PROBE) await page.screenshot({ path: path.join(probeDir, name + ".png") }); };
  const hideDelete = () => page.addStyleTag({ content: "#btn-delete-client{display:none !important}" }).catch(() => {});

  // 0. Title card
  await r.goto(BASE + "/");
  await r.title(
    {
      kicker: "Full-stack · AI",
      title: "ACORD Form Filler",
      text: "AI that reads a client's documents and fills out insurance ACORD forms for the agent to review.",
      chips: ["Flask", "SQLAlchemy", "OpenAI GPT-4.1", "PyMuPDF", "python-docx"],
    },
    3800
  );

  // 1. Dashboard
  await r.caption(1, "Agency dashboard", "Every client, their profile report and the forms filled so far.");
  await r.move({ x: 1000, y: 450 }, 800);
  await r.wait(1800);
  await shot("01-dashboard");

  // 2. New client
  await r.click(page.getByRole("link", { name: /New Client/i }).first(), { after: 700 });
  await r.caption(2, "Create a client", "Just a name and contact details; the real data comes from documents.");
  await r.type(page.locator("#name"), "Sunrise Bakery", { delay: 55 });
  await r.type(page.locator("#company"), "Sunrise Bakery LLC", { delay: 45 });
  await r.type(page.locator("#phone"), "(503) 555-0142", { delay: 45 });
  await r.type(page.locator("#email"), "owner@sunrisebakery.example", { delay: 35 });
  await shot("02-new-client");
  await r.wait(500);
  await r.click(page.getByRole("button", { name: "Create Client" }), { after: 900 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await hideDelete();

  // 3. Upload three documents (TXT + DOCX + PDF)
  await r.caption(3, "Upload documents in any format", "Agent notes (TXT), a coverage summary (DOCX) and a declarations page (PDF). Nothing is stored.");
  await r.move({ x: 700, y: 520 }, 700);
  await page.setInputFiles("#doc-file-input", [
    path.join(inputs, "client_notes.txt"),
    path.join(inputs, "coverage_summary.docx"),
    path.join(inputs, "umbrella_declarations.pdf"),
  ]);
  await r.wait(1800);
  await shot("03-files");

  // 4. Generate the profile report
  await r.caption(4, "AI builds the client profile", "GPT reads every document and merges them into one structured report.");
  await r.click(page.locator("#btn-generate-report"), { after: 300 });
  await shot("04-generating");
  await page.waitForFunction(() => (document.querySelector("#report-editor")?.value || "").length > 500, null, { timeout: 180000 });
  await r.wait(800);
  await r.clear();

  // 5. Review and edit the report
  await r.caption(5, "Review and edit the report", "The report is plain text: the agent can correct it or add notes before anything is filled.");
  await r.move(page.locator("#report-editor"), 800);
  await r.scroll(500, 1600);
  await r.wait(1000);
  await shot("05-report");
  await r.scroll(-500, 800);
  await r.click(page.locator("#report-editor"), { after: 200 });
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n\nAGENT NOTE: Landlord certificate needed today; confirm 30 days notice of cancellation.", { delay: 25 });
  await r.wait(600);
  await r.click(page.locator("#btn-save-report"), { after: 1400 });
  await shot("06-report-saved");
  await r.clear();

  // 6. Fill wizard: upload the blank ACORD 25
  await r.click(page.getByRole("link", { name: /Fill ACORD Form/i }).first(), { after: 900 });
  await r.caption(6, "Upload any blank ACORD PDF", "Here an ACORD 25 certificate of liability insurance with 128 fillable fields.");
  await page.setInputFiles("#form-file-input", path.join(inputs, "ACORD_25_blank.pdf"));
  await r.wait(1500);
  await shot("07-wizard-upload");
  await r.click(page.locator("#btn-analyze"), { after: 300 });

  // 7. AI analysis (real wait ~50 s)
  await r.caption(7, "Two AI agents work in sequence", "Agent 1 analyses the form and picks the relevant sections. Agent 2 maps the client profile onto each field.");
  await shot("08-analysis");
  await r.wait(9000);
  await r.caption(8, "Large forms are filled in batches", "Forms with more than 250 fields are split into parallel chunks; this one fits a single call.");
  await page.waitForSelector("#wpanel-3.active", { timeout: 240000 });
  await r.wait(1200);
  await r.clear();

  // 8. Review table
  r.mark("poster");
  await r.caption(9, "Review every field before it is written", "Filled values, blanks and the reason a field was left empty. Confidence and relevant sections come from Agent 1.");
  await r.move({ x: 1100, y: 480 }, 900);
  await r.wait(2200);
  await shot("09-review");
  r.mark("loopStart");
  await r.scroll(420, 1400);
  await r.wait(1000);
  await r.scroll(600, 1500);
  await r.wait(900);
  r.mark("loopEnd");
  await r.scroll(-1020, 1200);
  await r.clear();

  // 9. Resolve a gap by hand: find the blank certificate number and type one
  await r.caption(10, "Fill the gaps yourself", "Filter to blank fields, then type a value. Anything edited here goes into the PDF.");
  await r.click(page.locator("#field-filter"), { after: 300 });
  await page.selectOption("#field-filter", "empty");
  await r.wait(1400);
  await shot("10-blank");
  const certRow = page.locator("tr.field-row").filter({ hasText: /CERTIFICATE NUMBER/i }).first();
  const certInput = certRow.locator("input.field-edit-input");
  await r.click(certInput, { after: 200 });
  await page.keyboard.type("SB-2025-0001", { delay: 90 });
  await page.keyboard.press("Tab");
  await r.wait(1400);
  await shot("11-edited");
  // The model put the auto liability limit in the bodily-injury box: fix it by hand.
  await r.clear();
  await page.selectOption("#field-filter", "all");
  await r.caption(11, "Correct what the AI got wrong", "Search any field and edit it. Here the auto limit moves from bodily injury to the combined single limit.");
  const search = page.locator("#field-search");
  const firstInput = page.locator("#field-review-body input.field-edit-input").first();
  await r.type(search, "combinedsinglelimit", { delay: 55 });
  await r.wait(600);
  await r.click(firstInput, { after: 200 });
  await page.keyboard.type("1,000,000", { delay: 80 });
  await page.keyboard.press("Tab");
  await r.wait(900);
  await r.click(search, { after: 100 });
  await page.keyboard.press("Control+A");
  await page.keyboard.type("bodilyinjury_perperson", { delay: 45 });
  await r.wait(700);
  await r.click(firstInput, { after: 200 });
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Tab");
  await r.wait(1200);
  await shot("11b-corrected");
  await r.click(search, { after: 100 });
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.selectOption("#field-filter", "filled");
  await r.wait(1000);
  await r.scroll(0, 10);
  await r.move({ x: 1100, y: 600 }, 600);
  await r.scroll(500, 1500);
  await r.wait(1200);
  await shot("12-filled");
  await r.clear();

  // 10. Generate the PDF
  await r.caption(12, "Write the filled PDF", "PyMuPDF writes each approved value into the real form widgets.");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  await page.locator(".main-content, main, body").first().evaluate((el) => el.scrollTo?.(0, 1e6)).catch(() => {});
  await r.click(page.locator("#btn-finalize"), { after: 300 });
  await page.waitForSelector("#wpanel-4.active", { timeout: 60000 });
  await r.wait(1800);
  await shot("13-result");
  await r.clear();
  await r.move(page.locator("#btn-download"), 800);
  await r.wait(1500);
  await r.clear();

  // 11. Show the actual filled PDF (downloaded from the app, rendered page-by-page with PyMuPDF)
  const dl = await page.request.get(BASE + "/clients/1/forms/1/download");
  const pdfPath = path.join(root, "acord-filled-output.pdf");
  writeFileSync(pdfPath, await dl.body());
  const imgsPath = path.join(root, "acord-filled-pages.json");
  const rr = spawnSync("python", [path.join(root, "render_pdf.py"), pdfPath, imgsPath], { encoding: "utf8" });
  if (rr.status !== 0) throw new Error("render failed " + rr.stderr);
  const imgs = JSON.parse(readFileSync(imgsPath, "utf8"));
  const viewer = `<!doctype html><html><head><meta charset="utf-8"><title>filled_ACORD 25 fillable (1).pdf</title><style>
    html,body{margin:0;background:#525659;font-family:'Segoe UI',system-ui,sans-serif}
    .bar{position:sticky;top:0;z-index:5;height:52px;background:#323639;color:#f1f3f4;display:flex;align-items:center;padding:0 22px;gap:22px;font-size:17px;box-shadow:0 2px 8px rgba(0,0,0,.4)}
    .bar b{font-weight:600}.bar span{opacity:.7}
    body{padding-bottom:260px}.pg{display:block;margin:22px auto;width:1180px;box-shadow:0 4px 18px rgba(0,0,0,.5);background:#fff}
  </style></head><body><div class="bar"><b>filled_ACORD 25 fillable (1).pdf</b><span>1 / 1</span><span>PDF output of the app</span></div>
  ${imgs.map((s) => `<img class="pg" src="${s}">`).join("")}</body></html>`;
  await page.route("**/__viewer", (route) => route.fulfill({ status: 200, contentType: "text/html", body: viewer }));
  await r.goto(BASE + "/__viewer");
  await r.wait(1000);
  await r.caption(13, "The filled ACORD 25", "Producer, insured, three insurers, policy numbers, limits and remarks, written into the real PDF.");
  await r.move({ x: 960, y: 500 }, 700);
  await r.wait(2500);
  await shot("14-pdf-top");
  await r.scroll(480, 1800);
  await r.wait(2200);
  await shot("15-pdf-mid");
  await r.scroll(500, 1800);
  await r.wait(2200);
  await r.scroll(330, 1200);
  await r.clear();
  await r.wait(2400);
  await shot("16-pdf-low");

  // 12. Forms history
  await r.goto(BASE + "/clients/1");
  await hideDelete();
  await r.click(page.locator('.tab-btn[data-tab="forms"]'), { after: 800 });
  await r.caption(14, "Forms history per client", "Every filled form is kept with a download link and a gap report of what was left blank.");
  await r.wait(1800);
  await shot("17-history");
  await r.click(page.locator('[data-action="view-gaps"]').first(), { after: 1200 });
  await shot("18-gaps");
  await r.wait(2600);
  await page.keyboard.press("Escape");
  await r.click(page.getByRole("button", { name: "Close" }), { after: 500 }).catch(() => {});
  await r.clear();

  await r.endCard({ title: "ACORD Form Filler", text: "Documents in, reviewed ACORD PDF out. Flask, OpenAI and PyMuPDF." }, 3000);
});
