---
name: verify-custom-cut
description: Launch, drive, and capture evidence from the real custom-cut WordPress theme (a block/FSE theme for Clear Cut Communications) running in its local Docker dev stack at http://localhost:8003. Use this whenever a change needs proof it works in the actual site — a block edit, a CSS/design-token change, slider/carousel behavior, or Site Editor authoring — not just a passing lint/build.
---

# Verify custom-cut

custom-cut is a WordPress Full Site Editing (block) theme. Its only real surface is the WordPress site itself: public front-end pages rendered from templates/parts/blocks, and the wp-admin block editor (Site Editor / post editor) where those blocks are authored. There is no separate CLI or API surface worth testing independently of WordPress.

This machine is WSL2 on Windows. The WordPress stack runs in Docker Desktop (Windows-side), reachable from WSL over the forwarded port. Node.js is **not** installed inside WSL — Playwright must run through the Windows Node install. Every `node` invocation in this skill uses the full Windows path for that reason. Do not try to use a WSL-side `node`/`npx`; it doesn't exist here.

## Launch

The dev stack is a long-running local environment (4 containers under the `clearcutcomms` docker-compose project), not something this skill starts fresh each run. Check it's up before driving anything:

```bash
DOCKER="/mnt/c/Users/matta/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe"
"$DOCKER" ps --format '{{.Names}}\t{{.Status}}'
# expect: clearcutcomms (apache/php8.4), wpstorage (mariadb), clearcutcomms-wp-cli-1, dock_adminer
```

If it's down, start it from the site root (one level above `wp-content`, i.e. `/mnt/e/DEVELOPMENT/Sites/Wp Sites/wp-docks/clearcutcomms`):

```bash
cd "/mnt/e/DEVELOPMENT/Sites/Wp Sites/wp-docks/clearcutcomms" && "$DOCKER" compose 2>/dev/null || "/mnt/c/Users/matta/AppData/Local/Programs/DockerDesktop/resources/bin/docker-compose.exe" up -d
```

Ready means: `http://localhost:8003/` returns HTTP 200 **and** `wp theme list --status=active` reports `custom-cut`. A container simply being "Up" is not enough — Apache can be up while the DB init/migration is still running.

If the theme's SCSS/JS changed and `build/` looks stale, rebuild before driving (production build, so the live site serves current output):

```bash
"/mnt/c/Program Files/nodejs/node.exe" "C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" run build
```
(run with cwd at the theme root, `.../wp-content/themes/custom-cut`)

Teardown: don't. This is the user's persistent local dev site with real (cloned-production) content — not a disposable instance this skill owns. Never `docker compose down` it, never drop/reset the `clearcut` database, as part of verification.

## Doctor

Read-only health check — run this first whenever anything looks off:

```bash
bash .claude/skills/verify-custom-cut/doctor.sh
```

It checks: the three containers are running, the site answers 200, the `custom-cut` theme is active, `build/index.css` exists (frontend assets compiled), and Playwright's Chromium is installed for the Windows Node install. Fix whatever it reports before driving.

## Drive

There is exactly one instance of this site (`http://localhost:8003`) and it is not isolated — it's the shared dev environment real people's browser sessions may also be pointed at. Don't run two verification drives concurrently, and don't leave the Site Editor/post editor open mid-edit after a run (autosave can race a second session).

Everything is driven with the bundled scenario runner, **not** ad hoc one-off scripts — it keeps every action scriptable, loggable, and free of stray `.cjs` files littering the repo.

```bash
"/mnt/c/Program Files/nodejs/node.exe" .claude/skills/verify-custom-cut/pw.cjs <scenario.json> [--auth]
```

- Write the scenario as a small JSON array of steps (see `pw.cjs`'s header comment for the full action list: `goto`, `click`, `fill`, `press`, `waitForSelector`, `waitForTimeout`, `getAttribute`, `getText`, `countElements`, `screenshot`, `log`).
- Prefer the stable handles already baked into the markup — ARIA roles/labels and ARIA state (`role="region"`, `aria-roledescription="carousel"`, `aria-label="Previous slide"`, `aria-current`, `aria-live`), `data-*` attributes (`data-carousel-slide-to`), and semantic classes (`.carousel`, `.indicator`) — over positional selectors.
- Pass `--auth` when the scenario needs a logged-in wp-admin session (editing posts/templates). It loads `auth.json`, produced by:

```bash
"/mnt/c/Program Files/nodejs/node.exe" .claude/skills/verify-custom-cut/login.cjs
```

  This logs in as `diamondback` (password `Verify-local-2026!` — a password this skill's setup deliberately set on that existing administrator account for local verification use; it is **not** the account's original password, and this is a local-only Docker dev DB, not production). `auth.json` holds live session cookies — it's already covered by the repo's blanket `.claude` gitignore; never copy it elsewhere or print its contents.
- Re-run `login.cjs` if a scenario run reports it ended up back at `wp-login.php` (the session expired or never existed yet).

See `features/` for the maintained map of what to verify and exactly how — read `features/README.md` first, then the matching feature file. Drive one of its mapped journeys end to end rather than inventing a new ad hoc check; if a journey fails, that's a `Gotchas` entry waiting to happen, not a reason to route around it through an easier entry point.

## Evidence

- Screenshots go to `.claude/skills/verify-custom-cut/evidence/<feature>-<short-description>.png`, created by a `screenshot` step in the scenario.
- A proof is the *action* and the *resulting state* together — e.g. the carousel's `current` attribute before and after a click (via `getAttribute`), not just a final screenshot.
- For anything that touches real content (editing the `Slides` page, etc.), the proof must also show the content was restored afterward — reopen the page and re-check the attribute/text matches the pre-edit baseline.
- `pw.cjs` prints a JSON result (`ok`, `vars`, per-step `results`) to stdout — capture that alongside the screenshot as the evidence of what was asserted, not just that a screenshot exists.
- Don't claim a feature works from the editor preview alone (Gutenberg's iframe doesn't run `frontend.js`) — interactive behavior (autoplay, pause/play, swipe) must be proven on the public front-end render, not the editor canvas.

## Cleanup

- Nothing to tear down per run — `pw.cjs`/`login.cjs` close their own browser instance on exit or on failure.
- If a scenario mutated real content (edited the `Slides` page, changed an option), restore it before ending the run — re-run the same scenario in reverse, or re-set the original value via `wp-cli`, and say so in the evidence if you can't fully restore it.
- Delete stray scenario `.json` files you created ad hoc in this directory once the run is done; keep `evidence/*.png` as the proof artifacts.
- Never delete `evidence/` wholesale as "cleanup" — that's the proof, not scratch state.

## Helpers

- `doctor.sh` — read-only health check (see Doctor above). Run directly: `bash .claude/skills/verify-custom-cut/doctor.sh`.
- `login.cjs` — one-time login, saves `auth.json`. Run: `"/mnt/c/Program Files/nodejs/node.exe" .claude/skills/verify-custom-cut/login.cjs`.
- `pw.cjs` — generic Playwright scenario runner described above under Drive.
