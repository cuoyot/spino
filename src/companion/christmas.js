// Newly typeset melody and chord sheets. Editable notation is in public/christmas/songs.abc.
const license = 'https://creativecommons.org/publicdomain/zero/1.0/';
import { CHRISTMAS_EDITIONS } from './christmas-editions.js';
const melodies = [
  ['jingle-bells', 'Jingle Bells', 'James Lord Pierpont', 'C', 'Refrain', 'Keep the repeated notes light and even.'],
  ['silent-night', 'Silent Night', 'Franz Xaver Gruber', 'C', 'Stille Nacht · Noche de paz · Santa nit', 'Feel two gentle beats in each bar of 6/8.'],
  ['deck-the-halls', 'Deck the Halls', 'Traditional', 'G', 'Nos Galan', 'Play the dotted rhythm slowly and listen for F sharp.'],
  ['good-king-wenceslas', 'Good King Wenceslas', 'Traditional', 'C', 'Tempus adest floridum', 'Count through each long note before starting the next phrase.'],
  ['we-wish-you-a-merry-christmas', 'We Wish You a Merry Christmas', 'Traditional', 'C', '', 'Start on beat three and land on the first beat of the next bar.'],
].map(([slug, title, composer, key, alias, passage]) => {
  const id = 'christmas-' + slug;
  return {
    id, canonicalWorkId: id, title, composer, level: 'Beginner', format: 'Melody and chords', collection: 'Christmas songs',
    keywords: 'Beginner Navidad villancicos Nadal nadales Weihnachten Weihnachtslieder Karácsony ' + alias,
    keyLabel: key + ' major', targets: [key + '-major'], passage,
    reason: 'Play the melody first, then add the chord roots with your left hand.',
    edition: 'Piano · Melody and chords' + (slug === 'jingle-bells' ? ' · Refrain' : ''),
    bundled: true, download: './christmas/' + id + '.pdf', filename: id + '.pdf',
    source: license, licenseUrl: license, licenseLabel: 'CC0 1.0 · No attribution required',
    reviewed: '2026-12-14',
  };
});

export const CHRISTMAS = [...melodies, ...CHRISTMAS_EDITIONS];
