// Logs into the local custom-cut dev site and saves a Playwright storage state
// so later scenario runs (pw.cjs --auth) start already authenticated.
// Usage: node login.cjs [outPath]
const { chromium } = require("playwright");
const path = require("path");

const SITE_URL = "http://localhost:8003";
const USER = "diamondback";
const PASS = "Verify-local-2026!";
// Default output lives next to this script, so pw.cjs --auth finds it
// regardless of the caller's cwd.
const out = process.argv[2] || path.join(__dirname, "auth.json");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${SITE_URL}/wp-login.php`, { waitUntil: "networkidle" });
  await page.fill("#user_login", USER);
  await page.fill("#user_pass", PASS);
  await page.click("#wp-submit");
  await page.waitForLoadState("networkidle");
  if (!page.url().includes("/wp-admin/")) {
    console.error("LOGIN FAILED, ended up at:", page.url());
    await browser.close();
    process.exit(1);
  }
  await page.context().storageState({ path: out });
  console.log("Logged in as", USER, "- storage state saved to", out);
  await browser.close();
})();
