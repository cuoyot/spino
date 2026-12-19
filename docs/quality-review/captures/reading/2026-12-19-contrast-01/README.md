# Reading contrast · 19 December 2026

The owner requested better contrast and no ivory backgrounds. The exact palette is a local proposal. [Fixture and asset hashes](fixture.json) identify this checkout. Only the integrated reading tree contains the named melody. Both trees use the same dark score colors.

## Responsive browser evidence

The integrated reading production bundle (app-CI9sBULn.js, path-Bq_4QxdL.js) ran in the in-app browser on a separate local origin. After Today loaded, the review opened the reading path in Spanish with the synthetic block in the fixture, empty session history and in-memory callbacks. Reproduce in the integrated tree with the level 5 guided melody “Estrellita, ¿dónde estás?”, acoustic piano and key-point hints at 60 bpm. The preview switch changes the resolved theme on the open score without modifying preferences.

| Viewport | Available and rendered scroll width | Visible / total height |
| --- | ---: | ---: |
| 390 × 844 | 353 | 542 / 1210 |
| 844 × 390 | 807 | 260 / 518 |
| 768 × 1024 | 709 | 675 / 675 |
| 1180 × 820 | 1103 | 576 / 605 |
| 1150 × 1314 | 1073 | 965 / 965 |

All dimensions are CSS pixels. Both themes returned identical viewport and scroll dimensions. Reserving space for the desktop scrollbar removed 15 px of horizontal overflow at 390 px. Taller scores still scroll vertically. At 1150 × 1314 the SVG remained 989.36 × 604.80 in both themes. Key points, names, beats, intervals and no markings retained the same SVG dimensions at 768 × 1024.

Dark note ink on the score measures 15.89 to 1 and staff lines measure 5.86 to 1. Cyan on the focused note background measures 6.85 to 1. Light paper is #ffffff with black notation. Tempo button contrast measures 8.40 to 1 in Dark and 4.86 to 1 in Light. The generator and scale dialog were reviewed separately, including the dark Close button. Today, Practice, the level map and the setup preview were inspected during the review.

## Scope and next checks

The integrated branch passed 102 focused Node checks. The guided first-use branch passed 77 focused Node checks and five simulated introduction checks. These sets overlap. The separate headless browser runner could not start reliably under macOS process restrictions. The responsive observations above were collected interactively. The first-use layout, device theme switching on hardware and owner acceptance remain open. No personal notebook or release package was used.
