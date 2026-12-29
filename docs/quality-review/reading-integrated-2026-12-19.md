# Integrated sight-reading · 19 December 2026

## 29 December 2026 · [Score position](captures/reading/2026-12-29-steady-score-01/README.md)

The practice instructions now follow the controls. In the 800 × 1280 browser check, the first staff held its position through the count-in, pause, performance, result and repeat. Automatic page turns still follow the music.

## 28 December 2026 · [Rectangular beats](captures/generated-practice/2026-12-28-beat-guide-01/README.md)

Guided playing and listening now use rectangular beats. Both passes of a repeat use the same printed rectangles. Independent checks continue to follow the page without a visible guide. Earlier observations about the moving line apply to the December 19 build.

SPino 7.0.0-beta.3 (159), based on beta.2 (158). These checks used disposable synthetic notebooks in a responsive browser. They cover the change from two reading entries to one.

| View | Observation |
| --- | --- |
| English, compiled 159, 844 × 390 | Practice showed one Sight-reading tile with Level 1. It opened Three keys with 0/3 independent readings. |
| Spanish, 800 × 1280 tablet and 844 × 390 and 740 × 360 phones | Estrellita at level 5 fit without scrolling. |
| Spanish, 390 × 844 phone and 1180 × 820 tablet | Estrellita needed vertical scrolling on the phone and fit on the tablet. |
| Spanish, level 18 | Tarantela del mar used 6/8 and lasted eight seconds. |

In acoustic piano mode, listen to La campanilla, play it twice for eight seconds each, then pass an unfamiliar eight-second reading by self-assessment. The saved result showed 24 seconds, two practices, one independent check and 1/3. Reload preserved the result. Discard was also checked.

Next, test a physical MIDI piano on Android. Compare detected notes and timing with what the player hears. The responsive checks do not establish device acceptance.

## 19 December 2026 · Reading playback and MIDI

Base 765fb926 (7.0.0-beta.5, 161). Responsive Chromium with disposable sessions and a simulated USB keyboard. No release or physical device acceptance.

- The primary button says Start reading. Tempo is part of the metronome control. A connected MIDI keyboard takes precedence over a previously saved acoustic mode unless the learner selects a source during this visit. A new connection cannot change an active take.
- In the level 1 independent check at 60 bpm, all 20 clicks were scheduled before blocking the UI for 1.25 seconds during the count-in. The result showed 16/16 pitches and 16/16 on time. Guided practice and Listen use the moving line. Independent reading retains its existing no-hints rule.
- Offline Chromium audio renders at 44.1 and 48 kHz, each at 60, 137 and 160 bpm, produced all 120 click attacks within half a sample of the grid. This measures rendering only. Physical output, display scanout and native MIDI latency still need measurement.
- Checked the controls in five languages at phone and tablet sizes including 390 × 844, 740 × 360, 800 × 1280 and 1180 × 820. The session timer continues to include visible preparation and review, excluding explicit pauses and background time.
- Regression coverage is in tests/reading-transport.test.js, tests/reading-listen.test.js and tests/reading-playback.browser.test.js.

## 19 December 2026 · Leaving sight-reading

The header keeps Exit separate from changing a piece and returning to Levels. Before a practice starts it closes directly. During a practice it pauses the timer and playback, then offers Continue later, Finish and rate or Back to reading. In a routine the middle action returns to the session. Leaving during an assessment warns about the unfinished result.

Responsive Chromium, Spanish, disposable notebook, based on 81b4d44d. Checked Exit at 390 × 844, 740 × 360, 800 × 1150 and 1180 × 820. Checked the back action during playback, resuming the saved exercise from Today after a reload and opening the finish form. This is browser evidence only. To capture a new run, set SPINO_EXIT_EVIDENCE to a new directory when running tests/reading-exit.browser.test.js against a fresh build.

## 19 December 2026 · Direct practice from Levels

Each row now separates the level title (show details) from Practice (open a guided exercise for that level) or Resume (restore the pending reading). The footer retains the selected level's recommended action. Open exercise replaces the play symbol and bar count. The next position exercise's length, tempo and playing time appear under its title. The count-in starts separately on the score.

Responsive Chromium, disposable Spanish notebook, dark theme. Checked 320 × 640, 390 × 844, 740 × 360, 860 × 1150 and 1180 × 820. Opened all 20 levels, restored a pending exercise after selecting a different title, and checked that the score waits for Start reading. Use SPINO_LEVEL_EVIDENCE with tests/reading-levels.browser.test.js to capture another run. Native tablet testing remains outstanding.

## 19 December 2026 · Reading click consistency

The laptop report of occasional missing or quieter beats also occurred outside the embedded browser. The previous renderer produced all 36 attacks in the Chromium test, so the cause on that laptop is still unconfirmed.

Reading now uses one continuous PCM source for a count-in and exercise. A live first MIDI note gets an immediate click with subsequent pulses anchored to its event. The attack and first 20 ms are common to every beat. Only the tail changes pitch on the downbeat. Measures repeat only when their length is an integer number of frames. Other tempos use absolute sample positions for the whole take.

The Spanish portable build at 60 bpm produced 36/36 attacks at 44,100-frame intervals through an AudioWorklet measurement tap at 44.1 kHz during three 1.26-second main-thread blocks. Peak was 0.149999 for every pulse. RMS over 100 ms was 0.06859 for both timbres. Also checked a 20-click Web Audio render with simulated MIDI, fractional tempos, pickups, muting and cancellation. The WAV reference contains the same 36 pulses, with half a second of lead-in. Compare it in a separate local player and check the same output device. These tests do not measure physical playback.

2026-12-20 · PRACTICE-02/04 — [Single-screen reading notebook](captures/reading/2026-12-20-notebook-01/README.md). Owner objective accepted. The collapsible level index and paged exercises have responsive evidence. Next, check on a physical tablet with MIDI. Layout acceptance remains open.

## 20 December 2026 · Open settings and session return

[Reading settings and Session](captures/reading/2026-12-20-settings-02/README.md) records the rejected 163 layout, the local correction and the integrated session check. A standalone exercise fixture cannot verify the session route.

## 21 December 2026 · MIDI timing and visual aids

[Reading guide and MIDI feedback](captures/reading/2026-12-21-guide-05/README.md) includes the first key, count-in, continuous movement under load, repeated notes across a timing boundary and the saved visual aid. Check the same page with the CLP-845 on the physical tablet. The photo alone cannot establish the timing of the original take.

## 21 December 2026 · Piano and compact settings

[Compact reading settings](captures/reading/2026-12-21-compact-06/README.md) records the responsive review for build 167. The 1180 × 820 landscape layout fits the controls on one row with the level index open. Check the same controls on the physical tablet.

## 28 December 2026 · Guided examples and page turns

[Playable reading signs](captures/reading/2026-12-28-playable-signs-02/README.md) supersedes the early key start and illustrated interludes. A MIDI key begins a full bar of counting. Recheck the score, guide and metronome together on the physical tablet.
