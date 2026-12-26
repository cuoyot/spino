# Main-beat alignment · 26 December 2026

**All 28 marked beats in ten bars are within 7 px of the printed event after tuning.** The first pass hit 27 of 28. In BWV 512 the third pulse landed 27.3 px early, on the preceding subdivision. Using subdivisions inside a regular multi-beat beam corrected that placement. This sample includes the example that informed the change.

I visually counted one complete bar on the first system of each of ten public scores. I marked the horizontal center of the event starting each main beat on a 1,660 px wide render without the pulse overlay. I used the main event for ornaments and the aligned attack in the other hand when a rest coincided with it. The printed interval number counts from the left, including pickups. Compound 6/8 has two main beats here, as does cut time.

| Score ID | Interval | Meter | Marked x (px) | Predicted x (px) | Matched |
| --- | ---: | --- | --- | --- | ---: |
| BWV-117a | 1 | 3/4 | 345, 490, 621 | 344.6, 489.6, 620.6 | 3/3 |
| BWV-510 | 2 | 2/2 | 446, 518 | 446.3, 516.7 | 2/2 |
| BWV-512 | 2 | 4/4 | 406, 485, 572, 640 | 405.6, 484.6, 571.6, 639.6 | 4/4 |
| bwv1010 | 1 | 2/2 | 372, 520 | 371.6, 519.6 | 2/2 |
| cellosuite3 | 1 | 3/4 | 326, 454, 601 | 325.6, 453.6, 601.4 | 3/3 |
| chopin-op-10-09-wfi | 1 | 6/8 | 372, 569 | 372.7, 569.3 | 2/2 |
| TroisNouvellesEtudes_Chopin_n1 | 1 | 2/2 | 381, 478 | 380.5, 478.4 | 2/2 |
| 10-02-i | 1 | 4/4 | 320, 498, 649, 821 | 320.7, 498.3, 649.7, 820.3 | 4/4 |
| chp-10-05 | 1 | 2/4 | 409, 601 | 408.6, 600.6 | 2/2 |
| KV309_1 | 3 | 4/4 | 838, 927, 1029, 1118 | 837.6, 927.3, 1029.3, 1118.3 | 4/4 |

Run `node beats.mjs "$SCORE_DIRECTORY"` in this folder with the [pinned PDFs](scores.json). [The check](beats.mjs) renders with Poppler and compares the unedited automatic `mapPulsePage` anchor x values in beat order, before rounding. It requires the correct detected meter and beat count. The 7 px allowance is about half the distance between staff lines. The scanner hashes are in [results.json](results.json). The SHA-256 of `pdf-pulse-map.js` was `b3c8552a18d628ad8f80b6358c5bb855732486188b19a39684433acac8424af7`.

These are selected, visually countable examples. They do not measure performance across the full corpus, audio timing or native rendering.
