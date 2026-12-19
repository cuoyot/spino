# Guided reading music · SPino 7

19 December 2026 · Working catalogue for the build after Android beta 2 (158).

The [core collection](../src/reading/tunes-library.js) has **65 short teaching scores**. It contains 25 adaptations and 40 new miniatures. The [nursery collection](reading-repertoire-sources.md) adds 20 adaptations. The combined 85 scores cover all 52 variants across 20 levels. Of those scores, 43 work with the on-screen keyboard. The others need a piano for a hand relay, two voices, a chord or a shift.

These are short models for guided practice. They include excerpts, simplified rhythms, new endings and accompaniments. A student can hear and repeat the same setting as support fades. The independent reading uses unfamiliar music. A different language, tempo, hand assignment or accompaniment does not add another title to the count.

## Core melodies

The 22 entries grouped under `traditional` include folk tunes, nursery songs and historical popular songs with known composers. The three entries grouped under `classical` are instrumental themes. Names and links below identify the source melodies. The practice settings were written for SPino, with no imported lyrics, audio, illustrations or contemporary teaching editions.

| Level | Source melody or work | Arrangement |
| --- | --- | --- |
| 3 | Beethoven, Symphony No. 9, Op. 125, finale, *Ode to Joy* | Open on E, reach G and C, then articulate the ending in even quarters. |
| 3, 4 | *Frère Jacques* and *Au clair de la lune*, both in [Widor’s children’s collection](https://imslp.org/wiki/Vieilles_Chansons_et_Danses_pour_les_Petits_Enfants_%28Folk_Songs%2C_French%29) | Repeat the opening third in the round. Sustain the last C of the French song. |
| 4 | *Mary Had a Little Lamb*, *Lightly Row* or *Hänschen klein*, *Hot Cross Buns*, *Summ, summ, summ*, *Alle meine Entchen* and *Go Tell Aunt Rhody* | Shorten the melodies to four bars. Use the closing phrase of *Alle meine Entchen*. Space the calls of *Hot Cross Buns* with rests. |
| 5 | *Twinkle, Twinkle, Little Star*, the French air *Ah ! vous dirai-je, maman* also used in Mozart’s K. 265 | The left thumb takes middle C. Keep the right hand over D–A throughout. The related nursery songs on this air count once. |
| 5 | *Old MacDonald Had a Farm* | The left hand picks up G–A–A–G. Transfer the answer to the right on E. |
| 7 | *Three Blind Mice* | Put the descending three-note figure over a sustained low C. Join the figures with a passing D. |
| 9 | James Lord Pierpont, [*Jingle Bells*](https://www.loc.gov/item/2023812429/), originally published as *The One Horse Open Sleigh* in 1857 | Set the familiar refrain above a repeated C bass. |
| 9 | *When the Saints Go Marching In*, *Rain, Rain, Go Away* and the seven-note *Shave and a Haircut* cadence | Align the melody with two bass attacks per bar. |
| 10 | Stephen Foster, [*Camptown Races*](https://www.loc.gov/item/2011564470/), 1850 | Adapt the opening with two pairs of eighth notes and a short answer. |
| 11 | *Kuckuck, Kuckuck, ruft’s aus dem Wald* and John Henry Hopkins Jr.’s *We Three Kings* | Keep the call and the carol in three. The second uses the first phrase transposed to D minor. |
| 12 | *Los pollitos dicen*, [Spanish-language nursery melody](https://mintic.gov.co/colombiaprograma/847/articles-407407_recurso_1.pdf) | Read the opening five notes, release the last G early and move to D–A so finger 5 lands on A. |
| 16 | Beethoven, Symphony No. 5, Op. 67, opening | Transpose the two calls to D minor. Hold a dyad under each call in four-beat measures. |
| 17 | *London Bridge Is Falling Down* and Dvořák, Symphony No. 9, Op. 95, *Largo* | Short dotted figures in a single position. |
| 18 | *Row, Row, Row Your Boat* and Franz Xaver Gruber’s *Stille Nacht*, 1818 | Join the opening and closing of the round without its high middle section. Use the first two calls of the carol. Feel two pulses in each 6/8 bar. |

The 40 original scores fill specific teaching needs. For instance, *Tarantella by the Sea* teaches two groups of three eighths in one hand. *Tarantella of the Bells* adds a left-hand pulse to a new melody. The two level 20 miniatures return to their opening pattern in a new position, with a change from soft to loud.

## Adding music

Keep each negative seed stable for saved notebooks. Write a new entry for a revised score. Specify each hand’s starting range, all positions and the notes on both sides of any shift. The compact notation is described at the top of the core collection. Every score passes the same duration, event density, hand span and shift checks as generated music.

Run `node --test tests/reading-tunes.test.js`. It checks coverage, unique titles, unique musical fingerprints and repeated melodic contours across transpositions. It also checks the two hand relays, reconstructs a two-shift study and compares synthetic MIDI performances with every written target. Musical phrasing and ergonomics still merit review at the piano.
