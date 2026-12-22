# SPino 7 update with sharing · Android candidate 173

[View all 40 responsive layouts](index.html). The gallery uses the compiled files synchronized to Android for 7.0.0 (173), based on `7a78ec8d`. The [capture metadata](capture.json) records the source hashes and fixture. This is browser evidence with a synthetic notebook. Device acceptance remains separate.

The four tiles introduce sharing, MIDI feedback, Studio and the offline journal. The 28 reading levels and direct score action remain on the cover. The 390 × 844 phone displays the four rows below the illustration. At 844 × 390, the content moves to the right of the illustration and leaves both footer actions visible. The 768 × 1024 tablet accommodates the longer Hungarian copy. All five languages, both themes, and all four sizes fit without horizontal or vertical scrolling.

The 6.3.0 upgrade test initializes the local version marker exactly as the previous stable release does. The screen appears once after the update. A previous 7.0 installation with only the original three highlights also receives the revised page once. Fresh installations skip it. The screen waits for an unfinished session to end. Both the score shortcut and feature request control work without altering the notebook. The tests use scripts in `tests/release-notice.browser.test.js` and `tests/release-notice.test.js`.

For a new run, set `SPINO_BROWSER_ROOT` to the synchronized public assets, set `BROWSER_PATH` to a test Chromium executable, and run `node scripts/review/capture-release-notice.mjs NEW-RUN-ID` with a unique, lowercase, dated run ID.
