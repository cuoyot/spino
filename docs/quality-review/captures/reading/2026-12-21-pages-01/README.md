# Sight-reading pages · 21 December 2026

Responsive browser review of the full app. The page layout is ready for product review. Native tablet, hardware MIDI and release acceptance remain open.

## Reproduce

The source is the working tree on `codex/reading-layout-checks` over `202f7a4d8815ad4c67a200768f089ab0fd706fd2` (7.0.0-beta.7, 163). The SHA-256 of the concatenated shasum lines for course.js, page-turns.js, path.js, path.css, copy.js, lessons-terms.js and pages.js under src/reading, in that order with repository-relative paths, was `1f59344dc8fec79861cbebb368e71c26893b47da70bc3098d3cb822bec1b8e74`.

With Node 22.24.0 run `npm run build` and serve the project with Vite at [the local app](http://127.0.0.1:5499/). The reviewed Vite 8.3.1 build used app-BZCj1mls.js, path-BFyUr_zI.js and path-DgSRXNhJ.css. Open [the dated review](./index.html) through that server. Its frame loads the current built app, opens Practice and enters sight-reading. Each load uses a fresh database and in-memory preferences. The frame disables hardware MIDI. Use the viewport, example and theme selectors to replay each view. Measurements shows the values for the last run. No installed notebook was used.

For full-window practice without the review toolbar, open [the first example](./index.html?preview=first) or [Toy March](./index.html?preview=march). Reloading resets the temporary notebook.

## Result follow-up

After the first review the owner identified a duplicate progress meter and repeated actions in an independent result. The revised build used app-KKHznTEC.js, path-Bf2g5w1G.js and path-CrecoGaP.css. The same source digest procedure gave `63a890a924f5c99c830300ee6a5103c6d2c7f3b192829a7c0f3c7913970ec55f`. All layout and session checks below were repeated on that build. The initial build passed 108 Node tests and nine practice states. The additional results below refer to the revision.

## Visual observations

The first page shows the current level above the exercise title, bar count, tempo and page number. It pairs a keyboard diagram with a short instruction. The paper stays white in dark mode. With the index docked, the selected level and the page picker remain visible. In portrait the index can be opened over the music. Opening settings replaces the introduction and shows the controls above the paper. The tempo stepper stays together in portrait and in landscape with the index open or closed.

The Spanish toy march page gives one cue about A4 in bar 5. On the split score, tapping the right edge moved from bars 1–5 to 6–8, then to the following piece. The introduction and the illustrated signs can be revisited from the index. Phone portrait and landscape, tablet portrait and landscape were inspected in the browser. The fixture and measurements are the retained evidence.

A Spanish independent pass at 160 bpm showed the marked score, a single line reading “✓ Lectura superada” and the return button. The level meter was visible once in the sidebar with one of three marks. Its rules stayed collapsed until requested. A regular guided example kept the score with Repeat and Next page.

## Layout measurements

Check pages traversed the Spanish course by right-margin pointer events, including intermediate score turns. It recorded one observation per distinct course page in each view, 136 × 11 = 1,496 observations with zero failures. The course has 20 short playable examples, 103 studies and 13 illustrated sign pages. Practice fit without scrolling across the nine tablet configurations below. Phone portrait fit, while 844 × 390 landscape required up to 54 px of vertical scrolling on some pages. The settings panel can also scroll on phones.

Check settings reported zero failures in 225 combinations of 15 views, levels 1, 3 and 18 and Spanish, Catalan, German, English and Hungarian. The table gives Spanish level 3 panel dimensions in CSS pixels. Both tempo gaps measured 6 px.

| View | Index | Panel | Course traversal |
| --- | --- | --- | --- |
| 320 × 568 | Closed | 285 × 577 | — |
| 390 × 844 | Closed | 355 × 577 | Phone |
| 740 × 360 | Closed | 688 × 268 | — |
| 844 × 390 | Closed | 786 × 268 | Phone |
| 768 × 1024 | Closed | 725 × 268 | Tablet |
| 820 × 1180 | Closed | 774 × 268 | Tablet |
| 1024 × 1366 | Closed | 967 × 214 | Tablet |
| 1024 × 768 | Closed | 967 × 214 | Tablet |
| 1080 × 810 | Docked | 727 × 268 | Tablet |
| 1180 × 820 | Docked | 821 × 264 | Tablet |
| 1180 × 820 | Closed | 1114 × 214 | Tablet |
| 1366 × 1024 | Docked | 967 × 214 | Tablet |
| 1366 × 1024 | Closed | 1290 × 214 | Tablet |
| 1440 × 900 | Docked | 1023 × 214 | — |
| 1536 × 1024 | Docked | 1114 × 214 | — |

## Functional results

- The production web build succeeded. All 109 Node reading and score-gesture tests passed.
- Check session started from 60 bpm, increased the tempo to 64, paused and opened the real session overview. It verified the paused block and clock. Continue exercise restored the same score at 64 bpm.
- Check practice passed all 17 states, covering count-in, guided result, continuation, touch input, large settings and score, illustrated sign, self-assessment and independent result. It also checked the centre and first edge, preference retention, playback protection, reverse navigation to the last score system and independent credit. The revised run verified one meter and check action in Levels, a result without duplicate panels at 390 × 844, 820 × 1180, 1024 × 768 and 1180 × 820 with the index docked, a return to the bookmarked second piece, reduced aids, and the level 11 to 12 transition. The result views had zero horizontal or vertical practice overflow.
- The standalone Chromium runner could not launch because macOS denied its bootstrap request. The in-app browser ran the compiled-app checks here using the shared settings and session assertions in tests/reading-settings-layout.js. The standalone browser suite and native app have no pass claim in this run.
