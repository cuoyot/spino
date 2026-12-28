# Focus a section or a phrase

28 December 2026 · SCORE-01 and PRACTICE-05 · SPino 7.1.1-beta.2 (188), based on 458e3768 plus the changes in sources.sha256. Responsive Chromium review with the synthetic notebook and PDF in this directory. Native touch and visual acceptance remain open.

The solid part of a label selects its section. The pale part selects its phrase. The current target has an outline, and the details offer its loop first. Closing the details leaves that block in focus. The map also keeps all the child phrases at full contrast for a selected section.

| View | Studio map | Respuesta, bar 2 | Enlace after the page turn |
| --- | --- | --- | --- |
| Phone portrait | [Map](map-390x844.png) | [Focus](focus-390x844.png) | [Page 2](page-2-390x844.png) |
| Phone landscape | [Map](map-844x390.png) | [Focus](focus-844x390.png) | [Page 2](page-2-844x390.png) |
| Tablet portrait | [Map](map-768x1024.png) | [Focus](focus-768x1024.png) | [Page 2](page-2-768x1024.png) |
| Tablet landscape | [Map](map-1024x768.png) | [Focus](focus-1024x768.png) | [Page 2](page-2-1024x768.png) |

Compare [all of section C on page 1](with-beats-768x1024.png), [Desarrollo across two systems](focus-development-1024x768.png), [the start of Enlace](focus-bridge-1024x768.png), [section D](focus-section-1024x768.png) and [a page outside section D](off-page-1024x768.png). The white layer has 40% opacity outside the selected bars. It ignores pointer input. Hiding Studio restores the original contrast. A single manual start without mapped bar boundaries cannot define a full area.

After building, run tests/studio-phrase-labels.browser.test.js with STUDIO_LABEL_CAPTURE set to a fresh directory. Run preview.mjs from the built application root and serve dist/labels.html?focus on a fresh local origin. See build.log, units.tap and full.tap for build details, range tests, loop playback and the browser suite.
