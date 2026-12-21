# Classical repertoire and phone engraving · 21 December 2026

Miguel requested accessible classical pieces in the book and more space for music on phones. The review uses responsive browser dimensions and a synthetic notebook. The choice of arrangements, musical level and physical-device readability remain open for review.

## Replay

Run `npm run build` in the working tree, serve it with Vite and open the [interactive review](./index.html). It loads the full current browser application from dist through the [disposable notebook loader](../2026-12-21-harmony-02/bundle.js). Each new preview has a temporary database and in-memory settings. Hardware MIDI is disabled in this fixture. Select a piece and a viewport, or use the following full-window review links.

| Level | Music | Phone portrait | Phone landscape |
| --- | --- | --- | --- |
| 23 | [Chopin, Op. 28 No. 4](./index.html?preview=chopin) | [Portrait](./index.html?preview=chopin&phone=portrait) | [Landscape](./index.html?preview=chopin&phone=landscape) |
| 24 | [Bach, BWV 846](./index.html?preview=bach) | [Portrait](./index.html?preview=bach&phone=portrait) | [Landscape](./index.html?preview=bach&phone=landscape) |
| 27 | [Petzold, BWV Anh. 114](./index.html?preview=petzold) | [Portrait](./index.html?preview=petzold&phone=portrait) | [Landscape](./index.html?preview=petzold&phone=landscape) |

See the [source ledger](../../../../reading-repertoire-sources.md) for editions, exact passages and editorial changes. The course now has 130 named scores, 28 short playable examples and 13 illustrated sign pages. The new arrangements are ordinary pages with a score, listening, guided reading and persistent notebook references.

## Scope of the review

The phone layout uses a smaller staff scale and a smaller clef. A scaled time signature is drawn about the middle line on the first system. Later systems reclaim its width. The vertical bar joining the two staves remains while the curly brace is omitted. The key signature and the alignment grid for the two hands remain intact. Tablet scoring keeps the full clefs, digits and brace. The breakpoint uses a short viewport side under 600 CSS px. Opening a tablet sidebar does not change it.

The original desktop-style layout on a 390 × 844 phone showed only one bar of the Bach reading and the last notes were off screen. At 844 × 390 the first Petzold system showed four bars. The first compact build (app-H_Z2nBRx.js) showed four Bach bars in portrait and six Petzold bars in landscape. The 740 × 360 simulation also revealed a 3 px horizontal overflow on six pages when the vertical scrollbar appeared. That led to a second pass on margins and the short-screen text layout.

## Source and build

The local source was based on `202f7a4d8815ad4c67a200768f089ab0fd706fd2` on `codex/reading-layout-checks`, 7.0.0-beta.7 (163). Node 22.24.0 and Vite 8.3.1 built the application. The result of `shasum -a 256 src/reading/*.{js,css} src/companion/session-block-editor.js | shasum -a 256` was `92782efa9808d2b32a98fc1dc0f7a86afdcebfa95219d18036b0fd25eb96e0d4`.

Final assets were app-Cy4KmJdH.js, path-BbPOmSVz.js and path-C22X4W9o.css. The replayable fixture above reads the current build. Use the build identifier in the toolbar to distinguish later source changes.

## Final results

- The 148 Node tests passed. These covered reading, gestures, score layout, cursor positions, playback, simulated MIDI attacks, chord spelling, the two melody strains, ties and notebook backups including the E minor session.
- Check pages passed 2,223 observations of the Spanish course across 13 views. Each turn uses the right-hand score margin, including intermediate score systems. The fixture records the first system of each course page and checks the expected order, score width and tablet fit. No horizontal overflow appeared in any of the 13 views. The 390 × 844, 844 × 390 and 740 × 360 phone views had no vertical overflow. At 320 × 568 six illustrated sign pages required 7–52 px of vertical scrolling, at levels 5, 11, 13, 14, 17 and 19. The playable pages fit. The tablet views were 768 × 1024, 820 × 1180, 1024 × 1366, 1024 × 768, 1080 × 810 docked, 1180 × 820 and 1366 × 1024, with both sidebar states for the last two. They all fit without scrolling.
- Check practice passed 27 states, including guided reading, level transitions, a return from an independent result, starting and stopping Listen and stepping back into each classical piece from the following page. Check session preserved the score and 64 bpm after pausing and reopening each of the three arrangements.
- Check settings passed 525 cases across 15 viewport configurations, seven levels and five languages. The two default phone orientations use the smaller scale. Manual note sizes and wide bars remain selectable.
- The Petzold minuet in the 740 × 360 view retained its sharp in each staff, with five measures in the first system. The 820 × 1180 portrait tablet retained the brace, larger clefs and the original spacing. Verification used the browser and simulated input. Physical devices, instrumental balance and real-world sight-reading difficulty remain open.
