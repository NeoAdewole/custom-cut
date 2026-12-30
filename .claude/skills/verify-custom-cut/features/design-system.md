# Design system rendering

custom-cut ships design tokens in two places that are meant to stay in sync: `theme.json` (colors, font families, fluid type/spacing — what the block editor and WP's generated global-styles stylesheet use) and `css/_variables.css` (the same values as hand-written CSS custom properties for the theme's own `.btn`/`.card`/etc. component CSS in `css/_components.css`). This journey checks that a token actually reaches the computed style of a real element on a real page, not just that it's declared somewhere.

## Sub-features

- `tokens-color` — `theme.json`'s `primary` color preset (`#7B2CBF`) is available as `--wp--preset--color--primary` on the rendered page.
- `tokens-font` — the `body`/`heading` font-family presets (Inter / Cardo) actually win the cascade on rendered text, not just exist as CSS variables.
- `tokens-component` — `css/_components.css` classes (`.btn`, `.btn--primary`, `.card`) resolve their hand-written custom properties to the expected computed colors.
- `tokens-responsive` — layout containers (`.site-container`, `.page-grid`) respond to a mobile viewport.

## How to get to it (user POV)

- Visit any front-end page — tokens apply globally via `theme.json`'s generated stylesheet and the theme's own enqueued `build/index.css`.
- Resize the browser / view on a phone to see responsive behavior.

## Driving it with pw.cjs

Preconditions: `doctor.sh` passes.

- **Color token.** `goto` any page (e.g. `http://localhost:8003/`), then (bespoke script, not a plain `pw.cjs` step — see Gotchas) `page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--wp--preset--color--primary').trim())` — expect `#7B2CBF`.
- **Font token reaching real text — currently failing.** Same `evaluate` approach against `getComputedStyle(document.body).fontFamily` and a real heading element — **as of this writing this resolves to the generic `ui-sans-serif, system-ui, …` stack, not `"Inter", sans-serif` / `Cardo`**, on every page checked (home, `/slides/`). Document the actual computed value either way; don't assume it matches `theme.json` without checking.
- **Component token.** Find an element carrying `.btn`/`.btn--primary` (none exist in the currently-published content — core `wp-block-button__link` is used instead; this sub-feature needs a fixture page/pattern using the theme's own `.btn` classes before it's drivable) and check its computed `background-color` resolves to `rgb(123, 44, 191)`.
- **Responsive check.** Set viewport to a phone size (e.g. 390×844), reload, `screenshot`, and visually/structurally confirm the layout reflows (e.g. a multi-column `.page-grid` becomes single-column) rather than just not-crashing.
- **Proof.** Screenshot plus the exact computed-style strings returned (paste the `evaluate` output, not a paraphrase) for color and font checks.

## Gotchas

- `pw.cjs`'s `getAttribute`/`getText` steps can't read computed CSS — a token check needs a short one-off `page.evaluate(...)` script (see the self-test pattern used while building this skill), not a `pw.cjs` JSON scenario.
- **Known current-state bug, not a test-authoring mistake:** `build/index.css` contains a Tailwind Preflight-style reset (`html { font-family: ui-sans-serif, system-ui, … }` — confirmed present in the compiled file around the block setting `:before,:after { --tw-content: "" }`) that's winning the cascade over WP's `global-styles-inline-css` body font-family rule, site-wide. `theme.json`'s Inter/Cardo declarations are correctly present in the stylesheet but are not actually reaching rendered text anywhere checked so far. Report this as a finding when it's hit — don't quietly report the font sub-feature as passing because the CSS variable exists.
- The homepage ("Digital Solutions For Online Brands" or whichever page is set as the front page) may contain non-block legacy content; prefer `/slides/` or another page built from native blocks when you need a page that's representative of the FSE template system rather than older page-builder markup.
- Color tokens (CSS custom properties) are unaffected by the font issue above — don't conflate the two; verify them independently.
