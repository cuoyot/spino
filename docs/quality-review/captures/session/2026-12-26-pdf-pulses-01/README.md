# PDF metronome · 26 December 2026

SCORE-01 and PRACTICE-05 · Browser review of the shared PDF reader. The visual design is proposed. Speaker latency, owner review and physical-device acceptance remain open.

## What was measured

- [Fifteen public-domain editions](geometry/scores.json) cover two solo cello suites and thirteen piano or paired-staff editions. The [geometric comparison](geometry/README.md) matched 422 systems, 1,098 interior boundaries, 1,520 printed intervals and all 15 opening signs. Ten simulated scans retained the opening meter and interval counts after a fix for staff fragments.
- [Browser scan](browser/corpus.json) ran the actual PDF.js renderer and worker on all 66 pages. The viewer drew 4,662 main beats. All rectangles had positive area and stayed inside the page. These are counts of predictions.
- [Manual spot check](geometry/beats.md) counted 28 beat anchors in ten full measures, including cut time and compound meter. The first run missed one position. Using multi-beat beam groups corrected the third beat of the BWV 512 sample. Tuning and validation used the same examples. There is no independent estimate of note-level accuracy.
- An additional private four-page piano PDF yielded 44 measures. Touch playback at 48 BPM with eight clicks per beat followed two short 2/4 bars back into 4/4. Each loop returned to its first beat. The score and captures remain outside this repository.
- The [synthetic PDF](browser/rhythm.pdf) tests different bar widths, paired and single staves, an empty page, page turns, timing and failed-save recovery. At 320, 390, 768, 844 and 1,024 CSS pixels the controls stayed inside the viewport. The browser test changed one bar to 3/4, moved its first beat, reopened the view, simulated storage failure and reset the correction. No annotation writes occurred. A separate end-to-end check imported the drill through Repertoire, changed its first bar to 2/4, nudged one beat and verified both changes after a page reload in a disposable notebook.

## Review

[Phone controls](browser/controls-390x844.png) · [phone correction](browser/adjust-phone.png) · [tablet correction](browser/adjust-bar.png) · [phone landscape](browser/playing-844x390.png) · [tablet portrait](browser/playing-768x1024.png) · [tablet landscape](browser/playing-1024x768.png) · [single staff](browser/single-staff.png)

The leading edge follows the first event of each beat. A staff-relative gap separates the strips. The guide estimates timing where a sustained note has no new attack. It can misread pickups, missing bars, tuplets, irregular notation or poor scans. Edits affect individual beat positions and meter inside detected measures. They cannot add or remove a barline.

## Reproduce

From the repository root, build with Node 22 and run the test below with the standard browser test environment. Set PDF_PULSE_CAPTURE to an empty capture folder. Use the independent [geometry instructions](geometry/README.md) and [alignment instructions](geometry/beats.md) for the public PDFs.

```sh
npm run build
node --test --test-force-exit tests/pdf*.test.js tests/metronome.test.js tests/score-gestures*.test.js tests/musicxml-pdf.browser.test.js tests/work-pdf.browser.test.js
```

The review harness opens a file from a local chooser or the synthetic drill. Copy review.html, review.js and demo.config.js to an isolated build root, build with Vite using demo.config.js, then copy public/pdfjs and browser/rhythm.pdf to preview/. The harness keeps corrections in memory. In the app, the score view is persisted in the notebook.
