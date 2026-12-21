# Compact reading settings · 21 December 2026

SPino 7.0.0 (167) · v7.0.0-rc.3 · responsive browser review. The synced Android web bundle used Vite with Node 22.24.0, path-DkoyVcXM.js and path-D9bFOIn_.css. The build input tree before adding this review was 19b3d808fe07846d381a631a8f273553bbe5382a. Tests used disposable notebooks, isolated Chromium and simulated MIDI.

## Reproduce

Run tests/reading-settings.browser.test.js with SPINO_BROWSER_ROOT pointing at the synced app and SPINO_SETTINGS_EVIDENCE pointing at a new directory. The fixtures in tests/reading-settings-layout.js cover 15 viewport and index combinations, five languages and three level/theme pairs. The five JSON files record all 225 measurements. The 21 Spanish images include phones and tablets in both orientations.

| Spanish, level 1 | Rows | Height |
| --- | ---: | ---: |
| [Phone portrait](es-level1-dark-390x844-closed.png) | 3 | 170 px |
| [Phone landscape](es-level1-dark-844x390-closed.png) | 1 | 62 px |
| [Tablet portrait](es-level1-dark-820x1180-closed.png) | 1 | 62 px |
| [Tablet with Levels open](es-level1-dark-1180x820-open.png) | 1 | 62 px |

All measured controls fit. The three note sizes and two bar widths retain accessible names and selection state. The metronome checkbox sits beside the tempo. The Levels page menu includes new exercises. The score settings and visual aid survived navigation and reload. Session return restored the same paused piece and tempo.

The synced run passed 174 focused tests, including the Welcome route, manual and MIDI input, connection changes, metronome and the reading guide. The [timing fixture](motion.json) retained eight correct pitches and identified an early Mi in bar two. Test touch comfort and the guide against a real piano and metronome on the Android tablet. Physical acceptance remains open.
