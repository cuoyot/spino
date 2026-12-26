# PDF toolbar corner and spacing · 26 December 2026

SCORE-01, PRACTICE-05 and C-SCORE. Miguel spotted a mismatch between the outer curve of the floating toolbar and the first button. This revision keeps the inner corners and rounds the two leading corners to 21 CSS pixels. The button follows the 26-pixel outline with a 6-pixel inset. It supersedes the [previous button shape](../2026-12-26-pdf-pulses-02/README.md).

The responsive Chromium review used the Android web assets for 7.0.1-beta.8 (178), a [synthetic PDF](rhythm.pdf) and disposable notebooks. The toolbar test checks the outer radius, hit targets, at least 4 pixels between the metronome, playback and recording buttons, one-row layout and menu positioning. The [source hashes](source.sha256) identify the build inputs. Physical-device touch and owner review remain open.

- Practice with recording available at [320](record-320x568.png), [360](record-360x740.png), [390](record-390x844.png) and [844](record-844x390.png) pixels wide.
- [Tablet portrait](record-768x1024.png), [tablet landscape](record-1024x768.png) and [dragged controls](record-dragged.png).
- Standalone reader in [portrait](reader-390x844.png) and [landscape](reader-844x390.png).
