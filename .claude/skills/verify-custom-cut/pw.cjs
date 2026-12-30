// Scenario runner: drives the custom-cut dev site with Playwright and reports
// each step's result as JSON. Steps run in order; the run stops at the first
// failing step.
//
// Usage: node pw.cjs <scenario.json> [--auth]
//   --auth   load auth.json (produced by login.cjs) so the page starts logged
//            in as the diamondback account.
//
// Scenario file: a JSON array of steps. Supported actions:
//   {"action":"goto","url":"...","waitUntil":"networkidle"}
//   {"action":"click","selector":"..."}
//   {"action":"fill","selector":"...","value":"..."}
//   {"action":"press","selector":"...","key":"..."}
//   {"action":"waitForSelector","selector":"...","timeout":20000}
//   {"action":"waitForTimeout","ms":1000}
//   {"action":"getAttribute","selector":"...","attr":"...","save":"name"}
//   {"action":"getText","selector":"...","save":"name"}
//   {"action":"countElements","selector":"...","save":"name"}
//   {"action":"screenshot","path":"evidence/...png","fullPage":false}
//   {"action":"log","message":"..."}
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

// Relative paths in a scenario (screenshot targets, auth.json) are resolved
// against this script's own directory, not the caller's cwd - so "evidence/x.png"
// always means this skill's evidence/ folder, regardless of where `node pw.cjs`
// was run from.
const SKILL_DIR = __dirname;

const scenarioPath = process.argv[2];
const useAuth = process.argv.includes("--auth");

if (!scenarioPath) {
  console.error("Usage: node pw.cjs <scenario.json> [--auth]");
  process.exit(2);
}

const steps = JSON.parse(fs.readFileSync(scenarioPath, "utf8"));

(async () => {
  const browser = await chromium.launch();
  const contextOpts = { viewport: { width: 1280, height: 900 } };
  if (useAuth) {
    const authPath = path.join(SKILL_DIR, "auth.json");
    if (!fs.existsSync(authPath)) {
      console.error("auth.json not found - run: node login.cjs first");
      process.exit(2);
    }
    contextOpts.storageState = authPath;
  }
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  const vars = {};
  const results = [];

  for (const step of steps) {
    const { action } = step;
    try {
      if (action === "goto") {
        await page.goto(step.url, { waitUntil: step.waitUntil || "load" });
      } else if (action === "click") {
        await page.locator(step.selector).first().click();
      } else if (action === "fill") {
        await page.locator(step.selector).first().fill(step.value);
      } else if (action === "press") {
        await page.locator(step.selector).first().press(step.key);
      } else if (action === "waitForSelector") {
        await page.waitForSelector(step.selector, { timeout: step.timeout || 10000 });
      } else if (action === "waitForTimeout") {
        await page.waitForTimeout(step.ms);
      } else if (action === "getAttribute") {
        vars[step.save] = await page.locator(step.selector).first().getAttribute(step.attr);
      } else if (action === "getText") {
        vars[step.save] = (await page.locator(step.selector).first().innerText()).trim();
      } else if (action === "countElements") {
        vars[step.save] = await page.locator(step.selector).count();
      } else if (action === "screenshot") {
        const screenshotPath = path.isAbsolute(step.path) ? step.path : path.join(SKILL_DIR, step.path);
        fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
        await page.screenshot({ path: screenshotPath, fullPage: !!step.fullPage });
      } else if (action === "log") {
        // no-op, just a marker in the step list
      } else {
        throw new Error("unknown action: " + action);
      }
      results.push({ step, ok: true });
    } catch (err) {
      results.push({ step, ok: false, error: String(err && err.message || err) });
      console.log(JSON.stringify({ ok: false, failedAt: results.length - 1, vars, results }, null, 2));
      await browser.close();
      process.exit(1);
    }
  }

  console.log(JSON.stringify({ ok: true, vars, results }, null, 2));
  await browser.close();
})();
