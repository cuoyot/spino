# SPino 7 practice notebook · 22 December 2026

[Compare the 40 update views](index.html) · [Capture manifest](capture.json) · [Previous review](../2026-12-22-update-7-01/README.md)

Miguel asked for a practice notebook that introduces session planning, tracking and score reading. The 28 levels describe difficulty. The heading now highlights the piano in each of the five languages. Spanish uses “Lectura de partituras” on reading screens and in Progress. **Practise sight-reading** opens a score. **Skip** returns to Today. The MIDI, Studio and journal illustrations are unchanged.

## Responsive browser evidence

The base is SPino 7.0.0, commit `8d23834f` plus local work on `codex/update-review-7`. The app version and Android packages are unchanged. The production web build used Node 22.24.0, Vite 8.3.1 and entry `app-Clg-rL6Y.js`. An isolated Chromium headless shell used disposable notebooks with the previous installation series set to 6.3. The manifest includes source and build hashes.

The introduction fits the first view on phones and tablets in both orientations, in light and dark themes. The Spanish portrait view keeps the reading button above the piano keys. Phone landscape places the three feature illustrations alongside the cover. The [small portrait](es-320x568.png) and [small landscape](es-568x320.png) views also keep Skip and the actions visible. [Measurements](dimensions.csv) cover ten dimensions per language with no horizontal or vertical dialog overflow.

[Profile → Welcome](welcome/390x844.png) also describes reading as practice. It remains optional and opens from Profile. The Spanish layout was captured at six sizes, including [narrow phones](welcome/320x568.png), [landscape phones](welcome/844x390.png) and [landscape tablets](welcome/1180x820.png).

The 27 focused checks passed. They cover the notice, the existing notebook, Welcome, the developer journal, feature requests, the reading level index and labels in Progress. A separate seven reading settings tests passed, including returning to the same score and tempo after pausing. The settings suite recorded 225 measurements with no issues.

This evidence covers the local browser build. Native presentation, physical input and owner acceptance remain open.

## Reproduce

Use the installed dependencies and a fresh output directory for the preview. Set `BROWSER_PATH` to an isolated Chromium test executable. The preview URL starts a synthetic Spanish upgrade on an unused browser origin. Choose another unused port if necessary.

```sh
export SPINO_BROWSER_ROOT=artifacts/update-review-replay/dist
npm run build -- --outDir "$SPINO_BROWSER_ROOT"
node --test --test-concurrency=2 --test-force-exit \
  tests/release-notice.test.js tests/release-notice.browser.test.js \
  tests/reading-progress.test.js tests/feature-request.test.js tests/welcome.browser.test.js \
  tests/beta-experience.browser.test.js tests/developer-journal.test.js \
  tests/developer-journal.browser.test.js tests/reading-levels.browser.test.js
node --test --test-force-exit tests/reading-settings.browser.test.js
node scripts/review/capture-release-notice.mjs YYYY-MM-DD-update-7-NN
PORT=5501 node scripts/review/preview-release-notice.mjs
```
