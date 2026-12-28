# Rectangular beats in practice

28 December 2026 · PRACTICE-02–05 and C-SCORE · SPino 7.1.1-beta.3 (189) based on e03d8927 with the [local source changes](sources.sha256). Responsive Chromium 145.0.7632.6, Node 22.24.0, fresh synthetic notebooks and the Spanish interface. Physical tablet timing, touch and owner review remain open.

## Layout and observations

| Device | Technique in A natural minor | Guided reading |
| --- | --- | --- |
| Phone portrait | [390 × 844](final/technique-390x844.png) | [390 × 844](final/reading-390x844.png) |
| Phone landscape | [844 × 390](final/technique-844x390.png) | [844 × 390](final/reading-844x390.png) |
| Tablet portrait | [768 × 1024](final/technique-768x1024.png) | [768 × 1024](final/reading-768x1024.png) |
| Tablet landscape | [1024 × 768](final/technique-1024x768.png) | [1024 × 768](final/reading-1024x768.png) |

In the right-hand exercise at 60 BPM, the first A has room for its ledger line. The second beat turns orange directly under the blue note ring. With [both hands](final/both-hands-1024x768.png) the two rings share a rectangle between staves. The [first Hanon layout](warmup-768x1024.png) crowded finger numbers from adjacent systems. Giving the numbers more space reduced this page from three systems to two. See the [revised tablet](final/warmup-768x1024.png) and [landscape phone](final/warmup-844x390.png).

The [timed keyboard](final/mobile-844x390.png) shows an unanswered first note. In self-paced [portrait](final/self-paced-390x844.png) and [landscape](final/self-paced-844x390.png), one correct key press moves the marker to the second note. All 14 final captures place the marker inside the score, centered within two CSS pixels of the second cell, with no horizontal document overflow. Each adjacent JSON file records the geometry, build hash and PNG hash. The initial images and measurements remain in this folder. The final set is in `final/`.

## Functional checks

The [production web build](final/build.log) passed [193 focused unit checks](final/units.tap) and [49 browser checks](final/browser.tap). At 60 BPM the first beat waited for the count-in. The rectangle kept step across two beats while the app's animation callbacks were held. Pausing froze it and changing tempo restarted it at the correct position. These checks cover delayed frames, page and system changes, scrolling, MIDI grading, guided reading, independent checks, the PDF metronome and free practice. They do not measure speaker latency on a physical device.

The separate [Hanon rerun](final/hanon.tap) isolates all twelve exercise and rhythm combinations to prevent a pending save from changing the next synthetic notebook. It checks at least three CSS pixels of clearance between adjacent rows of finger labels. The [14 capture checks](final/capture.tap) measure layout separately.

Four additional historical cases in landscape-keyboard, self-paced and warmup still select the retired Reading preparation button. Each also failed before reaching the score on an unmodified build of e03d8927. These cases are excluded from the passing totals. Current coverage uses the reading path, Quick practice, Technique and its optional Hanon block.

## Reproduction

Build the app and point `SPINO_BROWSER_ROOT` at its compiled output. From the project root run `node --test docs/quality-review/captures/generated-practice/2026-12-28-beat-guide-01/capture.mjs` with `SPINO_BEAT_EVIDENCE` set to a fresh directory. The [capture fixture](capture.mjs) opens a new browser profile per case. The [interactive preview](preview.mjs) writes pulsos.html beside index.html and starts a separate synthetic session on every visit. Serve it on a local origin and press Play.
