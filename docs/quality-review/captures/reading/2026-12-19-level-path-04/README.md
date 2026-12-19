# Reading progression and practice time

Local Vite review after Play 160. Synthetic in-memory notebook, simulated MIDI and controlled time in a responsive browser. Phone and tablet in both orientations. No native hardware acceptance.

Serve this checkout with Vite. Set FIXTURE_URL to the served index.html and BROWSER_PATH to a disposable Chromium executable. Run journey.cjs with Playwright available in a fresh capture directory to preserve this baseline.

The timer test measured 20 seconds of visible study with 60 seconds hidden. After a fresh start, map preparation, score study, count-in and return to the map totalled 41.3 seconds on both clocks. Explicit pause survived a visibility cycle. The test uses the session model with fixture callbacks. Android storage and device loss remain to be tested.

The journey covered guided completion, a failed check, two passes, a preview, next-day confirmation, pedal advancement and resuming the same exercise. All 13 states passed at four viewport sizes. See source.sha256 for the local source snapshot.
