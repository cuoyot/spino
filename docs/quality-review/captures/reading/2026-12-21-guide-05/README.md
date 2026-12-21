# Reading guide and MIDI feedback · 21 December 2026

Responsive browser review of PRACTICE-02/04 with disposable notebooks and simulated MIDI. The production web build used SPino 7.0.0 (165) at `e3f2a22fa7dac5c760a6bfe5494206f866654a50` plus local changes, Node 22.24.0 and Vite 8.3.1. The final assets were `app-DqpGpmqt.js`, `path-BFXXd_Si.js`, `app-BuLuPrsY.css` and `path-Cpiod0-K.css`. Native and owner acceptance remain open.

## What changed

The [guide at rest](startup/ready-tablet-portrait.png) marks the first note. A first key starts the [moving guide](startup/moving-tablet-portrait.png) before the notebook write. The first key counts once. With the sustain pedal the count-in lasts four pulses on this page and the guide meets the first note on the downbeat. Listen also moved the guide. The aid selection persisted across page turns and a saved choice survived reload and a level change. Independent checks opened without help.

The synthetic take used *El gato en la escalera*, level 1, page 3, seed −102, 4/4 at 60 bpm. MIDI keys were 64, 62, 60, 62, 64, 64, 62, 60. Onsets in milliseconds were 0, 1000, 2000, 3000, 4000, 4450, 5700, 7000. Releases followed by 150 ms for captures and 200 ms in the browser regression test. The old evaluator returned 7/8 notes, 6/8 on time, 1/2 targets and one extra. The same ordered melody now receives 8/8 notes, 6/8 on time, 1/2 targets and zero extras. The cue identifies the early second Mi in bar 2. This reproduces the reported totals with a possible input sequence. The player's original event times are unknown.

| Result | Portrait | Landscape |
| --- | --- | --- |
| Phone | [390 × 844](startup/result-phone-portrait.png) | [844 × 390](startup/result-phone-landscape.png) |
| Tablet | [820 × 1180](startup/result-tablet-portrait.png) | [1180 × 820](startup/result-tablet-landscape.png) |

The [layout measurements](startup/results.json) show the complete result and zero horizontal overflow at all four sizes.

## Motion checks

The first local pass in this folder used `app-7V7SDBIY.js` and `path-CtP2DugB.js`. It waited [174.1 ms](compositor.json) after simulated input to install the animation. In the [final run](startup/compositor.json), the animation was installed in 2.8 ms. The first frame with a changed position was at 31.81 ms. These are individual browser observations, separate from physical input or output latency.

At 820 × 1180 and device scale 1, capture every Chromium screencast frame as PNG. Measure the mean x of the red guide pixels between y = 85 and 719 using RGB thresholds of R > 186, G < 110 and B < 120. Keep frames with more than 50 such pixels. The page ran a busy loop from 1104.6 to 1904.6 ms after the initiating key. All 47 captured frames in that interval progressed, from 278.06 to 334.50 px. Each step was between 1.00 and 1.48 px. A separate [frame callback test](startup/motion.json) delayed app callbacks for 650 ms and checked the guide against its linear path.

Build with `npm run build` and run `node --test --test-concurrency=3 tests/reading*.test.js tests/routine-policy.test.js tests/metronome.test.js` with a test browser. The fixture in `tests/reading-guide.browser.test.js` can write the callback trace to a fresh directory set in `SPINO_GUIDE_EVIDENCE`. For native acceptance, compare the direct start and pedal count-in against the click on the tablet with a CLP-845. Check the repeated Mi without and with a deliberate timing change.
