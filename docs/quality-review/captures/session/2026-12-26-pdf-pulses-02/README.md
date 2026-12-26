# PDF metronome in the floating toolbar · 26 December 2026

Responsive browser review of SCORE-01, PRACTICE-05 and shared C-SCORE. The local Vite production build used v7.0.1-beta.7 plus the toolbar changes in [these sources](source.sha256). The [synthetic PDF](rhythm.pdf) and disposable notebooks keep this review separate from personal scores. The [first run](../2026-12-26-pdf-pulses-01/README.md) retains the detection and beat-placement evidence.

The metronome button shows the current tempo when beats are visible. Play sits alongside it. In practice with recording available, the gaps between Metronome, Play and Record measure 4 CSS px at [320 × 568](record-320x568.png) and 6 CSS px at [360 × 740](record-360x740.png). Compare the standalone reader at [320 × 568](reader-320x568.png) and [360 × 740](reader-360x740.png). At the smallest size the open menu covers most of the score. Closing the menu leaves the beat guide visible.

| Viewport | Standalone | Practice | Practice with Record | Playing |
| --- | --- | --- | --- | --- |
| Phone portrait | [390 × 844](reader-390x844.png) | [Menu](controls-390x844.png) | [Menu](record-390x844.png) | [Loop](playing-390x844.png) |
| Phone landscape | [844 × 390](reader-844x390.png) | [Menu](controls-844x390.png) | [Menu](record-844x390.png) | [Loop](playing-844x390.png) |
| Tablet portrait | [768 × 1024](reader-768x1024.png) | [Menu](controls-768x1024.png) | [Menu](record-768x1024.png) | [Loop](playing-768x1024.png) |
| Tablet landscape | [1024 × 768](reader-1024x768.png) | [Menu](controls-1024x768.png) | [Menu](record-1024x768.png) | [Loop](playing-1024x768.png) |

The open menu follows the dragged toolbar in the [reader](reader-dragged.png) and [practice](record-dragged.png). Escape closes the menu and keeps the PDF open. Minimizing the practice toolbar closes the menu while the metronome keeps playing. The browser check also covered [phone correction](adjust-phone.png), [bar adjustment](adjust-bar.png), a turn to a [single staff](single-staff.png), pausing practice and reopening saved beat edits.

All five tests in `tests/pdf-pulses.browser.test.js` and `tests/flexible-practice.browser.test.js` passed together on this build. The Record button was present for layout checks. Recording quality and device audio latency remain unverified. Next, review the spacing with Miguel and check touch interaction and timing on a physical phone and tablet.
