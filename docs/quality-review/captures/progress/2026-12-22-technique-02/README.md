# Progress and Quick practice · 22 December 2026

PIANO-02, CAL-07 and PRACTICE-02. SPino 7.0.0 (167) at `8d23834f` plus the progress changes and the approved Quick practice patch. The Vite build with Node 22.23.3 produced `app-upzNhkOK.js` and `app-xPwHlqIy.css`. The interactive preview bundles the same source with an isolated notebook.

## Browser review

- [Technique](screens/tecnica.png) and [Repertoire](screens/repertorio.png) show the Spanish desktop view in Firefox. The fixture has seven pieces, 78 sessions and three events. It uses dates relative to the review day.
- The three charts opened separate three-month time details with 4 hr 48 min of reading, 4 hr 23 min of technique and 1 hr of quick practice. Reading showed two independent passes at level 3. The technique comparison used matching C major MIDI attempts at 72 bpm. Quick practice history used its own label.
- Opening the piano lesson from Repertoire and selecting Close returned to the list. The event control showed the word alone.
- With the piano patch applied, closing the stop dialog preserved the score. Six correct taps gave [958 points](screens/resultado.png) including a 358 point bonus. Close was the only action to leave the result. All 37 local piano samples matched the bundled files byte for byte.
- [Technique layouts](screens/tecnica-formatos.png) and [Repertoire layouts](screens/repertorio-formatos.png) show static component markup in Firefox frames at 820 × 1180, 390 × 844, 1180 × 820 and 844 × 390. The landscape phone scrolls vertically.

## Checks and limits

190 focused Node tests passed for progress, calendar, reading, quick practice, scoring and timing. The approved patch passed a reverse applicability check on the integrated tree. The macOS sandbox blocked the automated Chromium process at startup. The Firefox interactions were manual. Check the first sound, repeated taps, cursor timing, MIDI and touch targets on Android before native acceptance. No native package was built.

## Reproduce

From the repository root, set `REVIEW_DIR` to an empty review directory and run the following with Node 22 and port 5527 free.

```sh
node docs/quality-review/captures/progress/2026-12-22-repertoire-01/preview.mjs "$REVIEW_DIR/index.html" ../2026-12-22-technique-02/fixture.mjs
node docs/quality-review/captures/progress/2026-12-22-technique-02/serve.mjs "$REVIEW_DIR"
```

Open [Technique](http://127.0.0.1:5527/?section=technique), [Repertoire](http://127.0.0.1:5527/) or [the layout comparison](http://127.0.0.1:5527/layouts.html?section=technique). Reloading resets the synthetic notebook.
