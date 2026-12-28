# Studio block details and rests

28 December 2026 · SCORE-01 and PRACTICE-05 · Browser review based on 9e359d60 with the changes listed in sources.sha256. The two test notebooks and PDFs here are synthetic. These are responsive Chromium captures. Native timing and touch acceptance remain open.

| View | Section | Phrase | Studio | Metronome | Rest |
| --- | --- | --- | --- | --- | --- |
| Phone portrait | [Section](labels/section-390x844.png) | [Phrase](labels/phrase-390x844.png) | [Details](studio-390x844.png) | [Settings](metronome-390x844.png) | [Countdown](rest-390x844.png) |
| Phone landscape | [Section](labels/section-844x390.png) | [Phrase](labels/phrase-844x390.png) | [Details](studio-844x390.png) | [Settings](metronome-844x390.png) | [Countdown](rest-844x390.png) |
| Tablet portrait | [Section](labels/section-768x1024.png) | [Phrase](labels/phrase-768x1024.png) | [Details](studio-768x1024.png) | [Settings](metronome-768x1024.png) | [Countdown](rest-768x1024.png) |
| Tablet landscape | [Section](labels/section-1024x768.png) | [Phrase](labels/phrase-1024x768.png) | [Details](studio-1024x768.png) | [Settings](metronome-1024x768.png) | [Countdown](rest-1024x768.png) |

The two halves of one marker open different cards. Tapping the backdrop keeps the same bars in focus. A drag and an outside tap during an edit preserve the dialog and its draft. Only the active loop offers Exit loop.

The timed test ran a full 10-second rest across a page turn. The section was then set to 15 seconds and the phrase to 5. Tapping a rest skipped to the four beats. Stopping cancelled the remaining timer. Setting zero kept only the count-in. The regular bar loop was tested separately. The test browser used muted output.

Run tests/studio-loop.browser.test.js and tests/studio-phrase-labels.browser.test.js with STUDIO_LOOP_CAPTURE and STUDIO_LABEL_CAPTURE set to fresh folders. See rest.tap, full.tap, units.tap and build.log. After building, run preview.mjs from the project root and serve dist/rest.html on a new local origin. Use ?section or ?loop to open the corresponding view.
