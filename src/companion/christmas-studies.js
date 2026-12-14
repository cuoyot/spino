const labels = ["Warm up · 2 min", "Practise · 5 min", "Check · 3 min"];
const studies = {
  'christmas-deck-the-halls-easy': [
    "Keep the dotted opening crisp.",
    "Play bars 5–8 as a softer echo.",
    "Play the echo twice. Can you soften the bass without losing the pulse?",
  ],
  'christmas-deck-the-halls-intermediate': [
    "Bounce lightly off beats two and four.",
    "Keep the two short notes in bar 4 distinct.",
    "Record the phrase. Can you hear the melody above each offbeat chord?",
  ],
  'christmas-we-wish-you-a-merry-christmas-easy': [
    "Count two beats before the first G.",
    "Let the short pickup lead to the next downbeat.",
    "Join the phrases without adding a beat before the pickup.",
  ],
  'christmas-we-wish-you-a-merry-christmas-intermediate': [
    "Keep the left hand buoyant.",
    "Give the first beat a little more weight.",
    "Play with both hands. Can you sing the tune over the lighter beats?",
  ],
  'christmas-o-holy-night-easy': [
    "Keep counting through the held notes.",
    "Let the bass lead you into each new phrase.",
    "Count aloud through each long note and check that the next entry lands on time.",
  ],
  'christmas-o-holy-night-intermediate': [
    "Let the left hand flow evenly under the dotted rhythms.",
    "Change pedal with the harmony.",
    "Try the phrase without pedal, then add pedal and listen for blurred changes.",
  ],
  'christmas-carol-of-the-bells-easy': [
    "Use one small wrist motion for each group of four notes.",
    "Let the last bass note ring.",
    "Repeat softly. Does each group still have four clear notes?",
  ],
  'christmas-carol-of-the-bells-intermediate': [
    "Keep the ostinato close to the keys.",
    "Build intensity without speeding up.",
    "Record two passes at different volumes and compare their duration.",
  ],
  'christmas-angels-we-have-heard-on-high-easy': [
    "Shift your hand before each falling run.",
    "Sing the top line while the bass moves in half notes.",
    "Play the descent twice. Can you move your hand without breaking the line?",
  ],
  'christmas-angels-we-have-heard-on-high-intermediate': [
    "Play the opening as a distant echo.",
    "Keep the answering left hand quieter than the tune.",
    "Alternate hands, then play together and listen for a softer answer.",
  ],
  'christmas-jingle-bells-c': [
    "Find the printed finger numbers in bars 1–2. Play the tune slowly and let your left hand rest between entries.",
    "Loop bars 5–8. Count four beats aloud and release each bass note when the rest begins.",
    "Play bars 17–20 twice. Can you keep the repeated notes even while the bass holds still?"
  ],
  'christmas-jingle-bells-g': [
    "Play the left-hand chords in bars 1–2 alone. Keep each attack light and release both notes together.",
    "In bars 5–8, play the upper melody alone, then add the lower chords quietly. Prepare each new chord before the beat.",
    "Read the clef change in bar 17. Can you start the refrain softly and keep the pulse through bar 20?"
  ],
  'christmas-good-king-wenceslas-g': [
    "Play the bass chords in bars 1–4. Hold the dotted notes for three beats and change on beat four.",
    "Loop bars 9–12 softly. Follow each accidental in the lower staff and keep the melody connected above it.",
    "Play bars 13–16 twice. Can you shape the crescendo into the loud chord and make the last bass change smoothly?"
  ],
  'christmas-silent-night-eb': [
    "Read both staves in bass clef in bars 1–4. Shape the rising figures over the sustained bass before adding pedal.",
    "At the treble clef in bar 5, sing the top line, then play it. Add the broken chords below it and change pedal with the harmony.",
    "Start at the forte in bar 21. Can you slow down into the fermata and release the chord cleanly before the quiet return?"
  ],
  'christmas-adeste-fideles-g': [
    "Count the opening pickup as bar zero. Sing the top note of each chord into the first downbeat.",
    "Play bars 2–3 as melody and bass. Add one inner voice at a time and listen for common notes between chords.",
    "Play bars 4–5 twice, then return to the pickup. Can you make the melody clear while all four voices arrive together?"
  ],
  'christmas-joy-to-the-world-d': [
    "Play the top voice of bars 1–2 slowly. Count the short note after each dotted rhythm without rushing.",
    "In bars 3–4 play the outer voices alone. Add the inner voices while keeping the bass steady in two.",
    "Join bars 5–7 to the opening. Can you hear the top line clearly through the held chords?"
  ],
  'christmas-the-first-noel-d': [
    "Count the two opening eighth notes as a pickup in bar zero. Land gently on beat one of the first full bar.",
    "In bars 2–4 play the highest and lowest notes together. Add the middle voices without cutting off held notes.",
    "Loop bars 5–6 and connect them to bar 4. Can you keep three steady beats while the voices move at different times?"
  ],
  'christmas-jingle-bells': [
    'Play bars 1–2 on E alone. Count four beats aloud. Release the first two notes gently and hold the third through beats three and four.',
    'Loop bars 5–8. Tap the two quick E notes at the end of bar 6, then play them. Add F, C and G in the left hand as the chord symbols change.',
    'Compare bars 7–8 with bars 15–16. Play all 16 bars twice. Can you land on G in bar 8 and hold the final C for four beats in bar 16 on both runs?',
  ],
  'christmas-silent-night': [
    'Tap two slow pulses per bar. Count “ONE two three FOUR five six” and play bars 1–2. Let the E ring for the second pulse.',
    'Play bars 5–8 with a connected right hand. Add a low F under each rising phrase and a low C as the melody settles. Keep the bass softer than the tune.',
    'Play bars 9–12 twice. In bar 11, move the bass from C to G on count four. Can you keep both pulses steady and let the last C fade for all six counts?',
  ],
  'christmas-deck-the-halls': [
    'Count “one and two and three and four and” in bar 1. Hold D until the “and” after two, then play C. Repeat the rhythm in bar 5.',
    'Loop bars 3–4. Play A, B, C, A evenly, then listen for F sharp leading to G. Lift both hands for the rest on beat four.',
    'Join bars 9–12 to the returning tune in bar 13. Add the left-hand roots under A7, D and G. Can you play the transition twice without slowing down on the high notes?',
  ],
  'christmas-good-king-wenceslas': [
    'March a steady four beats while playing bars 1–4. Hold the low G in bar 2 for two steps. In bar 4, play C twice, for two steps each.',
    'Practise bars 9–12. Start the descending G, F, E, D softly. Play the left-hand roots G, C, F and C, one per bar, then add the melody.',
    'Play bars 13–16. In the last two bars, change the bass on beats one and three. Can you play C, F, G, C twice with the melody and hold the final note for two beats?',
  ],
  'christmas-we-wish-you-a-merry-christmas': [
    'Count “one, two” and play the opening G on three. Land on the higher C on the next one. Repeat four times, keeping the pickup light.',
    'Start at the first full bar. Play the left-hand roots C, F, D and G on successive downbeats. Add the melody and keep the four quick notes in bars 1 and 3 even.',
    'Loop bars 5–8, counting from the first full bar. Change the bass from F to G on beat two of bar 7. Can you hold C for two beats in bar 8 and play the next pickup on three without pausing?',
  ],
};

