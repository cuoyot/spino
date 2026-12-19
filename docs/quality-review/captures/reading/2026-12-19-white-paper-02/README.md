# White score paper · 19 December 2026

Miguel chose black notation on white paper in both themes, like PDF scores. This replaces the dark paper in the [previous review](../2026-12-19-contrast-01/README.md). The surrounding interface retains its dark palette. PDF files and user annotations were left intact.

## Responsive browser evidence

The integrated reading build ran in the in-app browser with a disposable notebook. The [fixture](fixture.json) records the source revision and asset hashes for this worktree. Only the integrated tree contains the named melody. To reproduce, open the level 5 guided version of “Estrellita, ¿dónde estás?” in Spanish with acoustic piano at 60 bpm. Switch the resolved theme with key points visible, then repeat with “Sin marcas”.

Both themes produced white paper (#ffffff), black staff lines and black music glyphs (#000000). The printed glyphs stayed black at Sol4 and Do4. Hiding hints removed the two blue labels and left the four black bar numbers. At 1150 × 1314 the score measured 989.36 × 604.80 CSS pixels.

| Viewport | Visible / total width | Visible / total height |
| --- | ---: | ---: |
| 390 × 844 | 353 / 353 | 542 / 1210 |
| 844 × 390 | 807 / 807 | 260 / 518 |
| 768 × 1024 | 709 / 709 | 675 / 675 |
| 1180 × 820 | 1103 / 1103 | 576 / 605 |
| 1150 × 1314 | 1073 / 1073 | 965 / 965 |

The measurements matched in Light and Dark. In the separate generator and C major scale views at 768 × 1024, both themes kept the same white paper and black glyphs. The scale showed blue rings around the two tonic notes. The generator retained a local reading highlight and playhead.

## Checks and next review

Both production builds compiled. The integrated tree passed 102 focused tests. The first-use tree passed 77 focused tests and five simulated introduction checks. Test sets overlap. The new engraving assertion checks that guided notes use black ink. Verify the guide styling, native theme switching and playing feedback on a phone and tablet. The first-use screen still needs a visual check.
