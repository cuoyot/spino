# Loop a Studio block · responsive browser review

28 December 2026 · PRACTICE-05, SCORE-01 and CLOUD-01 · SPino 7.1.1-beta.2 (188), local changes based on 4af50d5e. See build.log and sources.sha256. All fixtures were created for this review.

Select Page turn in Studio and choose Loop block. Play counts in once. Bar 8 on page one leads to bar 9 on page two and returns to bar 8. The guide stays inside the selected range. A paused practice can start after the count. Exit loop restores the PDF tempo and landscape crops. The Coda fixture intentionally lacks map coverage and cannot start playback.

The test used 140 BPM on the PDF, changed the loop to 120 during playback, and retained 90 on a second block. Cancelling during the count, opening a block, editing a stopped tempo and viewing the details did not save practice. The first block reopened at 120 in a new timed session. The notebook and study.pdf fixtures show the initial state. The browser preview seeds the practiced 120 on the first block and leaves the PDF at its printed 136 to show both defaults.

| View | Studio details | Practice menu | Metronome |
| --- | --- | --- | --- |
| Phone portrait | [Details](studio-390x844.png) | [Menu](sheet-390x844.png) | [Loop](metronome-390x844.png) |
| Phone landscape | [Details](studio-844x390.png) | [Menu](sheet-844x390.png) | [Loop](metronome-844x390.png) |
| Tablet portrait | [Details](studio-768x1024.png) | [Menu](sheet-768x1024.png) | [Loop](metronome-768x1024.png) |
| Tablet landscape | [Details](studio-1024x768.png) | [Menu](sheet-1024x768.png) | [Loop](metronome-1024x768.png) |

Run tests/studio-loop.browser.test.js with STUDIO_LOOP_CAPTURE pointing at a new directory after building. To review interactively, run preview.mjs from the built application root and serve dist/studio.html on a fresh local origin. Add ?loop to open the block or ?pdf to open the PDF.

Unit and browser logs cover route selection, last played tempo, JSON and ZIP restore, simulated Drive sync in both directions, toolbar controls, editing and recording. No personal profiles or installed notebooks were used. Native Android audio timing, a real Drive account and owner acceptance remain open.

A separate broad catalogue check in tests/library.browser.test.js expects 1591 entries with the optional collection enabled. Both the unmodified base and the local build return 1613. A temporary check using that count also reached the mode chooser in both builds while the test waited for the preparation form. Catalogue data and this unrelated test remain unchanged.
