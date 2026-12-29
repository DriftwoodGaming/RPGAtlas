# RPGAtlas AI Contribution Memory

## Desktop App Only

The desktop app (`RPGAtlas-Desktop.exe`, Tauri) is the one supported way to run RPGAtlas. Decided by the
project owner on December 24, 2026: people expect to start an `.exe` and work in a local project folder.

- Do not support, document, or design for running the **editor** in a web browser. The pages still load in
  plain Chromium only so the automated tests can drive them.
- If something slows down or limits the desktop app only so that it can also work in a browser, remove it.
- **Keep the desktop app up to date.** Any change to what the app ships (`src/`, `js/`, `css/`, `img/`,
  `index.html`, `play.html`, `src-tauri/`) ends with `npm run package:exe`, a check of the real exe, and the
  new `RPGAtlas-Desktop.exe` in the same pull request.
- This is about the editor. Finished games may still be exported as web pages, and online play still works.

## Performance Rules

Typing, painting and scrolling must stay smooth on big projects.

- `touch()` means "the project changed": it queues a save and marks every live view out of date. A dialog
  that edits a copy until OK passes `draft: true` to `modal()`, and its fields then stay quiet.
- Code that runs on every key press must not rebuild a list, the map, or the 3D scene. Update the one row
  that changed.
- Live views rest while a dialog covers them (`modalOpen()`), and rebuild only when something they draw has
  changed. If the renderer starts reading another map field, add it to `lookOf()` in
  `src/editor/map-editor/hd-scene.ts`, or to `sourcesOf()` in `ground-picture.ts` beside it if it is a list
  with a value per tile.
- Painted tiles are patched, never redrawn with the whole map. `updateTiles()` in
  `src/renderer/three-renderer.ts` must leave the scene exactly as `setMap()` would.
- `tests-e2e/typing-perf.spec.mjs` and `tests-e2e/stroke-release.spec.mjs` guard this.

## Testing Routine

Keep the wait short. Decided with the project owner on December 28, 2026.

- After a change, run the quick checks (`npm test`, `npm run test:unit`, `npm run typecheck`,
  `npm run lint`) and only the Playwright specs for the parts you touched.
- Do not run the whole Playwright set locally. GitHub runs it on the pull request, split over eight machines.
- Merge only when that run is green and the pull request is up to date with `main`, because the browser tests
  are not repeated after a merge.

## Patch Notes Requirement

Every AI-assisted feature addition or substantial project change must include a short, descriptive
entry in `js/patch-notes.js`.

- Prepend the new entry to the top of the `PATCH_NOTES` array so the newest update appears first.
- Never overwrite, remove, reorder, or summarize away previous patch notes.
- Include the date, a concise title, a one-sentence summary, and a short list of notable user-facing
  additions or changes.
- Keep entries easily digestible. Name new commands, buttons, tools, or major behaviors explicitly.
- Small bug fixes, formatting-only edits, and internal maintenance do not require an entry unless
  they materially affect users.
