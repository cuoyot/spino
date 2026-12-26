# PDF pulse geometry · 26 December 2026

The scanner matched the reference staff positions and interior barlines on 66 pages from 15 public-domain Mutopia editions. All 15 opening meters matched a visual reading of the printed signs, including common and cut time.

| Material | Pages | Systems | Interior barlines matched | Printed intervals |
| --- | ---: | ---: | ---: | ---: |
| Two solo cello suites | 15 | 176 | 560 / 560 | 736 |
| Thirteen paired-staff editions | 51 | 246 | 538 / 538 | 784 |
| Total | 66 | 422 | 1,098 / 1,098 | 1,520 |

Five first pages were each rotated by 0.5° and 1.3° with bicubic resampling and a 0.35 px Gaussian blur. All ten retained the original system counts, interval counts and opening meters. The [first run](before-fringe-filter.json) missed cut time on BWV 1010 at 0.5°. Short remnants of staff lines joined the sign to the key signature. Filtering long, dense runs next to staff lines recovered that sign. All other meter candidates stayed unchanged across the 66 originals and ten variants.

## What was checked

Poppler rendered each page at 1,660 px wide. The scanner ran in Node on grayscale pixels below 180. An independent row projection grouped five long lines and checked staff tops within 2 px. For the cello editions, the reference used vertical vector strokes from the PDF content streams. For paired staves it used columns with over 95% ink from the top of the upper staff through the bottom of the lower one. Double strokes within 20 px counted once. We compared the ordered interior barlines within 8 px and excluded both outer edges.

Each printed interval runs between adjacent boundaries, including pickups and incomplete measures. These checks cover geometric alignment and opening meters. See the [separate visual check of main-beat placement](beats.md) for ten complete bars. Later meter changes, playback latency, photographs and native devices remain outside this check. The detector was tuned on this material, so the counts describe this sample only.

## Reproduce

[scores.json](scores.json) pins the public catalogue and PDF URLs, filenames, edition sources, SHA-256 digests and expected opening meters. [results.json](results.json) records per-score counts, the ten rotation checks, failures and hashes of the scanner source. This run used Node 20.20.2, Python 3.9.6, NumPy 1.24.2, Pillow 9.4.0 and Poppler 26.11.0.

Place the pinned PDFs under their manifest filenames in a local directory. From this folder, run the following command with that directory as the argument.

```sh
python3 check.py "$SCORE_DIRECTORY"
```

The script verifies the hashes, renders in memory and prints JSON. It exits with status 1 when a check fails. The vector parser is specific to the two pinned cello editions.
