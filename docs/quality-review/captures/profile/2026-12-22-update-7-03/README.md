# SPino 7 update with annotated score · 22 December 2026

[Spanish at the supplied aspect ratio](es-1024x500.png) · [40 browser views](index.html) · [Measurements](dimensions.csv) · [Build and capture manifest](capture.json)

Miguel supplied the new “Tu cuaderno de piano” artwork. The four messages in the preceding practice notebook review already matched the release copy in all five languages. This revision shows the annotated score inside a tablet, adds the gold SPino 7 heading and keeps the interactive Skip, practice, rating and feature actions. The tablet is illustrative. Its marks and paused timer are separate from practice state. The original score comes from the bundled public-domain Mutopia 2017/01/19-75 preview, typeset by Allen Garvin. The marks and frame follow the SPino 7 website and Play artwork at `1741c5f4`.

The review uses SPino 7.0.0 app source `8d23834f` plus local work on `codex/update-review-7`. Node 22 built `app-WxfhVzWa.js` with Vite 8.3.1. A disposable browser notebook simulated an upgrade from 6.3. The light and dark captures cover English, Spanish, Catalan, German and Hungarian on phones and tablets in both orientations. The Spanish [small phone](es-320x568.png) and [short landscape](es-568x320.png) are included separately.

The 100 layout checks across 20 viewport sizes and five languages found no dialog overflow or overlap between the tablet, title, copy and practice action. All 27 focused checks passed, including returning to Today, leaving reading without creating a practice, first launch, deferred display, the offline journal and the optional feedback actions. The local preview also returned to Today on Escape and replayed the update on reload. Visual approval and native-device acceptance remain open. No signed package was changed.

## Reproduce

Use the app checkout with Node 22 and its installed dependencies. Set `BROWSER_PATH` to an isolated Chromium test executable. The preview route accepts `?review=7&lang=es&theme=light` on a disposable origin. The app preserves its normal once-per-series acknowledgement.

```sh
export SPINO_BROWSER_ROOT=artifacts/update-review-replay/dist
npm run build -- --outDir "$SPINO_BROWSER_ROOT"
node --test --test-concurrency=2 --test-force-exit \
  tests/release-notice.test.js tests/release-notice.browser.test.js \
  tests/reading-progress.test.js tests/feature-request.test.js tests/welcome.browser.test.js \
  tests/beta-experience.browser.test.js tests/developer-journal.test.js \
  tests/developer-journal.browser.test.js tests/reading-levels.browser.test.js
node scripts/review/capture-release-notice.mjs YYYY-MM-DD-update-7-NN
node scripts/review/preview-release-notice.mjs
```
