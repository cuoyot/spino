# Phrase marks and a single Studio window

28 December 2026 · SCORE-01 and PRACTICE-05 · SPino 7.1.1-beta.2 (188), based on 14b16c84 with the local changes listed in sources.sha256. Responsive Chromium review with a synthetic notebook and PDF. Visual approval and native Android checks remain open.

[New phrase in dark mode](new-phrase-454x837.png) shows the form in place of the map. Section C has two gaps and the form offers the first, bar 7. The test checks the identity of the dialog while adding a block, editing a phrase, cancelling and saving notes. Cancel and Escape restore the original scroll position, title, placement and contents. Save shows the updated block.

[Score with metronome beats](with-beats-768x1024.png) shows adjacent phrases F1 and F2, F3 across two systems and F4 continuing on the next page. Tap Respuesta to see its own loop action followed by the section. A short label retains the phrase number. An outline follows the selected block.

| View | Page 1 | Page 2 | Tap Respuesta | Edit |
| --- | --- | --- | --- | --- |
| Phone portrait | [Score](page-1-390x844.png) | [Score](page-2-390x844.png) | [Details](phrase-390x844.png) | [Form](editor-390x844.png) |
| Phone landscape | [Score](page-1-844x390.png) | [Score](page-2-844x390.png) | [Details](phrase-844x390.png) | [Form](editor-844x390.png) |
| Tablet portrait | [Score](page-1-768x1024.png) | [Score](page-2-768x1024.png) | [Details](phrase-768x1024.png) | [Form](editor-768x1024.png) |
| Tablet landscape | [Score](page-1-1024x768.png) | [Score](page-2-1024x768.png) | [Details](phrase-1024x768.png) | [Form](editor-1024x768.png) |

Build the app and run tests/studio-phrase-labels.browser.test.js with STUDIO_LABEL_CAPTURE set to a fresh directory. The final run in labels.tap includes the extra dark-mode check. See full.tap for the browser suite and units.tap for the unit checks. Run preview.mjs from the built application root and serve dist/labels.html on a fresh local origin. Add ?new to open the form directly.
