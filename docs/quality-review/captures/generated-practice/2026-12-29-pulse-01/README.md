# Practice pulse timing

29 December 2026. Local changes after SPino 7.1.1-beta.5 (191), based on `4249f018`. The timing changes are unshipped. Build 191 includes the Studio contrast change. Its Technique clock is the same as in 190.

## What changed

- Generated reading, Technique and warm-ups now use a continuous Web Audio loop. The app opens the audio device before scheduling the first count. Scoring and the moving rectangle use the audible timeline. Tempo changes finish the current beat. Hanon schedules the next exercise's tempo during the last beat of the held note.
- Free practice now initializes the metronome with its settings and changes them in place. A delayed frame displays only the latest audible step. After blocking the UI for 450 ms, the first 10 ms after recovery contained one visual update, down from seven on 191.
- Studio schedules the next count-in on the same timeline when the rest is zero. At 157 BPM two gaps of 491 and 497 ms in 191 became part of a run of 43 intervals between 382.1458 and 382.1667 ms. The viewer prepares one upcoming sheet so PDF rendering can finish before the beat. A cold or unusually slow page can still need the ordinary loading path.

## Measurements

The [results](results.json) and [source hashes](sources.sha256) identify the builds. Tests used Chromium 145 with synthetic notebooks. The browser probes sampled the position of the orange marker at animation frames. These are elapsed times between consecutive visible beats. A count-in between pages deliberately hides the marker.

| A natural minor | Target interval | Visible range | Skipped beats |
| --- | ---: | ---: | ---: |
| 768 × 1024, right hand, 60 BPM | 1000 ms | 999.2–1000.9 ms | 0 |
| 1024 × 768, both hands, 120 BPM, 4× CPU slowdown | 500 ms | 497.7–502.0 ms | 0 |
| 390 × 844, right hand, 157 BPM, 6× CPU slowdown | 382.17 ms | 366.5–400.7 ms | 0 |

At 44.1 and 48 kHz the audio tests checked 580 combinations in free practice, guided reading and generated exercises. They covered 30, 60, 73, 90, 120, 157 and 160 BPM, plus 240 BPM in free practice. All 19,366 scheduled attacks and their accents were present. The maximum absolute interval error in this matrix was 0.036 ms rounded up. Separate 49-click runs including 100 and 127 BPM stayed below 0.038 ms. The live audio graph delivered 148 of 148 expected attacks, including 78 during 1.8 s main-thread stalls. All measured 60 BPM main beats in the audio matrix were one second apart.

The PDF clock tests cover ten tempos from 30 to 240 BPM at both sample rates with one, two, three, four and eight clicks per beat. They also cover delayed frames, partial starts, rapid adjustments and switching rests. In the Studio sample across two pages, all three turns displayed the next beat without a blank frame. The MIDI playback fixture produced nine 500 ms intervals.

## Verification and limits

The final run passed 222 focused unit tests, five Hanon asset checks and 79 browser tests. In the full checkout, run `node --test tests/{practice-pulse,reading-transport,metronome,beat-guide,pdf-pulse-clock}.test.js`. After building the web app, run `node --test --test-concurrency=2 --test-force-exit tests/{reading,technique-display,free-practice,warmup-timing,pdf-pulses,studio-loop}.browser.test.js`. The detailed traces and measurement scripts are kept with the local 191 evidence under `timing` and `timing-audio`.

These measurements stop at the browser audio graph and rendered frames. Check the physical tablet with its own speaker, then with the user's usual audio output. Start cold at 60 BPM, move through a page turn, adjust the tempo repeatedly, and repeat a Studio phrase with no rest. Listen for gaps or doubled attacks and compare the orange cell with the click. No physical tablet or Bluetooth acceptance is recorded.
