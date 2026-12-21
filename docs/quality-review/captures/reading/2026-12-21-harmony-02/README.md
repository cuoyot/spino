# Chords and dances · 21 December 2026

Miguel accepted the page navigation and requested more advanced reading, chords, approachable dance pieces and fuller teaching. The added repertoire and progression are ready for review in a responsive browser. Native tablet, hardware MIDI and musical difficulty at a piano still need review.

## Replay

The working tree was on `codex/reading-layout-checks` over `202f7a4d8815ad4c67a200768f089ab0fd706fd2` (7.0.0-beta.7, 163). The digest from `shasum -a 256 src/reading/*.{js,css} src/companion/session-block-editor.js | shasum -a 256` was `b7e3f8290fa91809d959954369718dbe0868f3381a04eb2af228797e089c1779`. Node 22.24.0 and Vite 8.3.1 built app-BMXBGDnb.js, path-CCCBlM9G.js and path-CEywgezk.css.

Run `npm run build` and serve the working tree with Vite. [The fixture](./index.html) opens Practice in the full current build under dist. Each load uses an isolated database, in-memory preferences and no external MIDI device. The installed notebook stays untouched. Use the three selectors for visual checks and the four test buttons to replay the checks below. Measurements shows the last run. Full-window links reset to a new disposable notebook when reloaded.

| Levels | Example | Practice |
| --- | --- | --- |
| 1–20 | [Find the change of direction](./index.html?preview=first) | A new action or listening question for each existing introductory score |
| 21–22 | [Triads](./index.html?preview=triads) and [inversions](./index.html?preview=inversions) | Read the column from the bottom and find the root after the bass changes |
| 23–24 | [Faros](./index.html?preview=chords) and [broken chords](./index.html?preview=arpeggios) | Sustain, then unfold, the left-hand harmony below the melody |
| 25–26 | [Minueto del patio](./index.html?preview=minuet) and [waltz bass](./index.html?preview=bass) | Count in three, listen for a phrase ending and balance the accompaniment |
| 27–28 | [Minueto del claustro](./index.html?preview=sol) and [Vals de la bahía](./index.html?preview=waltz) | Read F sharp from the key signature in G, then follow a 32-bar waltz in C |

## Responsive browser evidence

The 168 pages contain 28 playable examples, 127 named pieces and 13 illustrated sign pages. Each added level contains one two-bar example and three original studies. The music grows from 4 to 12 bars in the chord chapters, then 8 to 24 or 32 bars in the dances.

- Check pages recorded 1,848 Spanish page observations across 11 views with zero failures. It used the score edge for each turn, including intermediate systems. The practice area fit without scrolling at 768 × 1024, 820 × 1180, 1024 × 1366, 1024 × 768, 1080 × 810 with the index, and 1180 × 820 and 1366 × 1024 with and without the index. The 390 × 844 phone fit. The 844 × 390 phone needed up to 105 px of vertical scrolling on some pages.
- Check settings passed 525 cases across 15 view configurations, five languages and levels 1, 3, 18, 21, 23, 27 and 28. In Spanish level 28, the panel measured 774 × 268 at 820 × 1180, 821 × 268 at 1180 × 820 with the index and 1114 × 214 without it. Tempo controls were 6 px apart.
- Check practice passed 21 states including guided and reduced help, self-assessment, return to a bookmarked piece, transitions 11 to 12 and 20 to 21, a triad result and turning to the end of the waltz and back.
- Check session restored the same score and changed tempo of 64 bpm after pause and Continue exercise at levels 1, 22, 23 and 28.
- The reading and gesture suites passed 112 Node tests. Backup and practice planning passed 20 more. The checks include generated studies, simultaneous attacks with simulated MIDI, progression, course order, saved records and language coverage.

The inversion lesson showed Do, Do/Mi and Do/Sol below the three columns on phone portrait and landscape. On tablet the waltz showed the score on white paper and a single Listen button beside Start reading. Its first system did not show an end-of-book notice. The index showed levels 25–28 with the last piece selected. The settings panel left the top of the score visible in portrait and landscape. This folder retains the interactive fixture and measurements for reproduction.
