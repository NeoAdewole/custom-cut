# Carousel authoring

An editor builds and edits a slider's slides from the wp-admin block editor: the `custom-cut/slider` block shows its slide inner blocks stacked in the editor canvas (the carousel JS only runs on the front end), and attribute changes (autoplay, transition type, indicator style, etc.) are made through the block's Inspector controls.

## Sub-features

- `author-open-editor` — the post editor loads for a page containing the slider block.
- `author-edit-slide-text` — editing a slide's title/text in the canvas persists on save.
- `author-toggle-attribute` — flipping an Inspector control (e.g. autoplay) changes the saved block attribute and is reflected in the front-end `data-*` output.
- `author-restore` — the edit is reverted so the fixture page is left as found.

## How to get to it (user POV)

- Log into `/wp-admin/`, open **Pages → Slides**, or go straight to `/wp-admin/post.php?post=970&action=edit`.
- Click into a slide's title/body text directly in the canvas to edit it.
- Select the slider block, open the **Block** tab in the Inspector, and change a control there.
- Click **Save**.

## Driving it with pw.cjs

Preconditions: `auth.json` is fresh (`node login.cjs`); the `Slides` page (`post=970`) still has its original content — read it back with `wp post get 970 --field=post_content` (via the `clearcutcomms-wp-cli-1` container) before mutating, so the exact original string can be restored.

- **Open editor.** `goto` `http://localhost:8003/wp-admin/post.php?post=970&action=edit` with `--auth`, `waitForSelector` `iframe[name='editor-canvas'], .block-editor-writing-flow` — this is how you know the editor actually finished booting, not just that the page responded.
- **Edit in canvas.** Within the editor iframe, locate a `.slide-title` element and change its text (Playwright can target content inside the canvas iframe via `page.frameLocator("iframe[name='editor-canvas']")` — `pw.cjs`'s plain `selector` steps operate on the top-level page, so a canvas-text edit needs a short bespoke script rather than a `pw.cjs` scenario; everything else in this journey fits `pw.cjs` fine).
- **Save.** `click` the `Save` button (`role=button[name="Save"]`), `waitForSelector` for the save-confirmation state (the button's `aria-disabled` flips, or a `Saved` snackbar/status appears).
- **Confirm on front end.** `goto` `http://localhost:8003/slides/` (no `--auth` needed — it's public), `getText` on `.slide-title` to confirm the new text actually reached the rendered page, not just the editor's local state.
- **Restore.** Re-open the editor, put the original title text back, save again. Confirm by re-fetching `/slides/` and checking `.slide-title` matches the pre-edit baseline.
- **Proof.** `screenshot` the editor canvas after the edit (`evidence/carousel-authoring-edit.png`) and the front-end render after restore (`evidence/carousel-authoring-restored.png`).

## Gotchas

- The editor canvas is an `<iframe>` — a plain `page.locator(...)` from `pw.cjs` cannot reach into it; anything that edits text *inside* the canvas needs a one-off script using `frameLocator`, not a `pw.cjs` JSON scenario. Navigation, Inspector controls in the sidebar, and the Save button are all outside the iframe and work fine with `pw.cjs`.
- Gutenberg's autosave can create a revision a few seconds after you stop typing — save deliberately (click Save) rather than relying on navigating away, or the edit may not persist.
- The editor canvas never runs `frontend.js` — it shows slides stacked, not sliding. Don't use the editor screenshot as proof of carousel *behavior* (that's `slider-carousel.md`'s job); it's only proof of *authoring*.
- This is the one journey in the map that mutates real, previously-published content. If a run is interrupted before the restore step, the next run must detect and fix the leftover change before doing anything else — compare current `post_content` against the known-good baseline first.
- `diamondback`'s password was deliberately changed (see `../SKILL.md` Drive) so this journey could log in. Don't change it again without reason — other verification runs depend on the password staying `Verify-local-2026!`.
