# Sight-reading notebook · 20 December 2026

PRACTICE-02 and PRACTICE-04. Beta 7.0.0-beta.7 (163), based on e39a5d5e. Responsive browser only. The owner requested a single practice surface with optional level details and priority for portrait and large landscape tablets. The layout is pending owner feedback. No native or real learner acceptance is claimed.

Use the local Vite server and open review.html in this directory. Run journeys uses disposable in-memory notebooks and a controlled clock. The ordinary preview uses real browser audio. The tests exercise the production reading module. They do not measure physical piano latency or human reaction time.

The first run found a clipped introduction, fixed by isolating the notebook from the shared centred main layout. The first page-turn fixture had only two bars and fitted on one page. An eight-bar score verified three pages, plus navigation, pause and return, manual grading, a simulated MIDI miss, two passes, confirmation on a later day and pedal progression to level 2. Five languages and eleven sizes passed the layout checks. Subsequent changes move reflow outside ResizeObserver and restore the active chapter when reopening the index.

| Tablet in CSS pixels | First exercises fully on one page out of 20 | Median menu and render wait |
| --- | --- | --- |
| 820 × 1180 | 19 | 53 ms |
| 1024 × 1366 | 20 | 53 ms |
| 768 × 1024 | 18 | 53 ms |
| 1366 × 1024 | 18 | 27 ms |

These are single-run synthetic observations with frame waits, before the final menu correction. At all four sizes the 20 scores stayed within the available width. The expanded run also passed placement and concept selection, then found a stale chapter when reopening the menu after browsing another group. The final rerun on a new local origin was declined. The earlier journey and unit results are separate from that run.
