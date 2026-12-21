# Reading timer and Finish · 21 December 2026

Responsive browser evidence for PRACTICE-02/04. Local changes on 8b34dd9e (7.0.0-beta.8, 164), built with Node 22.24.0 and Vite 8.3.1. Assets were `app-Bs2DuHFz.js`, `path-kUtUuS2V.js` and `path-Cpiod0-K.css`. Native and owner acceptance remain open.

## Replay

Build the app with `npm run build` and serve the working tree with Vite on port 5499. The [full-window example](index.html) opens a disposable notebook in the compiled app. The loader isolates local preferences and the notebook database and disables hardware MIDI. The fixture starts the first level 3 example at 64 bpm, pauses the block, adds Repertoire through Session and reopens the same score. Each link loads the current build.

| Responsive view | Timer | Finish |
| --- | --- | --- |
| Phone portrait | [390 × 844](index.html?size=phone) | [390 × 844](index.html?size=phone&finish) |
| Phone landscape | [740 × 360](index.html?size=wide) | [740 × 360](index.html?size=wide&finish) |
| Tablet portrait | [820 × 1180](index.html?size=tablet) | [820 × 1180](index.html?size=tablet&finish) |
| Tablet landscape | [1180 × 820](index.html?size=landscape) | [1180 × 820](index.html?size=landscape&finish) |

## Findings

- [Mixed session](index.html?check=flow) passed. Preparation accrued for one second before the take. The reading clock and Session both displayed 0:01 when paused. Closing the prompt resumed timing. Closing it after an explicit pause kept the pause. The clock read 0:02 on the transition to Repertoire. Selecting Reading again preserved the score and clock. Moving Reading to the end and finishing opened the summary.
- [Standalone reading](index.html?size=narrow&single&finish) returned to Today through Continue later. Continue session showed level 3 in pause. Continue exercise restored the score at 64 bpm.
- [Layout checks](index.html?check=layout) reported zero issues across 15 settings and header configurations in each of five languages. The checks include button bounds, settings, the open and closed tablet index, dialog fit and available actions.
- Visual inspection found a truncated heading on the first compact build. In the final build narrow phone headers keep the level number and leave the full title in Levels. The timer changes from teal to amber in pause. The close icon sits at the upper right of the dialog. The highlighted action names the next activity.
- 143 focused Node tests passed. The separate headless browser runner could not start under macOS process restrictions. The responsive checks above ran in the in-app browser using the same mixed-session test function and the shared settings checks.
