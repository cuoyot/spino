# PIANO-02 · Repertoire progress · 22 December 2026

This run uses the SPino 7.0.0 (167) source at `8d23834f` plus the local repertoire changes. The standard Vite build completed with Node 22.23.3. The final application assets are `app-DCl1NLFQ.js` and `app-CDQqbVFC.css`.

## Checked

- `fixture.mjs` builds an isolated notebook with seven pieces, 44 sessions and three events relative to the review day. The notebook includes a shared performance, a long title, a written passage and two unstarted pieces.
- `markup.json` records the generated orders, the 20 language and sort combinations, the four static frame sizes and checksums for the review files. The Spanish default markup in both review files exactly matched the application renderer. The fixture showed Balada para Adelina first by total time (16 hr 24 min), Chopin first by latest practice and Bach first by next event.
- 60 focused Node tests passed. They cover credited time in mixed sessions, session tags, weekly totals against Practice time, calendar exceptions, opening the right occurrence by ID, escaping, dates, language changes and saved records.
- Two additional localization checks failed on both the working version and the unmodified modules at the base revision. They concern the German synchronization timeout message and the calendar's Edit practice label.
- The interactive module passed a syntax check. The runtime could not serve loopback HTTP (EPERM) and the in-app browser rejects local file URLs. The frames are generated layout fixtures. No screenshot, responsive-browser pass or native acceptance is claimed.

## Reproduce

From the app root with Node 22, use a fresh, durable output directory for each review. The preview generator writes a standalone app with temporary storage, a static rendering of the Spanish list and a frame comparison. No personal notebook is loaded.

```sh
node --test tests/{agenda,event-recurrence,work-practice,interface-second-batch,progress-learning,progress-time,progress-metrics,progress-rhythm,lessons,repertoire-progress,locale,work-added-date,initial-language,practice-time,reading-progress}.test.js
node docs/quality-review/captures/progress/2026-12-22-repertoire-01/preview.mjs "$REVIEW_DIR/index.html"
```

Open `layouts.html` to compare 820 × 1180, 1180 × 820, 390 × 844 and 844 × 390. Open `index.html` for the working app. The initial static rendering uses the real piece markup in a simplified shell until the full app boots.

## Still to check

Run `tests/progress-sections.browser.test.js` with the built app and a permitted local server. Check long labels, the chart beside the duration, open help, focus after sorting and return from all three destinations in light and dark themes. Check on a portrait tablet before visual acceptance. No native package was built for this review.
