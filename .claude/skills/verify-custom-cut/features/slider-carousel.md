# Slider carousel

The `custom-cut/slider` + `custom-cut/slide` blocks render an accessible image/content carousel on the front end: previous/next buttons, indicator dots, keyboard and swipe navigation, autoplay with a pause/play toggle. `src/blocks/slider/frontend.js` drives it after `src/blocks/slider/render.php` prints the markup and `data-*` config attributes.

## Sub-features

- `slider-render` — the block renders with its configured `data-*` attributes and ARIA structure.
- `slider-nav-buttons` — the left/right `.btn` buttons move to the adjacent slide (`.carousel`'s `current` attribute and the matching indicator's `.current` class update).
- `slider-indicators` — clicking an indicator jumps directly to that slide (`data-carousel-slide-to`).
- `slider-pause-play` — the pause/play control toggles autoplay and its own `aria-label`.
- `slider-live-region` — the `aria-live="polite"` region exists for screen-reader slide announcements.

## How to get to it (user POV)

- Visit `http://localhost:8003/slides/` — the only published page using this block.
- Click the left/right arrow buttons on the carousel.
- Click a dot/number indicator.
- Click the pause/play button (also present as the first "indicator").
- Tab to the carousel and use arrow keys (when `data-keyboard-nav="true"`).

## Driving it with pw.cjs

Preconditions: `doctor.sh` passes; `/slides/` returns 200 and contains one `.carousel`.

- **Render check.** `goto` `http://localhost:8003/slides/`, `getAttribute` `.carousel` → `role` (expect `region`) and `data-slide-count` (expect `3`).
- **Next button.** `getAttribute` `.carousel` → `current` (save `before`), `click` `.carousel .btn.right`, `waitForTimeout` ~1000ms (CSS transition), `getAttribute` `.carousel` → `current` (save `after`) — `after` must differ from `before` by one step (mod slide count, given `data-enable-loop`).
- **Previous button.** Same pattern with `.carousel .btn.left`, expect `current` to step back.
- **Indicator jump.** `click` `.carousel .indicators .indicator[data-carousel-slide-to="2"]`, then `getAttribute` `.carousel` → `current` (expect `"2"`). To check which indicator is marked active, use a bespoke `page.evaluate` (not a `pw.cjs` step — `pw.cjs` has no "read a class" action) checking `classList.contains('current')`, expecting it on the index-2 indicator and nowhere else — **not** `aria-current`, see Gotchas.
- **Pause/play.** `getAttribute` `.carousel .indicator.pause-play` → `aria-label` (save `before`, expect `"Pause slideshow"` while autoplay is on), `click` it, `getAttribute` again (save `after`) — expect it flipped to `"Play slideshow"`.
- **Proof.** `screenshot` to `evidence/slider-carousel-after-nav.png` right after the indicator-jump step, with the `pw.cjs` JSON output (showing the `before`/`after` attribute values) as the paired evidence.

Example scenario (save as a throwaway `.json`, delete after the run):

```json
[
  {"action":"goto","url":"http://localhost:8003/slides/","waitUntil":"networkidle"},
  {"action":"getAttribute","selector":".carousel","attr":"current","save":"current_before"},
  {"action":"click","selector":".carousel .btn.right"},
  {"action":"waitForTimeout","ms":1000},
  {"action":"getAttribute","selector":".carousel","attr":"current","save":"current_after"},
  {"action":"click","selector":".carousel .indicator.pause-play"},
  {"action":"getAttribute","selector":".carousel .indicator.pause-play","attr":"aria-label","save":"pause_label"},
  {"action":"screenshot","path":"evidence/slider-carousel-after-nav.png"}
]
```

## Gotchas

- **Confirmed finding, not a test-authoring mistake:** `aria-current` on the slide indicators is only set once, server-side, at initial page render (`render.php`'s loop over `$slideCount`). `frontend.js` toggles the `.current` *class* on the active indicator (line ~52) on every navigation (next/prev/indicator-click) but never touches the `aria-current` attribute again — verified by driving next, previous, and indicator-jump and reading every indicator's `aria-current` afterward: it stays `"true"` on indicator 0 forever, regardless of which slide is actually showing. Screen readers relying on `aria-current` won't learn the carousel moved. Use the `.current` class as the proof of "which slide is active," and report the stale `aria-current` as a finding if asked to verify this carousel is accessible — don't paper over it by checking the class instead and calling the feature fully correct.
- This journey is read-only against real content (no `--auth` needed) — don't log in just to look at the carousel.
- `current` changing is driven by `transitionDuration` (default 800ms) — the ~1000ms wait above is intentional; a check made before the transition settles will read the pre-click value.
- `aria-label` on the pause/play button, not a class, is the only way to tell play vs. pause state in markup — don't infer it from an icon being visible (both icons are always in the DOM; CSS shows/hides them).
- `enableLoop` (default true) means "next" from the last slide wraps to `0` — don't assume `current` always increases.
- The `Slides` page is real published content; this journey doesn't persist any state (clicking only changes client-side JS state, not the stored post), so there's nothing to restore afterward.
