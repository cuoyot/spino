# SPino 7 update page · 22 December 2026

[Compare the 40 browser views](index.html) · [Capture data](capture.json)

Miguel asked for one full-screen page that shows the major changes at a glance and lets the pianist skip immediately. The current review gives the most space to the 28 sight-reading levels. Below or beside the piano, three illustrations show MIDI feedback, Studio tools for PDFs and the developer journal. The placement and **Try sight-reading** action await Miguel’s review.

## What was checked

The starting point was SPino 7.0.0, Android 167 app source at `v7.0.0-rc.3` (`8d23834f`). The browser build includes the local changes on `codex/update-review-7`. The app version and release packages are unchanged. The piano is a WebP copy of the SPino 7 Play artwork from `fcdf8f78`. The staff and feature illustrations are local SVGs.

The capture script used an empty, disposable browser notebook and set the prior installation series to 6.3. All four highlights, Skip and the actions fit without scrolling at 390 × 844, 844 × 390, 768 × 1024 and 1024 × 768 in English, Spanish, Catalan, German and Hungarian with light and dark themes. Additional browser layout checks covered narrow phones down to 320 × 568. The header stays outside the scrolling content.

All 21 focused checks passed. Skip returns to Today. Opening a score and leaving before playing preserved the notebook. The feature form returned to normal dialog dimensions, and a stub intercepted the existing store URL. The notice waited for unfinished practice, stayed dismissed on reload and left new installations alone. The 7.0 beta to stable transition retains the same installation marker. The browser preview also returned to Today on Escape.

These screenshots and functional checks cover the responsive browser build. Visual acceptance, physical devices and native system bars remain open. No Android package was produced for this review.

## Reproduce

Use Node 22 with the SPino 7 checkout and its installed dependencies. Build with `npm run build`. Run `node scripts/review/preview-release-notice.mjs` and open the printed address on an unused browser origin. Set `PORT` to choose another port if needed. The special review URL replays the upgrade each time it loads. The normal app continues to acknowledge it once.

For captures set `BROWSER_PATH` to a Chromium executable and run `node scripts/review/capture-release-notice.mjs YYYY-MM-DD-update-7-NN` with a fresh dated name. The browser harness creates an isolated profile for each run.

```sh
node --test --test-concurrency=2 --test-force-exit \
  tests/release-notice.test.js tests/release-notice.browser.test.js \
  tests/feature-request.test.js tests/welcome.browser.test.js \
  tests/beta-experience.browser.test.js tests/developer-journal.test.js \
  tests/developer-journal.browser.test.js tests/reading-levels.browser.test.js
```
