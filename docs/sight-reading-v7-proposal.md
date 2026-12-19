# SPino 7 · Learning to read at the piano

**Product proposal for review · 19 December 2026**

Scope: early and intermediate readers. The owner has requested an explicit learning path, intentional hand-position changes and progression in piece length, density, measure width and note size. The sequence, interface, thresholds and delivery plan below are proposals. No application changes, learner trials or device acceptance are implied.

## What should a learner be able to do?

Open an unfamiliar short score, locate both starting points, feel the beat, see what is about to change and keep playing after a slip. The clearest sign of progress is a successful first reading of **different music with ordinary notation**, repeated on another day. A pianist who plays advanced repertoire from memory may still start near the beginning of this path.

Keep the existing practice modes. Add **Reading path** beside **Custom reading** inside Sight-reading. The path chooses a small musical objective, teaches it, removes its cues and checks whether it transfers. The user can always practise any level. Keep level recommendations separate from evidence of independent reading.

### Findings from the current product

Baseline: [6.3.1-beta.3, Android 156, e30eba28](https://github.com/cuoyot/spino/commit/e30eba286243ffe4ddfcc5c5fc75512698f983b0). This is a source review and an isolated generator check. It uses no personal notebook. The older working checkout contains unrelated changes.

| Area | What exists in the baseline | What the path needs |
|---|---|---|
| Entry and defaults | Mobile or With piano. The four pianist presets set a rhythm profile and one of three ranges. Mobile has note names or keys, timed or self-paced. A physical piano can be manual or MIDI. | Keep these choices. Place the learner by reading skills and record evidence separately by input. |
| Content | 43 tonal/modal targets. Two-bar batches in a continuous 4/4 stream. Five-finger windows, occasional extensions and eight home bars followed by four away. For both hands, a melody over I, IV and V with whole notes, halves, arpeggios or Alberti patterns. | Short, complete studies with a planned ending, exact constraints and explicit events. A section label in the existing bass form does not force the melody to recur. |
| Aids | Cursor, reading light, key and falling-light guides, finger numbers, shift signs, audible feedback, note-name answers and weak-note feedback. | Tie each cue to a task. Asking for a name, showing a name, and finding a key are three different operations. |
| Progress | Technique compares the latest three measured blocks with the preceding three under matching conditions. Quick practice has its own speed score. The separate `#reader` entry has 11 templates with accuracy windows. Managed practice clears the template and bypasses its pass logic. | Record first exposure, assistance, continuity and specific events in normal notebook sessions. Preserve existing scores and history. |
| Measurement | A retry can add a correct answer after a wrong one. A correctly pitched early or late note can count as correct. Name input matches pitch class. Manual piano returns no automatic measurement. | Separate pitch, time and continuity. Treat a repeated study as practice. Never infer hand motion, octaves from names, or measured accuracy from time. |

**Reproducible diagnostic.** On this revision, generate 1,000 ten-bar sequences with `generateTargetBars` for `C-major`, treble, input `none` (physical piano), range 0, rhythm 1, 4/4, no visible-key restriction or technique. Call phases 0, 2, 4, 6, 8 per sequence. For reproducibility substitute one continuous unsigned 32-bit LCG stream for random draws, initial state 7, multiplier 1664525 and increment 1013904223. Divide each new state by 2³². Compare consecutive written diatonic indices. In the first eight bars 878 sequences used more than five pitches and 752 had a leap larger than a third. At bars 8–9 all 1,000 descended at least a seventh, 971 at least an octave. The first example went G5 to C4. This describes this configuration and sample only. The physical keyboard's focused treble range is C4–A5. The position choice changes from C5–G5 to C4–G4 here. A narrower pitch range alone would still leave unplanned resets between batches.

Source map at that revision: `src/companion/{practice-defaults,rhythm-levels,curriculum,quick-practice,progress-learning}.js`, `src/music.js` (rangeFor), `src/main.js` (appendChunk, answerWaiting, answerTimed, noteResult, configure and boot), `src/levels.js`, `src/render.js` and `src/companion/app.js` (measurement).

## 1. Teaching choices

| Finding and strength of evidence | Decision to test |
|---|---|
| Biaggi [1] describes complementary auditory, reference-note and intervallic skills. DiCienzo [2] found that the Middle C group performed better on most tasks in one comparison of 7–11-year-olds. Neither establishes a universal method. | Combine direct recognition, relative movement and listening. Vary starting notes and fingering over time. Do not bind a note permanently to a finger. |
| Faber [3,4] uses C, G and F guide notes, action words before numeric intervals and later transposition. Heumann [5] sequences small ranges and accompaniments. These are teaching precedents. | Teach the geography of the keyboard and staff, then ask for the next move. Optional memory aids follow the learner's notation system. |
| Mishra [6] synthesised 46 rhythmic and 21 melodic studies. Effects were small. Counting, movement and rhythm drills helped rhythmic reading. Merely changing notation showed no general benefit. | Count and tap a pattern before playing. Keep standard notation visible throughout. Test the value of overlays on later unaided scores. |
| Pike and Carter [7] report different gains after pitch and rhythm pattern drills in 43 beginning group-piano college students. Perra et al. [8] review flexible visual anticipation. | Prime one cell, look for its return, then vary it. Leave upcoming music visible. No fixed eye lead or inferred gaze score. |
| Gudmundsdottir [9] varied simultaneity and left-hand complexity in 35 second-year students aged 6–13. RCM [10] and ABRSM [11] grade these demands differently. | Alternate first, then sustain one bass, then change bass. Delay hand travel until a dedicated step. This order is a product choice. |
| Rogers [12] found no clear overall advantage of pitch colours in 92 beginning wind players. This is indirect evidence for piano. | Use shape and text as the primary cues. Keep colour optional. Compare assisted work with transfer to ordinary notation. |

### A small vocabulary for reading

* **Find a landmark.** Middle C (C4) is on the ledger line below treble or above bass. G4 sits on treble line 2. F3 is between the dots on bass line 4, counting from the bottom. On the keyboard C is immediately left of the two black keys and F left of the three. Add C3 and C5 later. Show each in the right octave. Ask for the key, then for a neighbour. Recheck a random starting note without printed help.
* **Read motion.** An identical written pitch means repeat unless tied. Adjacent line and space means a second. Next line to line or space to space means a third. Count the starting position as one. A fourth crosses three staff steps, a fifth four. Direction and distance come from spelling and octave in one melodic voice. C–E and D–F are both thirds with different semitone counts. A changed accidental at the same staff position needs its own cue. Avoid connecting hands, rests, tied continuations or ambiguous chord voices.
* **Read rhythm.** Say or tap the steady pulse, then clap the attacks. In 4/4 show four beat marks even through holds and rests. Show short subdivisions only in the relevant lesson. A half note is one attack held for two quarter beats. A rest occupies time in silence. In 6/8 group six eighths into two dotted-quarter beats. Keep beats distinct from note values and attacks.
* **See a shape.** Name the first note, then a group such as up two steps and back, a repeated cell with a different end, or a broken triad. Ask which bar changes. Later identify the bass by function and read the outer notes of a vertical group together. Offer short listening, singing or echo prompts on a different study before the reading.
* **Recover.** During continuous reading, listen for the pulse, leave the missed note behind and re-enter at the next familiar beat or bass. After playing, show a single bar to revisit. Self-paced decoding can wait for a correction.

Mnemonic sentences for line names are optional reference material. Use familiar note names in the chosen language, never an English acronym translated word for word. The learner should be able to start in the middle of the staff without reciting a list.

## 2. A path of twenty levels

Each row introduces one main problem. Where a row names several variants, teach them in successive short lessons. First isolate each variant, then combine with previously secure material. Start a new challenge by reducing other demands. All items use unaltered written music underneath the cues. C4 means middle C. Bars and tempos below are design starting points, with no external grade equivalence.

| Level | Musical contract | What the learner demonstrates on a fresh score |
|---|---|---|
| 01 · Three keys | RH C4 D4 E4, 4/4, two bars of quarters, repeated pitches and seconds only. | Start from different notes, repeat, step up and down in time. |
| 02 · Bass clef | LH F3 G3 A3 alone under the same constraints. | Find F3, then begin on a neighbour without a label. |
| 03 · Five keys | RH C4–G4 or LH F3–C4 separately. Extend the range first, then add a single third, then mixed thirds. | Read line-to-line and space-to-space skips in both directions. |
| 04 · Time between attacks | One hand, fixed, 2–4 bars. Quarters plus halves, then whole notes, then quarter rests. | Keep counting through a hold or rest and re-enter correctly. |
| 05 · Hand relay | One four-bar tune across two staves. Change at a bar line, then within a bar. No overlap, no shared attack. | Enter on the new staff without a gap. |
| 06 · Wider intervals | One hand per study. Fourth, then fifth, inside one five-key position. Teach C3–G3 in a separate starting-position exercise. | Recognise a wide interval without automatically moving the hand. Locate low C. |
| 07 · First bass | LH C3 whole note reattacked each bar. RH C4–E4, steps, halves then quarters. Four bars. | Start together and continue RH while holding the bass. |
| 08 · Bass changes | LH C3 or G3, one whole note per bar, both inside C3–G3. One change, then a return. RH stays simple. | Read the next root before the bar line. No position change. |
| 09 · Two bass attacks | Two halves in LH in 4/4, first on the same pitch, then root and fifth. | Align beats 1 and 3 while RH continues. |
| 10 · Subdivision | One pair of eighths on a beat, then more. RH alone first, later above a held bass. | Fit two sounds into one beat and recover the next beat. |
| 11 · Three beats | 3/4, first one hand, then a dotted half bass and familiar cells. | Sustain three pulses without inventing a fourth. |
| 12 · Move the hand | Begin with one explicitly planned relocation, one hand, 4/4, quarters and rests. Follow the event sequence below. | Prepare the move, land on time and read the next group. |
| 13 · Key signatures | G major, then F, in separate fixed positions including F-sharp or B-flat. Start with one hand, then a familiar bass. | Apply the signature again later in the phrase without a reminder. |
| 14 · Minor | A natural minor first, then an explicitly written G-sharp resolving to A. | Follow the accidental within the bar and read its reset. |
| 15 · Broken accompaniment | Four-note broken triads with a simple melody. Introduce I, V and IV in separate examples with reviewed voicings. | Recognise the shape and retain the melody through changes. |
| 16 · Vertical reading | One simultaneous third or fifth in one hand, then a held dyad against a moving line. | Read the complete attack and release it as written. |
| 17 · Longer rhythms | Dotted quarter plus eighth, then a tie across a beat, then across a bar. Start on one pitch. | Sustain across a boundary without a second attack. |
| 18 · Compound metre | 6/8 in two groups of three. Clap, read one line, then add bass on the two main beats. | Keep two large beats while subdivisions vary. |
| 19 · Off the beat | Pickup, then light syncopation in a separate study, initially over a steady bass. | Enter before the downbeat or across it and keep the pulse. |
| 20 · Independent reading | 8–12 bars of reviewed music with familiar cells, dynamics, phrasing, simple harmony and planned moves. Alternate styles. | Preview, play through, recover and describe the phrase. Confirm on another unfamiliar piece. |

Start at a comfortable pulse, for example 40–60 quarter beats per minute in simple metre, then keep the selected tempo stable over comparable checks. In 6/8 identify the beat unit explicitly. Use the bar counts in the density table below. First attempts at any new skill may be shorter. Teach expression, articulation and score directions on familiar material alongside these levels, following the table in section 3. Use listening and reflection for expression. Vary starting pitch, contour, rhythm cell and cadence within the contract. Avoid adding a new key, a new rhythmic figure and a new hand movement on the same first encounter.

### Length, musical density and printed size are independent

The current fixed-page reader generally asks for two or four measures per line depending on width. Hanon already estimates a count using duration and zoom. See `src/main.js` (responsiveBars and pageZoom), `src/page-layout.js` (pageBarCount, pageRows) and `src/render.js` (renderPage). For path studies, choose the engraving before showing the piece. **A level must never force smaller notes.** Offer a side-by-side size preview, a persistent learner preference and a separate measure-width control. Never shrink notation to make a score fit on one page.

The table gives proposed **ceilings**, not fill targets. Count attacked pitches across both staves. A dyad counts as two pitches but one simultaneous reading moment. A held bass counts once. Track rests, changes of accidentals, ties, shifts, staff switches and other new symbols separately. Only one new event family per first lesson, with at most one new cue in a bar. A bar can be visually crowded even with few attacks.

| Level | Bars per study | Max pitches attacked per full bar / per beat | Suggested print preset |
|---|---:|---:|---|
| 01–02 | 2 | 4 / 1 | A |
| 03–04 | 2–4 | 4 / 1 | A |
| 05–06 | 4 | 4 / 1 | A |
| 07–08 | 4 | 5 / 2 | A |
| 09 | 4–6 | 6 / 2 | B |
| 10 | 4–6 | 7 / 3 | B |
| 11 | 4–6 | 4 / 2 in 3/4 | B |
| 12 | 4 | 5 / 2 | A |
| 13–14 | 4–6 | 6 / 2 | B |
| 15 | 4–8 | 8 / 2 | B |
| 16 | 4–8 | 8 / 3 | B |
| 17 | 4–8 | 7 / 3 | B |
| 18 | 4–8 | 8 / 4 in 6/8 | B |
| 19 | 6–8 | 8 / 3 | C |
| 20 | 8–12 | 8 / 3 in simple metre, 8 / 4 in 6/8 | C |

Use the local beat unit, a quarter in simple metre and a dotted quarter in 6/8. Respect partial bars. Increase duration by adding familiar bars before increasing attacks per beat. Reduce length and density at a new motor event. Teach endurance on familiar patterns with different music. Record written bar count, performed length after repeats, estimated playing time and cue use alongside the outcome. The study length budget follows the performed route, including partial bars in beats. At 60 quarter beats per minute, four full 4/4 bars take 16 seconds and twelve take 48 seconds. Preview and feedback do not add bars.

| Starting preset for review | Staff space / height of a filled notehead | Approx. notehead width | Minimum usable width for a simple 4/4 bar | Maximum measures per system, phone portrait / wide tablet |
|---|---:|---:|---:|---:|
| A · Large and spacious | 14 CSS px | 16.5 px | 18 spaces = 252 px | 1 / 2 |
| B · Comfortable | 12 CSS px | 14.2 px | 16 spaces = 192 px | 1 / 3 |
| C · Standard | 10 CSS px | 11.8 px | 14 spaces = 140 px | 2 / 4 |

These are prototype values for visual comparison at default zoom. A staff space is the distance between adjacent lines. The five-line staff is four spaces high. The approximate filled head uses the bundled Bravura proportions. For a print comparison, engrave the same four bars of RH quarters twice, keeping the key, tempo and meter unchanged. Use C4 D4 E4 G4, F4 E4 D4 E4, C4 E4 G4 F4, E4 D4 D4 C4. Compare A at two bars per system with C at four. Then compare two widths at the same staff size so the learner can choose which variable helps. CSS pixels do not guarantee physical size. Tune on a phone in hand and a tablet at music-stand distance. Preserve full engraving proportions when scaling, with head, stem, flags, accidental and ledger lines growing together. Keep the existing zoom range. Offer **Note size**, **Measure spacing** and **Automatic line breaks** independently. Remember choices by device and orientation. Preserve a larger preferred size and never reduce it automatically when a level changes. Practising standard print is optional and has no bearing on promotion.

* Measure available width after margins, clefs, key and time signatures, controls and safe areas. For each bar use the larger of the preset width and the actual space required by aligned onset groups, printed symbols, cue lanes and breathing room at both ends. Test with at least half a staff space of clearance to bar lines. Allow more space for accidentals, labels, clustered notes and beams. Align the two staves to the same time grid. Never move a note when removing its guide.
* Pack whole measures within the width and preset cap. Use measured space for landscape phones and portrait tablets. With 660 usable pixels and uncomplicated bars the three presets fit two, three and four bars respectively. With 270 usable pixels each fits one. A two-bar study never gains filler measures. Show fewer systems before shrinking either staff. Keep a move and its landing together when possible. Offer a lead-in preview at unavoidable turns.
* If even one measure cannot fit, provide a continuous horizontal reading strip or a user-selected fit preview. Do not silently crop, cover the keyboard, compress noteheads or break the musical contract. Never scroll abruptly during an assessed attempt. Keep the current beat, help state, material and time on rotation or zoom. An interrupted timed check becomes practice. Use the same layout for training and transfer unless testing layout itself.
* Acceptance covers a short melody at all three sizes, two staves, rests, a key signature, hand travel across a system, clustered eighths and text enlargement. Measure actual head size and bar widths in addition to capturing screenshots. Check reading distance with the player. A smaller glyph or an extra line is never a skill in itself.

### Position changes are authored events

The position is the intended keyboard window for one hand. An **interval** compares two written pitches. An **extension** reaches outside the window and returns. A **relocation** establishes a new window for the next group. A thumb crossing or finger substitution describes a technique. These may coincide but carry different meanings. A fifth from C4 to G4 can stay put. A second from G4 to A4 can lead into a new position. Inferring a move from leap size, a finger number or a bar counter is unreliable.

* Levels 01–11 have **zero** relocations, extensions, crossings or substitutions within a study. Each hand has a declared start window. A different window between studies is a new starting task. During a hand relay, give middle C to just one hand and leave the other hand clear of it. Use explicit separate drills for extensions, crossings and substitutions later, never a random embellishment. In 13–20 enable only previously introduced events that the study lists. A change of harmony does not authorise a move.
* At 12A preview both positions on a silent keyboard, then locate the destination after two beats of rest. At 12B use a one-beat rest and then no rest, in separate variants. For a move without a written rest, design a detached release with usable travel time or a reviewed fingering transition. At 12C alternate directions and hands across studies, then move one hand over a stationary held note in the other. At 12D use one unmarked move in ordinary notation, then a return. Introduce wider travel or simultaneous relocations only in a dedicated extension lesson. One move is enough initially.
* Example in 4/4, RH only, all notes quarters. Bar 1 C4 D4 E4 F4. Bar 2 E4 F4 G4, quarter rest. Bar 3 A4 G4 F4 E4. Bar 4 D4 E4 F4 D4. Start C4–G4, prepare on beat 3 of bar 2, travel on the rest, land on A4 with suggested finger 5 in D4–A4 on bar 3 beat 1. The next group continues in the new window. A later test changes the melody and event location. A physical alternative fingering can be valid.
* Author each event with hand, source and destination windows, signed distance, last old attack, preparation beat, travel time, first new attack, expected pitch, optional reviewed landing finger, subsequent group and cue policy. Check occupancy, release of the moving hand, reachable span, non-crossing and the same constraints across line and page breaks. Keep the destination visible during preparation. Reserve at least two subsequent attacks in the moving voice before another move or the ending.
* First show the destination window in preview. During guided play show a small bracket over the rest and the destination, then only an advance cue, then nothing. Never use a bare arrow already used for a finger change. Offer a checkpoint reached by touch or MIDI, followed by a continuous reading.
* For MIDI record first destination pitch, onset error, extra or missed attacks before and after the move and recovery over the next two attacks. Compare with a similar stationary passage. A key event cannot establish actual hand, fingering or motion. Ask the pianist or teacher whether the planned move was comfortable. If the bound is unsafe or ambiguous, offer a smaller move and keep the attempt as practice.

## 3. What the learner sees

### Entry, placement and daily practice

1. Keep **Mobile** and **With piano**. On entering Sight-reading, show **Continue reading**, **Find my starting point** and **Custom reading**. On first use, replace Continue with **Start with three notes**. Remember the choice. Never change existing routines or start a diagnostic automatically.
2. For placement, ask about notation and available instrument. Try up to four unseen, progressively chosen probes, roughly three minutes. A typical route is one short line in each clef, a hand relay or sustained bass, then a short excerpt with rhythm or a planned move. When an earlier skill is weak, simplify that skill. Offer a harder probe to experienced readers. Mark untested areas as unknown. Give a recommended starting point with a reason and let the learner override it.
3. **Today** can offer one optional five-minute reading block, scheduled or inserted into a routine. Resolve “next reading” at start and freeze its content on first display. An explicitly chosen level stays pinned. Existing quick practice remains separate. Mobile review suggests skills the learner can actually practise away from the instrument.
4. The path shows five chapters of four levels. The chapter names are First notes (01–04), Two hands (05–08), Pulse and movement (09–12), Keys and harmony (13–16) and Reading pieces (17–20). Keep the current one expanded with the last result, the next change, progress toward independent reading and one large **Continue** action. A skill view shows pitch by clef, intervals, pulse, hand coordination, hand travel and pattern recognition. Show the observed basis and date on demand.

**Five minutes at level 08** (budgets are suggestions, the player may stop early)

| Time | Activity | Learner experience |
|---|---|---|
| 0:00–0:40 | Recall | Locate C3 and G3. Read a new short bass-only line. |
| 0:40–1:20 | Prepare | Count four steady beats. Trace the upcoming bass change silently while tapping the pulse. |
| 1:20–2:30 | Guided study | Play a four-bar melody over C3, C3, G3, C3. Show just the two changes. Offer LH alone if needed. |
| 2:30–3:30 | Less help | Use different music. Show only the starting note during preview. Let the player continue after a mistake. |
| 3:30–4:35 | New reading | Silent preview of up to 30 seconds, count-in and one uninterrupted take of a fresh equivalent score. No model playback. |
| 4:35–5:00 | Reflect | “You kept the melody moving. The bass arrived late in bar 3.” Offer **Practise bass changes** or **Next reading**. Only use measured wording when supported. |

### Teach one concept inside the score

Every study has one plain-language goal, a concept the learner can open, a target within the score, an observable action, and a next step. For example, “Find every F in the second bar.” Link the explanation to the actual note, beat, marking or destination in this study. Use a short original example and optional sound. Store the concept separately from each generated instance. Offer **Review concepts** on the path, searchable by name or symbol, with **Try a new example** and a return to the same place.

1. **Before playing.** Introduce a new concept once in a small panel next to the score. Give its name, what to notice and a single action. Highlight one example. The learner finds the next occurrence, taps a beat, chooses the next written bar or tries the gesture. Provide equivalent keyboard navigation and a spoken description. A wrong answer gets one more clue, then an explanation, without losing progress. Skip, revisit or choose a simpler example.
2. **While playing.** Collapse to a quiet goal label and one optional cue. No pop-ups or new text while the clock runs. During training, open a tip from the selected symbol or the help button while paused. Re-enter with a count-in. Keep the score geometry fixed and the next group visible. In a check, opening instructional help converts the attempt to practice. Never hide a printed dynamic, articulation, repeat or direction when hints are withdrawn.
3. **After playing.** Show one observation and one choice. “You found both pairs. The beat after the second pair came late. Clap that bar or try another melody at the same pace.” Ask for a self-check instead if the evidence is missing. Keep recognition, following the sign during play and independent application separate. A concept can be familiar to the eye while it is still difficult to perform.

### A second strand across the twenty levels

Introduce the following as short lessons on music whose notes are already familiar. The level number is the earliest suggested encounter after the main skill is comfortable. Teach each new marking separately. Keep the first pitch and rhythm lessons simple. Include core signs in a later reading after teaching them. Let learners revisit a particular concept directly. An optional technique study never blocks the next level.

| Level | Tip or question for the learner | Goal for that lesson |
|---|---|---|
| 01 | “Where is middle C?” | Locate it, then read a step away. |
| 02 | “Find F between the two dots of the bass clef.” | Find each return to F without naming every note. |
| 03 | “What stays on a line or in a space?” | Find the third, then play it in a different cell. |
| 04 | “Can you count through the rest?” | Re-enter on the next beat. In a separate study, play the same shape softly and loudly at p and f. |
| 05 | “Where do the repeat dots send you?” | Follow one simple repeat. Begin with two written bars played twice. |
| 06 | “Which note has a dot above or below it?” | Separate a staccato note without shortening the pulse. Contrast a duration dot later. |
| 07 | “Can the melody stand out over this held note?” | Balance the hands by ear without releasing the bass early. |
| 08 | “Where does the sound begin to grow?” | Shape a crescendo and later a diminuendo without changing tempo. Add mp and mf as separate contrasts. |
| 09 | “Which note needs an accent?” | Emphasise the indicated attack without rushing the next entry. |
| 10 | “Where do two notes share one beat?” | Locate each pair and land on the following beat. |
| 11 | “Which ending do you take the second time?” | Navigate first and second endings, first on familiar 4/4 music. |
| 12 | “Where can you release before moving?” | After learning the shift, practise a short legato slur in a separate stationary phrase. |
| 13 | “Where will you stop on the return?” | Follow D.C. al Fine to the beginning and finish at Fine on the return. |
| 14 | “Which sign marks the restart?” | Follow D.S. al Fine back to the segno. |
| 15 | “Where does the pedal change?” | Recognise pedal and release marks, then listen for a clean harmony change. Offer a pedal-free alternative. |
| 16 | “Where does the pulse become flexible?” | Introduce a fermata, then ritardando and a tempo in separate studies, with a clear re-entry. |
| 17 | “Should this sound again or continue?” | Contrast tie and slur. In a separate rhythm lesson, decode a measured single-note tremolo. |
| 18 | “Where are the two big beats?” | Group 6/8 in two, then locate the main accents. |
| 19 | “When do you enter before beat one?” | Count a pickup. Teach syncopation and D.S. al Coda in separate short studies. |
| 20 | “What will change when the phrase returns?” | Preview a short form and follow familiar directions independently. Offer alternating tremolos, ornaments and octave signs in separate extensions. |

### Separate the musical goals

* **Find a rhythm.** Offer a choice of taught patterns such as a rest on beat two, an eighth-note pair or a dotted figure. Search visually, point to each match, clap and play. Compare durations and metrical placement independently of pitches. If the task allows a motif on any beat, accept it wherever it occurs. Avoid ambiguous prompts and highlight missed matches only after the learner responds. This prepares reading. It is not a first-reading check.
* **Play shorter values.** In 4/4 at quarter = 60, play C4 D4 E4 D4 as quarters. Next use C4, D4–E4 as a pair on beat two, D4, C4. Count “1, 2 and, 3, 4”. Both bars last four seconds. Add the pair at another location on a new score before increasing speed. An optional later sixteenth study uses an eighth followed by two sixteenths on one beat, one hand and no simultaneous bass attack, within the level 17 cap. Reserve denser figures for separately defined variants.
* **Play at a faster tempo.** Allow a learner-selected target, for example quarter = 72. After two successful unfamiliar readings at 60 with a comfortable pulse, offer 64 on equivalent material, or let the player stay at 60. Keep the hand, position, metre, rhythm mix, length, support and print stable. Never accelerate mid-piece. If the next tempo causes stops, return to the previous comfortable pace or practise the cell. Keep a separate line such as “Reading independently at 60 · Trying 64 · Goal 72”. The suggested four-beat increment and the number of successes are pilot choices. Do not equate BPM with a level. Keep comparisons within a beat unit and matching task. Replaying a known score faster is practice.
* **Read more independently or for longer.** Remove one hint on new music, or extend a familiar texture by two bars within the length budget. Never change all of speed, rhythm, length, hand movement and help together. When selecting a goal, explain which variable will change and what stays familiar. Give learners access to earlier concepts regardless of their current level.

### How to interpret symbols and judge the result

* **Dynamics and articulation [13].** Keep the original direction visible. On a familiar figure contrast p and f, then try a hairpin. Ask the learner to listen. When a keyboard transmits useful velocity data, relative changes on comparable notes may support a descriptive observation. No universal velocity thresholds. For staccato and legato, release and pedal signals can be ambiguous. The pianist or teacher judges musical quality. A dot beside a note affects duration. A staccato dot above or below affects articulation.
* **Pickup [15].** In a 4/4 example with a one-quarter pickup, count 1, 2, 3 and enter on 4. The next downbeat starts the first complete bar. Store the actual partial length and phase. Do not score the count-in as silence, add a spurious beat or infer a missing note. Use a matching shortened final bar where the composition calls for it.
* **Repeats, endings and coda [14].** Teach the route first. A four-bar example with common bars 1–2, ending 1 at bar 3 and ending 2 at bar 4 plays 1, 2, 3, 1, 2, 4. In a separate six-bar example place the segno at the start of bar 2, To Coda at the end of 3, D.S. al Coda at the end of 5 and Coda at 6. The route is 1, 2, 3, 4, 5, 2, 3, 6. Show a temporary preview, then ask for the next bar without a hint. Preserve the printed numbering and track each performed occurrence. Count repeated bars for continuity and navigation, but only first visits for fresh decoding. Require a different score for confirmation. A printed repeat is part of one take.
* **Tremolos [16].** Begin with an explicitly measured single stroke on a quarter and compare with two repeated eighths. Expand the abbreviation during explanation. Test it later in its original form. Count sounding attacks against the event budget. Distinguish repeating one pitch, alternating two written pitches and a trill. Specify measured or free execution explicitly. Unmeasured tremolos and technically demanding variants are optional recognition and listening material. No prescribed attack count for unmeasured playing.
* **Flexible time.** Use a marked tempo curve or suspend strict timing from the fermata or expressive instruction through the agreed restart. Check the subsequent re-entry and continuity where observable. Never count an intended hold as a breakdown. If the event cannot be judged reliably, ask the learner and display that source.

### Cues and their removal

Use one teaching layer at a time in a reserved lane outside the staff. Preserve spacing when a cue is removed. Avoid covering accidentals, beams, rests, stems or finger numbers. Keep the forthcoming group visible on narrow screens. A button can restore the last layer without restarting. Show the current support state in words. Never remove an aid unexpectedly during a phrase.

| Task | Full help | Reduced help | Ordinary notation |
|---|---|---|---|
| Find pitches | Names below every note of a two-bar model, plus a separate preview of the keys | Starting note for each hand, then a landmark only at a new entry | No supplied names, answer keys, lights or spoken pitches |
| Read motion | Repeat, step or skip between noteheads | A directional ordinal such as ↑3rd on the target leap, later just a marked pair | Learner finds the motion independently |
| Count | Beat numbers under a one-note rhythm, subdivisions as needed | First beat of each bar, then count-in only | Holds and rests have their printed durations |
| Coordinate | Preview bass entries and line up simultaneous attacks | Mark only where the bass changes | Both staves stay readable together |
| Prepare a move | Keyboard preview, preparation bracket and landing note | Bracket before the move, then preview only | Read a different melody in the same movement family |
| Read groups | Bracket a repeated cell and sing or clap it | Ask which ending changed before playing | Identify a return or variation afterwards |

Keep the current visual guide and lights available in Custom. Allow a guided preview, self-paced decoding or continuous play in the path. Separate a location aid from a hint that gives an answer. Enable optional pulse audio during training. In the independent check default to count-in only with the chosen pace, a stationary score and feedback after the take. If a click or moving guide is retained, label the timing support and keep that evidence in a separate practice pool. The independent pool uses a count-in only. Zoom, contrast, text size, reduced motion and accessible equivalents of the printed notation remain available. No score penalty for accessibility preferences.

**Fading policy to pilot.** After two comfortable guided readings of different examples at the current support level, offer one less cue on the next study. A learner may always try a fresh independent check. If two attempts struggle on the same event, restore only the relevant prompt, isolate a simpler example and return to new music. Restore cues by skill, never reset the entire path. An in-check hint, model playback or restart changes that attempt to assisted practice immediately. Keep its time, allow completion and offer another score later.

## 4. Progress and decisions

**States**: New → Guided → Reading independently → Confirmed. A later reminder can coexist with Confirmed. No lost levels for a bad day. The path makes a recommendation and permits exploration. Keep separate records for mobile skills, measured piano and self-reported piano. At each chapter end offer a short, previously unseen, human-reviewed miniature with a different contour, texture or layout, using only taught skills. Retest on a second day. A failed transfer suggests targeted work and leaves earlier results visible.

### Evidence by input

| Input | What counts | Limit |
|---|---|---|
| Mobile names | First answer for written pitch naming according to the available controls | Class-only matching cannot prove octave, spelling or motor execution. |
| Touch keyboard or tap | Exact visible key, direction or rhythm when the task can measure it | Keep single-hand tasks. Do not award physical two-hand or relocation proficiency. |
| Acoustic or manual piano | Three answers after a new score. “Did I keep going?”, “Did I find the written notes?”, “Did I manage today's change?” Each offers Yes, Sometimes or Not yet. | A fully usable self-assessed path. Store the answers, never a fabricated accuracy. A teacher can review them with the learner. |
| MIDI | Pitch with octave, grouped attacks, relative timing, omissions, additions and releases when reliable | No automatic judgement of fingering, actual hand movement, gaze, tone quality or musical expression. Isolate latency or pedal uncertainty. |

### Proposed rule for the pilot

* **Eligible check.** Reserve a new score on display. A first silent preview is part of the attempt. No played example, prior study, fresh start on the same music, coaching overlay, correction stop or repeat. Keep a fingerprint of musical content across seeds and presentations. Also reject near-identical whole phrases in checks. Rehearsing a motif in different music is desirable. With a tiny pool, vary contour or order within the contract and flag insufficient fresh material instead of claiming novelty.
* **Pitch.** Count correct first pitches against expected attacks per voice, including omissions in the denominator. Match once per slot, never reward a correction retroactively. Report additions separately. **Pulse.** Count groups starting on time against expected onset groups. Use monotonic matching, rhythm-aware boundaries and device latency calibration. As an initial simple-metre tolerance, try ±¼ beat, capped below half the neighbouring onset distance. For click-free takes compare with a bounded local pulse estimate across neighbouring beats. Separate gradual tempo drift from a pause. Never stretch a gap to hide a missed entry. Report tempo adherence separately from pulse stability and pitch. Chord spreads need their own tested tolerance. Count the initial attack of a sustained or tied note once. At 04, 07, 11, 16 and 17 check relevant holds and rests, including early releases, re-attacks and silence in the resting voice. Where release, pedal or voice evidence is ambiguous, ask the learner about that specific event.
* **Continuity.** Finish without restarting or an unplanned interruption longer than one beat beyond the expected entry. Exclude written silences and sustains. Show where playing resumed. **Target event.** Check both the approach and the target. Each designated opportunity must succeed. At 08 both changes must arrive correctly on the first attack and in time. At 12 require a correct on-time first landing without stopping and the next two written attacks correct in the moving voice. Ask about comfort separately. A high RH average cannot compensate for missing all the bass changes.
* **Provisional success** for measured piano: at least 90% first pitches, 80% on-time groups, at most one extra attack per eight expected (round down), continuity and the focal event completed. For short examples join fresh miniatures until there are at least 16 expected pitches and two target opportunities in a check. Show counts on small samples. Where a target cannot be measured, add the specific learner check. For manual piano use three Yes answers. Do not pool automatic and manual data or average unlike tasks. If manual reporting switches to MIDI or back, preserve each track and let the player choose the next level without redoing the path.
* **Recommendation.** After two successful independent checks on different music at a comparable tempo, suggest the next step immediately. **Confirmation** requires three successes in the last four eligible checks (minimum three attempts) on at least two practice dates, including a success on a later date. A chapter also requires its fresh reviewed miniature. Require coverage of all core variants before confirmation, including both hands or directions, stages 12A–D and both key signatures at 13 where relevant. Assisted drills show exposure only. Sample the target variants in independent checks. When one is missing, choose that variant next. A missed day never counts against the learner. Examples, thresholds, cue withdrawal, intervals between checks and counts are provisional.
* **Example.** Day 1, two new performances succeed. Show “2 of 3 readings · Try level 9 · Confirm level 8 another day.” Repeating either piece adds practice only. On day 3, 18/20 first pitches and 14/16 on-time groups, one extra attack, continuous play and both bass changes on time satisfy the trial rule. With neither bass change, offer a four-bar bass study instead. A disconnect pauses and preserves the attempt as practice. It creates no missed notes. An unfinished test remains inconclusive.
* Revisit a newly confirmed skill on later sessions, initially after roughly two and seven days. Use new examples, then alternate earlier and current skills. Reduce tempo before changing musical content if timing alone is difficult. Offer an easy restart after a long break.

## 5. Engineering and content scope

**Lesson content and playback order.** Version each concept, its translated tip, target selectors, acceptable answers, optional model, reduced cue, goal and evidence policy. Validate the response against the generated study. Keep a separate, bounded list of performed occurrences linked to written bar and event IDs. Resolve repeat counts, ending passes, jumps, active return state and stops before playback. Reject loops, ambiguous destinations, unplayable joins, unexpected position changes and routes outside the duration budget. Preserve pass number and pending jump on pause, rotation and resume. Time the metronome, pagination and answer matching against the same route. Do not double elapsed time, sight-reading credit or session records. Store the chosen objective and each attempted tempo with the beat unit. Recheck aid withdrawal and visual spacing with dynamics, slurs, pedal marks and ending brackets.

1. **Curriculum data.** Define versioned skill prerequisites, level and lesson identifiers, objectives, permitted inputs, rhythms, key spellings, exact per-hand pitch sets and starting windows, maximum melodic distance, event quotas, texture, tempo unit, form and assessment tasks. Keep profile level, block range, rhythm preset and legacy template identifiers stable. Use a separate optional path reference on a reading block.
2. **Study generation.** Use a reviewed phrase bank plus a deterministic local generator. Plan cadence, motif, variation, rhythmic cells, hand windows, harmony and explicit events before filling notes. Include simple songs, marches and dances. Preserve the seed, generation version and actual written events. Reuse tonal targets and selected patterns. Validate the whole score across every bar, system and generation boundary. Reject accidental leaps, unmapped moves, impossible holds, missing targets and incorrect bar sums. Retry within bounds, then use an unused checked item or offer training. Never widen a contract silently.
3. **Notation and playback.** Extend the pitched-note model, renderer and snapshot validation to represent rests, ties, per-staff voice groups, dyads, pickups and compound metre. Derive time from notated units with explicit beat grouping, including metronome and count-in. Use VexFlow positions for independent cue lanes. Keep pagination stable when aids toggle. Respect existing floating controls. Separate reading feedback from latency-sensitive audio scheduling.
4. **Assessment and continuity.** Create an attempt reference with study fingerprint, initial exposure, mode, assists used, tempo, completion, focal events, compact outcomes and confidence source. Keep comparable summaries and derived recommendations local. Avoid storing a raw continuous MIDI stream. Persist exact in-progress music, hand windows, cue state, clock and state of the attempt through rotation, block switch, pause and relaunch. Make saves idempotent.
5. **Notebook.** Extend validation, editing, export, backup, restore and merge together. An old reading block opens unchanged as Custom. Older progress can suggest initial settings but cannot award new levels. Editing a performed block preserves its prior result as partial and starts new content separately. Recompute from surviving valid attempts after edits or deletions. Resolve cross-device duplicates by stable attempt ID and content exposure. Gate incompatible older-client writes until forward retention is tested. Preserve notebook IDs, works, PDFs, annotations, recordings and elapsed time.
6. **Surfaces.** Cover preparation, Today, routine planning, session overview, generated practice with keys/names/piano, finish, Progress and the saved history shown in Calendar, lessons, Today and dialogs. Keep a single saved-session presentation through `src/companion/saved-session-card.js` and its stylesheet. Give it a compact reading result, source and link to detail. Keep new actions in the active flow. Update translations for English, Spanish, Catalan, German and Hungarian, including spoken labels, notation preferences and long strings.
7. **Real music.** Start with original or rights-cleared miniatures, with editorial review for fingering, reach, musicality and comparable difficulty. Reserve separate examples for assessment. Later, use `musicxml-analysis.js` descriptors and `musicxml-follow.js` as aids for human selection. Semitone distance is not a written interval. Leave PDF interpretation, automatic grading of imports, microphone scoring, eye tracking and teacher accounts outside the initial scope.

### Delivery and acceptance

| Review point | Deliverable if approved | Exit evidence |
|---|---|---|
| Editorial review | Paper examples for 01, 03, 07, 08 and 12, each guided, reduced and unfamiliar. Include a stationary fifth and a moving second. | A piano teacher checks spelling, reach, alternatives and actual progression. Learners can explain the cue. |
| First playable pilot | Levels 01–08, first exposure, counting, hand relay, sustained bass, manual and MIDI paths, mobile drills, basic progress. Explicit zero-move validation from day one. | No surprise travel or inaccessible exercises. Recovery, interruptions, ordinary notation and transfer tested. |
| Position and rhythm review | Levels 09–12, deliberate position events, separate hand and combined variants. | Event logs, held bass, crossover between systems and feedback checked with physical piano. |
| Intermediate path | Levels 13–20 and five end-of-chapter readings. | Meter, chord, tie, harmony and reviewed-repertoire checks pass. Separate results by ability and input. |
| Release candidate | End-to-end notebook, translations, offline use and accessibility. Manual describes only verified behaviour. | Restore and merge fixtures, old-session regression tests, dated synthetic browser captures in both phone/tablet orientations, separate native and physical-device evidence. |

**Evaluation plan.** First run a formative pilot with approximately 6–8 beginners and 6–8 intermediate readers, including adults, acoustic players and MIDI users. Compare current Custom with the path using counterbalanced equivalent sets and equal playing time. Keep baseline, immediate and one-week unseen checks distinct, use ordinary notation and a blinded teacher rubric where feasible. Collect permission for any research data. Test a targeted cue against no cue on matched training pieces. Track independent completion, pitch, pulse, interruption, recovery after travel, manual confidence and requests for help. Record cue comprehension, fatigue and whether learners can describe their next step. A small pilot informs the next iteration. It cannot establish efficacy. Expand only if unassisted performance is at least maintained, users understand progression and no group is excluded. Revise any cue that improves guided scores alone.

**Regression suite.** Generate at least 1,000 seeds per lesson variant and test every invariant, including disallowed events, boundary intervals, identical seeds, exposure deduplication and fallback. Test a wrong note followed by a correction, silence after a tie, late correct pitches, extras, chord spread, repeated keys, latency, no MIDI, loss and reconnection, hint toggling, day boundaries and duplicate backups. Extend the existing hand-position, mobile-range, practice-timing, guide, self-paced, MIDI, metronome, progress, saved-card and notebook suites. Check narrow widths, both themes, large text, reduced motion, accessibility labels and collision-free page turns. Keep review evidence separate from product acceptance.

## 6. Sources

1. [Biaggi, 2026. Music-Reading Fluency at the Piano for Beginning Children](https://doi.org/10.1177/87551233261473259). Literature review, abstract.
2. [DiCienzo, 2019. Middle C and mixed intervallic reading](https://piano.uottawa.ca/people/alumni_eng/). University of Ottawa thesis abstract under Alessandra DiCienzo.
3. [Faber Piano Adventures, Primer, Q&A 6 and 12](https://pianoadventures.com/piano-books/basic-piano-adventures/primer/q-and-a/).
4. [Faber Piano Adventures, Level 1, Q&A 4–9](https://pianoadventures.com/piano-books/basic-piano-adventures/level-1/q-and-a/).
5. [Heumann, Piano Junior, Pedagogical Overview, pp. 5–8](https://schott-production.s3.eu-central-1.amazonaws.com/media/Landingpages/Piano_Junior/PJ_Pedagogical_Overview_engl-Neu.pdf#page=5).
6. [Mishra, 2016. Rhythmic and melodic sight reading interventions. Two meta-analyses](https://doi.org/10.1177/0305735615610925). Abstract.
7. [Pike and Carter, 2010. Employing cognitive chunking techniques to enhance sight-reading performance](https://repository.lsu.edu/music_pubs/40/). Research summary.
8. [Perra et al., 2021. Review on eye-hand span in sight-reading of music](https://doi.org/10.16910/jemr.14.4.4).
9. [Gudmundsdottir, 2010. Pitch error analysis of young piano students’ music reading performances](https://doi.org/10.1177/0255761409351342). Abstract.
10. [Royal Conservatory of Music, Piano Syllabus 2022, pp. 125–126](https://teacherportal.rcmusic.com/getattachment/57f3734d-97e5-4777-b67e-4b1111ee31a3/piano-syllabus-2022-edition.pdf#page=125). Reading examples.
11. [ABRSM, Practical Piano 2025–2026, printed pp. 15–16](https://www.abrsm.org/sites/default/files/2024-06/Piano%202025%20%26%202026%20Prac%20syllabus%2020240524_access.pdf#page=16). Preview and graded requirements.
12. [Rogers, 1991. Effect of Color-Coded Notation on Music Achievement](https://doi.org/10.2307/3344609). Wind players, abstract.
13. [Hart, 2024. Dynamic Markings, Articulations, and Slurs](https://openbooks.macewan.ca/introtomusictheory/chapter/dynamic-markings-articulations/). MacEwan University.
14. [Hart, 2024. Repeats](https://openbooks.macewan.ca/introtomusictheory/chapter/repeats/). Endings, D.C., D.S., Fine and Coda.
15. [IHSMA. Guidance on Numbering Measures](https://ihsma.org/wp-content/uploads/2018/10/Guidance-on-Numbering-Measures.pdf). Pickup measures.
16. [Steinberg. Tremolos](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_tremolos/notation_reference_tremolos_c.html). Notation reference. Sources 13–16 explain conventions. They do not establish a teaching sequence.