export function suggestedStudyMarkup(catalogId, escapeHTML, expanded = false) {
  const steps = studies[catalogId];
  if (!Array.isArray(steps)) return '';
  return `<details class="cp-suggested-study"${expanded ? ' open' : ''}>
    <summary>Suggested study · 10 min</summary>
    ${steps.map((step, index) => `<p><strong>${labels[index]}</strong><br>${escapeHTML(step)}</p>`).join('')}
  </details>`;
}

// Bar zero denotes the pickup. Passages may overlap when checking a full refrain.
const ranges = {
  'christmas-deck-the-halls-easy': [[1,2],[3,8],[5,8]],
  'christmas-deck-the-halls-intermediate': [[1,2],[3,8],[5,8]],
  'christmas-we-wish-you-a-merry-christmas-easy': [[0,2],[3,8],[5,8]],
  'christmas-we-wish-you-a-merry-christmas-intermediate': [[0,2],[3,8],[5,8]],
  'christmas-o-holy-night-easy': [[1,2],[3,8],[5,8]],
  'christmas-o-holy-night-intermediate': [[1,2],[3,8],[5,8]],
  'christmas-carol-of-the-bells-easy': [[1,2],[3,8],[5,8]],
  'christmas-carol-of-the-bells-intermediate': [[1,2],[3,8],[5,8]],
  'christmas-angels-we-have-heard-on-high-easy': [[1,2],[3,8],[5,8]],
  'christmas-angels-we-have-heard-on-high-intermediate': [[1,2],[3,8],[5,8]],
  'christmas-jingle-bells-c': [[1, 2], [5, 8], [17, 20]],
  'christmas-jingle-bells-g': [[1, 2], [5, 8], [17, 20]],
  'christmas-good-king-wenceslas-g': [[1, 4], [9, 12], [13, 16]],
  'christmas-silent-night-eb': [[1, 4], [5, 8], [21, 24]],
  'christmas-adeste-fideles-g': [[0, 1], [2, 3], [4, 5]],
  'christmas-joy-to-the-world-d': [[1, 2], [3, 4], [5, 7]],
  'christmas-the-first-noel-d': [[0, 1], [2, 4], [5, 6]],
  'christmas-jingle-bells': [[1,2],[5,8],[7,16]],
  'christmas-silent-night': [[1,2],[5,8],[9,12]],
  'christmas-deck-the-halls': [[1,1],[3,4],[9,13]],
  'christmas-good-king-wenceslas': [[1,4],[9,12],[13,16]],
  'christmas-we-wish-you-a-merry-christmas': [[0,1],[1,4],[5,8]],
};

export function suggestedBlocks(id) {
  if (!Object.hasOwn(ranges, id)) return null;
  return ranges[id].map(([start,end], index) => ({
    id: 'study-' + (index + 1), kind: 'passage', movement: 1, start, end,
    name: labels[index], cue: '', note: studies[id][index], parent: '', link: '', relation: '',
  }));
}
