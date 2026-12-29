# Stable score position in guided reading

29 December 2026 · PRACTICE-02/04 · Responsive Chromium on local changes to 7.1.1-beta.6 (192), based on ad166f2d. Native tablet and physical MIDI review remain open.

## What moved

On *Dos flautas*, level 5, page 8, the first staff rose 156 CSS pixels between [ready](before/800x1280-ready.png) and [count-in](before/800x1280-count.png) on the 800 × 1280 tablet. The instructions disappeared and the remaining space around the music changed. At 768 × 1024 the same change measured 71.6 pixels.

Instructions now follow the playback controls. The paper starts below the title and keeps the same upper margin when the player starts or stops. The settings button keeps its space in the results header so the level name cannot wrap when the button disappears. Short landscape phones place the count beside the controls. At 568 × 320, scroll down to read the full directions before playing.

## Layout measurements

The staff positions below use CSS pixels from the top of the viewport, rounded to two decimals. The paper stayed at the same height and vertical position across all six states. At 1024 × 768 one system fits. The normal turn to bars 3 and 4 changes the measured staff coordinate by less than 0.01 px due to the fractional system offset.

| View | First staff | Ready | Count | Pause | Playing | Result | Repeat |
| --- | ---: | --- | --- | --- | --- | --- | --- |
| [800 × 1280](review/800x1280-positions.json) | 175.07 | [ready](review/800x1280-ready.png) | [count](review/800x1280-count.png) | [pause](review/800x1280-pause.png) | [playing](review/800x1280-playing.png) | [result](review/800x1280-result.png) | [repeat](review/800x1280-repeat.png) |
| [768 × 1024](review/768x1024-positions.json) | 170.97 | [ready](review/768x1024-ready.png) | [count](review/768x1024-count.png) | [pause](review/768x1024-pause.png) | [playing](review/768x1024-playing.png) | [result](review/768x1024-result.png) | [repeat](review/768x1024-repeat.png) |
| [1024 × 768](review/1024x768-positions.json) | 168.25 | [ready](review/1024x768-ready.png) | [count](review/1024x768-count.png) | [pause](review/1024x768-pause.png) | [playing](review/1024x768-playing.png) | [result](review/1024x768-result.png) | [repeat](review/1024x768-repeat.png) |
| [390 × 844](review/390x844-positions.json) | 152.75 | [ready](review/390x844-ready.png) | [count](review/390x844-count.png) | [pause](review/390x844-pause.png) | [playing](review/390x844-playing.png) | [result](review/390x844-result.png) | [repeat](review/390x844-repeat.png) |
| [412 × 915](review/412x915-positions.json) | 153.60 | [ready](review/412x915-ready.png) | [count](review/412x915-count.png) | [pause](review/412x915-pause.png) | [playing](review/412x915-playing.png) | [result](review/412x915-result.png) | [repeat](review/412x915-repeat.png) |
| [844 × 390](review/844x390-positions.json) | 104.14 | [ready](review/844x390-ready.png) | [count](review/844x390-count.png) | [pause](review/844x390-pause.png) | [playing](review/844x390-playing.png) | [result](review/844x390-result.png) | [repeat](review/844x390-repeat.png) |
| [640 × 360](review/640x360-positions.json) | 103.27 | [ready](review/640x360-ready.png) | [count](review/640x360-count.png) | [pause](review/640x360-pause.png) | [playing](review/640x360-playing.png) | [result](review/640x360-result.png) | [repeat](review/640x360-repeat.png) |
| [568 × 320](review/568x320-positions.json) | 102.96 | [ready](review/568x320-ready.png) | [count](review/568x320-count.png) | [pause](review/568x320-pause.png) | [playing](review/568x320-playing.png) | [result](review/568x320-result.png) | [repeat](review/568x320-repeat.png) |

## Verification

The [production build](build.log) passed [161 reading tests](tests.tap), including the manual page turns, delayed animation frames, settings in five languages, the paused session clock and return to the same score and tempo. The [eight layout checks](capture.tap) use a disposable Spanish notebook per viewport, simulated MIDI and the course exercise at 60 bpm. They compare the paper and each visible staff across six states and check that the controls remain on screen.

For a fresh build, set SPINO_BROWSER_ROOT to its web directory and BROWSER_PATH to a Chromium executable. Run [preview.mjs](preview.mjs) with Node 22 to add the isolated local review entry. Run [capture.mjs](capture.mjs) with SPINO_CAPTURE pointing to a fresh directory. The regular entry and installed notebooks stay untouched. [Source hashes](sources.sha256) and [build hashes](build.sha256) identify the files checked.
