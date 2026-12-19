# Integrated sight-reading · 19 December 2026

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
