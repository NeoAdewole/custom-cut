# custom-cut verification map

This directory is the maintained source for verifying user-facing behavior of the custom-cut theme. Read this index, then the matching feature file, before driving the site.

## Baseline preconditions

- The dev stack is up at `http://localhost:8003` (see `../SKILL.md` Launch/Doctor).
- `wp theme list --status=active` reports `custom-cut`.
- The `Slides` page (`post=970`, slug `/slides/`) exists, published, and contains one `custom-cut/slider` block with three `custom-cut/slide` inner blocks — this is the only page in the live content that currently uses the slider blocks, so it's the fixture for every slider journey below.
- For anything under `--auth`: `auth.json` exists (`node login.cjs`) and is fresh — WP sessions here last a few days, but if a scenario unexpectedly lands back on `wp-login.php`, re-run `login.cjs`.

## Driving conventions

- Run everything through `pw.cjs` (see `../SKILL.md` Drive) — don't write new one-off Playwright scripts per journey.
- Prefer ARIA roles/labels, `aria-*` state, and `data-*` attributes over positional CSS selectors — they're what the render templates actually expose as stable handles.
- A journey that mutates real content (the `Slides` page, an option) must restore the original value before the run ends.
- Capture the action and the resulting state together (e.g. an attribute before/after a click), not just a final screenshot.

## Proof and skip reporting

- Save screenshots to `../evidence/<feature>-<step>.png`.
- A failed precondition (e.g. the `Slides` page was deleted, or `auth.json` is stale) is reported as a failure with the attempted command and the unmet precondition — not quietly skipped or routed around via a different entry point.

## Features

- [Slider carousel](./slider-carousel.md) — the front-end carousel: navigation, indicators, autoplay pause/play, keyboard/swipe.
- [Carousel authoring](./carousel-authoring.md) — building/editing a slider's slides from the wp-admin block editor.
- [Design system rendering](./design-system.md) — theme.json color/type tokens and the hand-written CSS token layer actually reaching the rendered page.

Not yet mapped: the `custom-cut/control` block (editor-only slider control UI) and the `custom-cut/dynamo` block (variant slider driven by a `slides` attribute array) — neither is used on any published content right now, and `dynamo`'s `render.php` still has its debug/placeholder branch (`"Get our Dynamo in here!!!"`) uncommented out. Map these once they're wired into real content.
