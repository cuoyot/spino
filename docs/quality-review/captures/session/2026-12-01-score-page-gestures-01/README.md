# Score page gestures — 1 December 2026

Accepted owner objective: make PDF page turning easier without accidentally moving the score, enlarge both edge targets, and turn in the expected direction after a quick swipe. The shared policy also applies to MusicXML reading. Exact thresholds and physical-device feel await owner feedback.

This is **responsive Chromium browser evidence**, using disposable synthetic scores. No personal notebook, original PDF, annotation, emulator storage or saved-session record was used or changed. No APK or website was published. The Codex in-app browser preview is http://127.0.0.1:5297/, served by `scripts/review/preview-mobile-score-controls.mjs` with its synthetic practice notebook.

## Implemented behavior

- Screen-edge taps use 24% of viewport width per side, bounded to 64–220 CSS px and at most one third. Blank gutters count, including with saved zoom. Transient blue shading uses the same geometry.
- Taps tolerate 14 CSS px of drift. PDF motion requires more than 20 px. The first drag activation anchors in place, avoiding a sudden jump.
- Quick horizontal swipes of at least 48 px, within 350 ms and at least 0.35 px/ms, advance left and go back right. Direction must be predominantly horizontal. Already-panning gestures cannot turn.
- Horizontal PDF panning waits beyond the swipe window; deliberate vertical dragging remains available. Pinch zoom and the annotation tools retain their existing paths. Cancelled and multiple-pointer gestures do not turn pages.

## Verification

Production build and 12 focused unit checks pass. The new browser test uses real Chromium touch input to verify drift, both swipe directions, both enlarged tap margins, cancellation, multiple fingers and deliberate enlarged-PDF panning. Existing PDF annotation/persistence, mark editing and shared PDF/MusicXML timer checks pass (11 reported checks). The PDF practice suite also passes its nine annotation/framing/control subtests and enclosing test, including saved zoom across rotation/reopening and save-error recovery.

Eight frames cover PDF and MusicXML at 390 × 844, 844 × 390, 768 × 1024 and 1024 × 768. Portrait uses light theme and landscape dark theme. The PDF is intentionally enlarged to expose accidental movement; MusicXML extends the independent fixture to ensure multiple pages on tablets.

See [verification.json](verification.json) for browser version, source/build hashes and frame states; [source.json](source.json) for the existing dirty workspace/base revision; and [task-changes.patch](task-changes.patch) for only this task's code/test changes relative to pre-task snapshots. Tests and fixture paths are recorded in those files. This is the older main checkout; integration onto current published source remains a separate release step. Existing pending changes are preserved.

Logs retain the successful build, unit, gesture and regression runs. Initial logs document test-harness corrections: default Node 20 lacked global WebSocket; direct built-module imports needed the viewer stylesheet; panning checks needed to select the available overflow axis; and the MusicXML fixture needed extra measures on tablets. Final browser verification uses Node 22. These are retained separately from the passing final run.

Reproduce the build with `npm run build`, then run `tests/score-gestures.browser.test.js` using Node 22 and `BROWSER_PATH` pointing to Chromium. Set `SCORE_GESTURE_CAPTURE_DIR` to a new dated directory to preserve this evidence.
