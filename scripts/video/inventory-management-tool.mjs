// Inventory Management Tool demo. Needs the app running against a SYNTHETIC demo DB on :8765:
//   PYTHONPATH=%TEMP%/inventory-demo manage.py runserver 127.0.0.1:8765 --settings=demo_settings
// Usage: node scripts/video/inventory-management-tool.mjs [dry]   (PROBE=1 saves screenshots to %TEMP%/imt-probe)
import os from "node:os";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { record } from "file:///D:/Projects/portfolio/scripts/video/recorder.mjs";

const BASE = "http://127.0.0.1:8765";
const dryRun = process.argv[2] === "dry";
const probeDir = path.join(os.tmpdir(), "imt-probe");
if (process.env.PROBE) mkdirSync(probeDir, { recursive: true });

await record({ slug: "inventory-management-tool", dryRun, colorScheme: "light" }, async (r) => {
  const { page } = r;
  const shot = async (name) => { if (process.env.PROBE) await page.screenshot({ path: path.join(probeDir, name + ".png") }); };
  const nav = async (label) => {
    await r.click(page.getByRole("button", { name: label, exact: true }).first(), { after: 300 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await r.wait(900);
  };

  // 0. Title card
  await r.goto(BASE + "/login");
  await r.title(
    {
      kicker: "Full-stack",
      title: "Inventory Management Tool",
      text: "A point-of-sale and stock system, refactored with SOLID and GoF patterns.",
      chips: ["Django 5", "Django REST Framework", "React 18", "Material UI", "SQLite"],
    },
    3800
  );

  // 1. Login
  await r.caption(1, "Sign in with a role", "Cashier, manager and admin accounts see different screens.");
  await r.wait(900);
  await r.type(page.getByLabel("Email address"), "admin@demo.shop", { delay: 85 });
  await r.type(page.getByLabel("Password"), "DemoPass!234", { delay: 85 });
  await shot("01-login");
  await r.wait(500);
  await r.click(page.getByRole("button", { name: /sign in|login|log in/i }), { after: 1500 });
  await page.waitForLoadState("networkidle").catch(() => {});
  // reload so the dashboard fetches stats with the stored token and the loaded user
  await r.goto(BASE + "/");
  await r.wait(700);

  // 2. Dashboard
  await r.caption(2, "Sales dashboard", "Units sold, orders and revenue for today, 7 days, 30 days or all time.");
  await shot("02-dash-today");
  await r.click(page.getByRole("button", { name: /^7 Days$/i }), { after: 2000 });
  await r.click(page.getByRole("button", { name: /^30 Days$/i }), { after: 2400 });
  await shot("03-dash-30");
  r.mark("poster");
  await r.caption(2, "Per-product sales breakdown", "Every product's units sold and sales value for the selected period.");
  await r.move({ x: 1100, y: 640 }, 700);
  await r.scroll(520, 1800);
  await r.wait(1500);
  await shot("04-dash-scrolled");
  await r.scroll(-700, 900);

  // 3. Inventory
  await r.clear();
  await nav("Inventory");
  await r.caption(3, "Search and manage inventory", "Search by name, barcode or supplier. Stock chips turn amber and red as levels drop.");
  await r.wait(1800);
  await shot("05-inventory");
  const search = page.getByPlaceholder(/Search by name/i);
  await r.type(search, "oil", { delay: 160 });
  await r.wait(1900);
  await shot("06-search-oil");
  await r.click(search, { after: 200 });
  await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
  await r.wait(800);
  await r.caption(4, "Low-stock items stand out", "Red chips mark items with five or fewer units left.");
  await r.move({ x: 1250, y: 560 }, 700);
  await r.scroll(900, 1800);
  await r.wait(1700);
  await shot("07-inventory-low");
  await r.scroll(-2000, 900);
  await r.type(search, "olive", { delay: 140 });
  await r.wait(1000);
  await r.caption(4, "Edit products, managers and admins", "The edit form is only available to roles allowed to modify inventory.");
  await r.click(page.locator("tbody tr").first().locator("button").first(), { after: 1300 });
  await shot("08-edit");
  await r.wait(1900);
  await r.click(page.getByRole("button", { name: "Cancel" }), { after: 600 });
  await r.click(search, { after: 100 });
  await page.keyboard.press("Control+A"); await page.keyboard.press("Backspace");
  await r.wait(600);

  // 4. Checkout
  await r.clear();
  await nav("Checkout");
  await r.caption(5, "Barcode checkout", "Type or scan a barcode to add each item to the order.");
  await r.wait(800);
  r.mark("loopStart");
  const bc = page.getByPlaceholder(/Enter barcode/i);
  const add = page.getByRole("button", { name: /^\s*add\s*$/i });
  for (const code of ["8901001", "8901007", "8901008"]) {
    await r.type(bc, code, { delay: 90 });
    await r.wait(300);
    await r.click(add, { after: 900 });
  }
  r.mark("loopEnd");
  await shot("09-items");
  await r.caption(6, "Customer details and totals", "The order summary updates quantities and the running total.");
  await r.type(page.getByLabel("Customer Name"), "Ayesha N.", { delay: 80 });
  await r.type(page.getByLabel("Customer Phone"), "555-0188", { delay: 80 });
  await r.wait(1400);
  await shot("10-checkout");
  await r.caption(6, "A service layer creates the order", "Thin views call services and repositories behind interfaces; stock is decremented.");
  await r.click(page.getByRole("button", { name: /complete checkout/i }), { after: 1500 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await r.wait(1200);

  // 5. Receipt
  await r.caption(7, "Printable receipt", "Order ID, customer, itemised lines and grand total, ready to print.");
  await r.wait(1000);
  await shot("11-receipt");
  await r.move(page.getByRole("button", { name: /print receipt/i }), 900);
  await r.wait(2000);

  // 6. Orders
  await r.clear();
  await nav("Orders");
  await r.caption(8, "Order history", "Every sale is listed with customer, date and total. Expand a row for its items.");
  await r.wait(1500);
  await shot("12-orders");
  await r.move({ x: 1000, y: 500 }, 700);
  await r.scroll(3000, 2400);
  await r.wait(600);
  await r.caption(8, "The new order appears at once", "The checkout we just made is listed; expand it to see its items.");
  await r.click(page.locator("tbody tr").filter({ hasText: "Ayesha N." }).first().locator("button").first(), { after: 800 });
  await r.scroll(400, 700);
  await r.wait(2200);
  await shot("13-orders-new");

  // 7. Stock alerts
  await r.clear();
  await nav("Stock Alerts");
  await r.caption(9, "Stock alerts: the Observer pattern", "Observers raise alerts when stock falls below the reorder level.");
  await r.wait(1600);
  await shot("14-alerts");
  await r.move({ x: 1100, y: 500 }, 700);
  await r.scroll(450, 1400);
  await r.wait(1300);
  await r.scroll(-600, 800);
  await r.caption(9, "Managers get notified", "The checkout that took milk below its threshold raised a new notification.");
  await r.wait(1700);
  const bell = page.getByRole("button").filter({ has: page.locator('[data-testid="NotificationsIcon"]') });
  await r.move(bell, 800);
  await r.clear();
  await r.click(bell, { ms: 300, after: 1200 });
  await shot("15-notifications");
  await r.wait(3200);
  await page.keyboard.press("Escape");
  await r.wait(600);

  // 8. Users
  await r.clear();
  await nav("Users");
  await r.caption(10, "Role management", "Admins create users and assign the cashier, manager or admin role.");
  await r.wait(1800);
  await shot("16-users");
  await r.click(page.getByRole("button", { name: /add user/i }), { after: 1200 });
  await shot("17-user-form");
  await r.wait(1500);
  await r.click(page.getByRole("button", { name: "Cancel" }), { after: 600 });
  await r.caption(10, "Permissions follow the Strategy pattern", "Each role maps to a permission strategy, replacing five copies of the same check.");
  await r.wait(2800);

  // 9. End card
  await r.endCard({ title: "Inventory Management Tool", text: "Django REST Framework + React. SOLID, Strategy, Observer and Factory patterns." }, 3000);
});
