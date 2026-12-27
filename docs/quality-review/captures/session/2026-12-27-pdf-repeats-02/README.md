# Printed repeats in Tempo and Studio

27 December 2026 · SCORE-01 and PRACTICE-05 · SPino 7.1.1-beta.1 (187) · Responsive Chromium

The [historical check](../2026-12-27-pdf-repeats-01/check.mjs) opened a disposable notebook with the 1867 Nohl print of *Für Elise* (WoO 59, Stuttgart, J. G. Cotta, pp. 28–33). It verified both returns using the actual PDF renderer and metronome at 240 eighth notes per minute. The [observed sequence](results.json) lists the Studio numbers and the displayed bar, ending and beat for each step up to the start of bar 23.

The opening pickup uses beat 3. The first ending of bar 8 takes beats 1 and 2, followed by the pickup. The second pass goes from 7 to the full second ending of 8. The next repeat crosses the page break from 22 back to 9, then reaches 23 through the second ending of 22. One bar number covers both printed cells in each pair. The browser check stops at 23. Faint or cropped staves, including the first system on page six, can still affect later detection.

| Surface | Phone portrait | Phone landscape | Tablet portrait | Tablet landscape |
| --- | --- | --- | --- | --- |
| Studio | [390](studio-390x844.png) | [844](studio-844x390.png) | [768](studio-768x1024.png) | [1024](studio-1024x768.png) |
| Metronome | [390](tempo-390x844.png) | [844](tempo-844x390.png) | [768](tempo-768x1024.png) | [1024](tempo-1024x768.png) |

[Run 01](../2026-12-27-pdf-repeats-01/studio-768x1024.png) exposed labels bunched to the left. Run 02 aligns labels to the displayed crop. See the [source hashes](source.sha256). To repeat the check from the built project, set BROWSER_PATH to Chromium, PDF_TEMPO_SCORE to the same print and PDF_PULSE_CAPTURE to a fresh folder. Run Node 22 with --test --test-force-exit and the linked script. Physical touch and timing remain open.
