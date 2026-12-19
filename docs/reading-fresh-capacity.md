# Fresh reading capacity · 19 December 2026

Run `node scripts/reading-fresh-capacity.mjs --variants` offline from the project root.
For the separate guided catalogue use `node scripts/reading-duration.mjs 60`.

## What the sample measured

The selector produced 15,547 distinct score fingerprints outside the 85 guided
scores. Filtering by sound pattern left 15,408 exercises and 260,728 seconds
(72 h 25 min 28 s) of first passes at 60 pulses per minute. This exercise count
does not represent a library of reviewed songs.

| Levels | Different patterns | Playing time |
| --- | ---: | ---: |
| 1–2 together | 188 | 25 min 04 s |
| 3–18 | 14,100 | 64 h |
| 19 | 655 | 4 h 08 s |
| 20 | 465 | 4 h 16 s |

The run assigns a common pattern to the earliest level. All 109 additional
level 2 fingerprints repeated patterns from level 1 on the left hand. They still
serve a different reading skill. Level 7 reached four hours with 191 slow
exercises and 709 quarter-note exercises. Equal time for every variant would
hide this constraint.

## How to interpret the result

- Count one performance per pattern. Both hands share one clock. Count-in,
  listening, feedback, repeats and the guided catalogue contribute zero.
- Use the existing selector with its default lengths and a fixed sequence of seeds.
  Rotate through variants. Stop at four hours per level, 2,400 calls or ten
  complete rotations without a new fingerprint, whichever comes first.
- Exclude matching fingerprints and compare all voices by onset, tied duration
  and semitone offset from the first sounding pitch. Ignore hand, key signature,
  dynamics and register shifts of the entire piece. A different accompaniment
  or a single changed note can still yield a new pattern.
- This is a feasibility sample across all variants for a physical piano.
  It does not evaluate musical quality or predict what a student will receive.
  The offline filter is stricter than the notebook's fingerprint check.

## How much still sounds different?

A second, intentionally strict pass retains **10,696 melodic contours**,
or **52 h 35 min 12 s** from the same run. It follows the upper melody
across a hand relay. It ignores rhythm, accompaniment and interval size,
keeping only up, down or repeat. It also rejects a line of equal length
if the only changes are within two adjacent directions. A single pitch
edit cannot qualify a line. Each retained line excludes later near matches.
This is an order-dependent stress test. It can discard useful rhythm
exercises and still accept unmusical melodies. The live selector uses
score fingerprints. It does not enforce this stricter audit.

Levels 1 and 2 have only 33 retained contours together, just 4 min 24 s.
Changing clef is worth teaching even when it adds no new melodic contour.
Keep the first levels short. Return to bass reading later with more notes.

## Proposed programme for a physical piano

Budget 50 hours of playing time. The extension to 100 hours depends on
more musical material and player feedback. Advance as soon as the skill
is secure. The hours describe available practice, never a lock on a level.

| Activity | 10 minutes at the keys | 50 hours | 100 hours |
| --- | ---: | ---: | ---: |
| Unfamiliar reading, including short checks without help | 6 min | 30 h | 60 h |
| Familiar music with support fading across days | 3 min | 15 h | 30 h |
| Return to difficult bars from earlier generated readings | 1 min | 5 h | 10 h |

A first read counts only once. Repeating an earlier generated passage belongs
in review. Replaying a guided piece is already in its play count. Listening,
setup, count-in and breaks are outside the budget. At 10 minutes of playing
on five days a week, 300 sessions take 60 weeks and 600 take 120 weeks.

### A sample editorial budget for the first 50 hours

| Levels | Scores today | Target scores | Mean seconds per score at 60 bpm | Plays incl. first | Guided time | Unseen time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1–4 | 19 | 50 | 12 | 2 | 20 min | 2 h |
| 5–8 | 14 | 40 | 24 | 4 | 1 h 04 min | 5 h |
| 9–12 | 21 | 40 | 36 | 6 | 2 h 24 min | 6 h |
| 13–16 | 15 | 40 | 48 | 9 | 4 h 48 min | 8 h |
| 17–20 | 16 | 32 | 60 | 12 | 6 h 24 min | 9 h |
| Total | 85 | 202 | | | 15 h | 30 h |

The current short arrangements last **22 min 10 s** once or **2 h 03 min 16 s
to 3 h 07 min 18 s** using the five ranges 1–3, 3–5, 5–8, 8–10 and 10–15.
The 202 score target requires developing several current excerpts into phrases.
Build longer scores in linked sections while keeping each screen within
the level's notation, spacing, bar and position limits. Doubling the
editorial mix would take 404 scores. The strict 52 h 35 min sample does
not establish 60 hours of fresh material, especially at higher tempos.
At 80 bpm the same sample lasts 39 h 26 min 24 s.

### Pilot before expanding

Start with levels 5, 8, 12 and 18. Use a hand relay in Twinkle, a change
of bass, a prepared move and a compound-metre dance. In each family, write
a short model, a distinct answering phrase and a new test with the same
skill and different contour. Use intentional landing points, bass motion
and a cadence. Vary only one source of difficulty at a time. Review
fingering, sound and page layout at the intended tempo with a pianist.

In a later session, revisit the missed entry from a bar earlier and
check transfer with new music. For example, practise the melody split
between hands in Twinkle, then read an unfamiliar reply with the same
handoff but a different opening. Measure uninterrupted first passes,
accuracy at comparable tempos, successful hand changes, help requests
and time actually playing. Keep self-assessment distinct from MIDI.
The daily sequence, scheduling and expanded editions remain proposals.
