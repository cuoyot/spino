const labels = ["Warm up · 2 min", "Practise · 5 min", "Check · 3 min"];
const studies = {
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
