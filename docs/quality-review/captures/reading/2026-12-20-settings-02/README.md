# Reading settings and session return · 20 December 2026

PRACTICE-02/04. Local revision based on Android 163, source 6046e3d1. Miguel rejected the stretched tempo row and reported an empty screen after choosing Session. The previous standalone fixture closed its dialog onto a restart button. The app already routes to the session overview. Only the complete app is suitable for checking this action.

## Reproduce

Run `npm run build` then `npm run dev -- --host 127.0.0.1 --port 5499 --strictPort`. Open the [review](index.html) on that server and select **Check layouts**. The frame uses the built index and its JS and CSS under /dist/, temporary preferences and a unique disposable IndexedDB notebook. It enters through Practice. Rebuild after changing source. Use the root URL for interactive feedback.

The automatic equivalent is `node --test tests/reading-settings.browser.test.js` after building. Set `SPINO_SETTINGS_EVIDENCE` to a new directory for screenshots and per-language measurements. Select a test Chromium executable with `BROWSER_PATH` when needed. The runner must fail if the browser cannot start. A pass never substitutes for inspecting the open forms and score together.

## Responsive browser evidence

The original in-memory exercise fixture reproduced the spread controls on 163 before the patch. All 225 cases exceeded the allowed distance on at least one side. After the patch, the built application passed the shared checks for 15 viewport and sidebar configurations, three levels (1, 3 and 18), and five languages (es, ca, de, en and hu). Level 3 used light mode and the others dark. These are geometry checks, not 225 human assessments. Tests include 44 px tap targets, no overlap, readable selected titles, aligned groups, bounded panel height and visible score space on tablets.

Spanish level 1, CSS pixels. Gaps are measured between each button and the editable tempo field.

| View | Index | Original gaps | New gaps | Original height | New height |
| --- | --- | --- | --- | --- | --- |
| 390 × 844 | Closed | 59 / 32 | 6 / 6 | 487 | 487 |
| 844 × 390 | Closed | 211 / 183 | 6 / 6 | 319 | 264 |
| 768 × 1024 | Closed | 179 / 151 | 6 / 6 | 324 | 264 |
| 820 × 1180 | Closed | 196 / 168 | 6 / 6 | 319 | 264 |
| 1024 × 1366 | Closed | 264 / 236 | 6 / 6 | 264 | 208 |
| 1180 × 820 | Closed | 310 / 282 | 6 / 6 | 259 | 208 |
| 1180 × 820 | Open | 206 / 179 | 6 / 6 | 319 | 264 |
| 1366 × 1024 | Open | 255 / 227 | 6 / 6 | 264 | 208 |

Visual inspection caught truncated selected music in level 3 after the first spacing correction. Selected names now wrap over the native control. The wide form shows the tempo and finish controls in one column. The portrait layout keeps them on the same row. The compact phone layout may scroll vertically.

The built app started at 60 bpm, changed to 64, started and paused, opened the actual Session card with a block clock and paused level, then restored the same score and 64 bpm. The live preview also verified the touch keyboard and a newly generated reading at 60 bpm. A tempo change alone is a preview until playback begins.

128 non-browser tests passed. The local headless browser could not launch due to macOS process restrictions. The built-app in-browser run used the same measurement and session assertions. A separate PowerShell smoke check used a simulated failing test and confirmed that packaging stopped before Gradle. No signed release was made. Native-device, physical MIDI and owner acceptance of the new layout remain open.

Build identifiers are `path-BL5RVQa_.js` and `path-DIYjpcBJ.css` (Vite 8.3.1, Node 22.24.0).
