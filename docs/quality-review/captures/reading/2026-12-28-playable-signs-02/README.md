# Playable signs and page turns · 28 December 2026

PRACTICE-02 and PRACTICE-04. Responsive Chromium, full local app, disposable Spanish notebooks and simulated MIDI. Android app base 80c8acda, 7.1.1-beta.1 (187), plus local changes. See [source hashes](reading-source.sha256), [compiled assets](bundle.sha256) and [fixture](check.mjs). No APK or publication.

## Layout

[Measurements](layouts.json) cover 34 pages in each of four viewports, 390 × 844, 844 × 390, 820 × 1024 and 1180 × 820. All 136 showed Listen and Start reading, with no overflow in the notebook or score and no start button below the screen.

- [Left hand first](page-9205-390x844.png) starts with the left thumb alone. The following page keeps it on middle C.
- [Repeat](page-9102-820x1024.png) prints two bars and shows the four visits above the score. [A new melody](page-9302-820x1024.png) leads into [a four-bar relay](page-9300-844x390.png).
- [Keyboard positions](page-8501-820x1024.png) shows the starting range and the fingers for both hands.
- Settings were checked [closed](settings-closed-820x1024.png) and [open](settings-open-820x1024.png) in portrait and [closed](settings-closed-1180x820.png) and [open](settings-open-1180x820.png) in landscape. The portrait index overlays the score. The docked landscape index leaves room for the settings.

## Functional checks

The [test run](tests.tap) passed 174 checks with Node 22.24.0, using the reading, metronome and technique pattern suites. The layout count above is separate. Session tests cover the paused block, timer and return at the same tempo.

- The MIDI trigger and a second key during the count did not enter the score. The example returned to the first printed bar, scored 16/16, then offered 156 bpm from 152. A wrong second-pass note at the higher tempo scored 15/16, led to bar 1, beat 2 and a one-bar drill, and suppressed the increase.
- The eight-bar position study ran at 160 bpm with player frame callbacks delayed from pulse 11.5 to 18.5, counting from zero. At 820 × 1024 bar 5 was visible while bar 4 was playing. At 844 × 390 one system fit. Both showed the guide in bar 5 on its first and second beats. Pause restored manual page turns.
- The new material counts as guided practice. Expressive details are demonstrated by the piano preview. The MIDI grader checks notes and timing, with hold and rest checks where applicable. Hardware latency and the learner's response to the tempo step still need physical review.
