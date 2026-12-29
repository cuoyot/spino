# Timed practice with optional metronome

29 December 2026 · PRACTICE-02–04 · Responsive Chromium review of local changes after 191 on top of the [pulse timing work](../2026-12-29-pulse-01/README.md). Physical Android acceptance is pending.

The reported blue ring could stay one note behind the orange beat. Timed generated practice now omits the blue ring and the moving blue reading light. Fingering, static scale hints and graded feedback remain available. Self-paced exercises retain the note cue. The guided reading course and the PDF viewer keep their own controls.

Open Options and turn off Sound for silent beat rectangles. Turn off Metronome to remove the rectangles, clicks and countdown. The existing timer resumes the score from the same note. Page turns no longer insert an unmarked count when the metronome is off. Both choices are saved on this device.

| Browser size | Options | Silent beats | Metronome off |
| --- | --- | --- | --- |
| Phone portrait | [Menu](review/390x844-options.png) | [Score](review/390x844-silent.png) | [Score](review/390x844-off.png) |
| Phone landscape | [Menu](review/844x390-options.png) | [Score](review/844x390-silent.png) | [Score](review/844x390-off.png) |
| Tablet portrait | [Menu](review/768x1024-options.png) | [Score](review/768x1024-silent.png) | [Score](review/768x1024-off.png) |
| Tablet landscape | [Menu](review/1024x768-options.png) | [Score](review/1024x768-silent.png) | [Score](review/1024x768-off.png) |

The [build](build-04.log) passed [226 unit checks](unit-04.tap), [47 practice browser checks](browser-04.tap), [shared control geometry](shared-widget-04.tap) and [four capture checks](capture-04.tap). [Source hashes](sources.sha256) identify the local inputs. The JSON beside each capture records the index hash. Reproduce in a fresh build by setting SPINO_BROWSER_ROOT to its web directory, running preview.mjs, then running capture.mjs with Node 22 and SPINO_CAPTURE set to a new directory. The preview creates an isolated C major right-hand exercise at 60 BPM with fingering.
