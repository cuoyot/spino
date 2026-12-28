# Studio passage contrast

28 December 2026 · SCORE-01 and PRACTICE-05 · Responsive Chromium review of 7.1.1-beta.4 (190), based on 53162fa3 with the local CSS change. The notebook and PDF are synthetic. Physical tablet review remains open.

Compare [40% before](loop-before.png) with [55% after](loop-after.png) at 768 × 1024. The preview applies the previous opacity only for the comparison. The same phrase spans bars 3–6 in both images. Only the surrounding score fades more. Both current labels and the beat rectangles remain clear.

The single-bar check covers [phone portrait](focus-390x844.png), [phone landscape](focus-844x390.png), [tablet portrait](focus-768x1024.png) and [tablet landscape](focus-1024x768.png). The browser test checks the overlay opacity and verifies that the overlay lets taps through. It disappears when Studio is hidden or the [selected bars are on another page](off-page-1024x768.png). The [end of page one](focus-bridge-1024x768.png) and [start of page two](page-2-768x1024.png) show the same phrase across a page turn.

See sources.sha256, build.sha256, build.log, ranges.tap and browser.tap. Reproduce the checks with the three test files in sources.sha256 and set STUDIO_LABEL_CAPTURE to a fresh directory. To compare the loop locally, point SPINO_BROWSER_ROOT at a fresh build and run preview.mjs from the project root. Serve that directory on a new local origin. Open estudio.html for the new style or estudio.html?antes for the previous setting. The page seeds an isolated demo database.
