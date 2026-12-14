// The PDF footer takes precedence over less restrictive catalogue metadata.
const publicDomain = 'Public domain';
const shareAlike = 'CC BY-SA 2.0';
const cantor = 'Ian Cantor';
const bells = 'James Lord Pierpont';
const openHymnal = (name, setting) => ({
  provider: 'Open Hymnal Project', editor: setting, format: 'Four-part hymn',
  source: 'https://openhymnal.org/Lyrics/' + name + '.html', licenseLabel: publicDomain,
});
const cantorion = (path, licenseLabel) => ({
  provider: 'Cantorion', editor: cantor, format: 'Piano solo',
  source: 'https://cantorion.org/music/' + path, licenseLabel,
});
const licenses = {
  [shareAlike]: 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
};

export const CHRISTMAS_EDITIONS = [
  ['jingle-bells', 'Jingle Bells', bells, 'C', 'Beginner', 'Fingered piano', 'Follow the printed fingering and count the rests in the left hand.', cantorion('483/Jingle-Bells-Beginner-piano', publicDomain)],
  ['jingle-bells', 'Jingle Bells', bells, 'G', 'Easy', 'Piano in G', 'Keep the left-hand chords light and even beneath the melody.', cantorion('13/Jingle-Bells-Easy-piano', shareAlike)],
  ['good-king-wenceslas', 'Good King Wenceslas', 'Traditional', 'G', 'Intermediate', 'Piano in G', 'Listen for the inner voices and soften the return in bar 9.', cantorion('10/Good-King-Wenceslas', shareAlike)],
  ['silent-night', 'Silent Night', 'Franz Xaver Gruber', 'Eb', 'Advanced', 'Piano in E♭', 'Balance the broken chords against the melody and clear the pedal at each harmony change.', {
    provider: 'GitHub · runeflobakk/silent-night', editor: 'Rune Flobakk', format: 'Piano solo',
    source: 'https://github.com/runeflobakk/silent-night/releases/tag/1.0', licenseLabel: 'CC BY 4.0',
    credit: '© 2022 Rune Flobakk · Revision 1.0', alias: 'Stille Nacht Noche de paz Santa nit',
  }],
  ['adeste-fideles', 'Adeste Fideles', 'John Francis Wade', 'G', 'Intermediate', 'O Come, All Ye Faithful', 'Play the outer voices first. Add the inner voices without covering the tune.', {
    ...openHymnal('O_Come_All_Ye_Faithful-Adeste_Fideles-Portugese_Hymn', 'A Hymnal (Episcopal), 1916'),
    credit: 'English text by Frederick Oakeley and William T. Brooke · 2007 revision',
  }],
  ['joy-to-the-world', 'Joy to the World', 'Antioch · after George Frideric Handel', 'D', 'Intermediate', 'Antioch', 'Bring out the descending scale above the changing bass.', {
    ...openHymnal('Joy_To_The_World-Antioch', 'Lowell Mason, 1836'), credit: 'Words by Isaac Watts · 2005 revision',
  }],
  ['the-first-noel', 'The First Noel', 'Traditional English carol', 'D', 'Intermediate', 'Four voices', 'Keep a steady three beats as the melody moves between chords.', {
    ...openHymnal('The_First_Noel-The_First_Noel', 'The Methodist Sunday School Hymnal, 1911'),
    credit: 'Traditional English words · 2006 revision',
  }],
  ["deck-the-halls", "Deck the Halls", "Welsh tune · Nos Galan", "G", "Easy", "SPino Easy", "Keep the dotted opening crisp. Play bars 5–8 as a softer echo.", {"provider": "SPino melody sheet and ChristmasCarolMusic.org via Cantorion 3704", "source": "https://cantorion.org/music/3704/Deck-the-Halls", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["deck-the-halls", "Deck the Halls", "Welsh tune · Nos Galan", "G", "Intermediate", "SPino Intermediate", "Bounce lightly off beats two and four. Keep the two short notes in bar 4 distinct.", {"provider": "SPino melody sheet and ChristmasCarolMusic.org via Cantorion 3704", "source": "https://cantorion.org/music/3704/Deck-the-Halls", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["we-wish-you-a-merry-christmas", "We Wish You a Merry Christmas", "Traditional English carol", "C", "Easy", "SPino Easy", "Count two beats before the first G. Let the short pickup lead to the next downbeat.", {"provider": "SPino melody sheet and Cantorion 4741", "source": "https://cantorion.org/music/4741/We-Wish-You-a-Merry-Christmas", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["we-wish-you-a-merry-christmas", "We Wish You a Merry Christmas", "Traditional English carol", "C", "Intermediate", "SPino Intermediate", "Keep the left hand buoyant. Give the first beat a little more weight.", {"provider": "SPino melody sheet and Cantorion 4741", "source": "https://cantorion.org/music/4741/We-Wish-You-a-Merry-Christmas", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["o-holy-night", "O Holy Night", "Adolphe Adam · Cantique de Noël", "C", "Easy", "SPino Easy", "Keep counting through the held notes. Let the bass lead you into each new phrase.", {"provider": "Mutopia 640 · vocal melody from the edition typeset by Gérard Gréco", "source": "https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=640", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["o-holy-night", "O Holy Night", "Adolphe Adam · Cantique de Noël", "C", "Intermediate", "SPino Intermediate", "Let the left hand flow evenly under the dotted rhythms. Change pedal with the harmony.", {"provider": "Mutopia 640 · vocal melody from the edition typeset by Gérard Gréco", "source": "https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=640", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["carol-of-the-bells", "Carol of the Bells", "Ukrainian tune · Shchedryk · Mykola Leontovych", "A", "Easy", "SPino Easy", "Use one small wrist motion for each group of four notes. Let the last bass note ring.", {"provider": "Reference only · IMSLP 818766, Ben Kwon edition. Instrumental setting, no lyrics.", "source": "https://imslp.org/wiki/Carol_of_the_Bells_(Leontovych,_Mykola)", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "minor", "original": true}],
  ["carol-of-the-bells", "Carol of the Bells", "Ukrainian tune · Shchedryk · Mykola Leontovych", "A", "Intermediate", "SPino Intermediate", "Keep the ostinato close to the keys. Build intensity without speeding up.", {"provider": "Reference only · IMSLP 818766, Ben Kwon edition. Instrumental setting, no lyrics.", "source": "https://imslp.org/wiki/Carol_of_the_Bells_(Leontovych,_Mykola)", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "minor", "original": true}],
  ["angels-we-have-heard-on-high", "Angels We Have Heard on High", "French carol · Gloria", "F", "Easy", "SPino Easy", "Shift your hand before each falling run. Sing the top line while the bass moves in half notes.", {"provider": "Open Hymnal Project · Angels We Have Heard on High, 2005, soprano tune only", "source": "https://openhymnal.org/Lyrics/Angels_We_Have_Heard_On_High-Gloria.html", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
  ["angels-we-have-heard-on-high", "Angels We Have Heard on High", "French carol · Gloria", "F", "Intermediate", "SPino Intermediate", "Play the opening as a distant echo. Keep the answering left hand quieter than the tune.", {"provider": "Open Hymnal Project · Angels We Have Heard on High, 2005, soprano tune only", "source": "https://openhymnal.org/Lyrics/Angels_We_Have_Heard_On_High-Gloria.html", "editor": "SPino", "format": "Piano solo", "licenseLabel": "SPino arrangement", "mode": "major", "original": true}],
].map(([slug, name, composer, key, level, variant, passage, info]) => {
  const canonicalWorkId = 'christmas-' + slug;
  const id = canonicalWorkId + '-' + (info.original ? level : key).toLowerCase();
  const mode = info.mode || 'major';
  const edition = [info.format, info.editor, info.credit, info.provider].filter(Boolean).join(' · ');
  return {
    ...info, id, canonicalWorkId, title: name + ' · ' + variant, composer, level, edition, passage,
    collection: 'Christmas songs', targets: [key + (mode === 'minor' ? '-natural' : '-major')], keyLabel: key + ' ' + mode,
    keywords: [level, edition, info.alias, 'Navidad villancicos Nadal nadales Weihnachten Weihnachtslieder Karácsony'].join(' '),
    reason: passage, bundled: true, filename: id + '.pdf', download: './christmas/' + id + '.pdf',
    licenseUrl: licenses[info.licenseLabel] || info.source, reviewed: '2026-12-14',
  };
});

export function christmasLevel(level, lang) {
  const translations = {
    Beginner: ['Principiante','Inicial','Anfänger','Kezdő'],
    Easy: ['Fácil','Fàcil','Leicht','Könnyű'],
    Intermediate: ['Intermedio','Intermedi','Mittelstufe','Középhaladó'],
    Advanced: ['Avanzado','Avançat','Fortgeschritten','Haladó'],
  };
  return translations[level]?.[['es','ca','de','hu'].indexOf(lang)] || level;
}

export function christmasCredit(item, esc, lang) {
  if (!item?.provider) return '';
  const link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  if (item.original) return `<p><strong>${esc(christmasLevel(item.level, lang))}</strong> · ${esc(christmasFormat(item.format, lang))}<br>
    ${esc(item.licenseLabel)}<br>Melody reference · ${link(item.source, item.provider)}</p>`;
  const license = item.licenseUrl === item.source ? esc(item.licenseLabel) : link(item.licenseUrl, item.licenseLabel);
  return `<p><strong>${esc(christmasLevel(item.level, lang))}</strong> · ${esc(christmasFormat(item.format, lang))}<br>
    ${item.format === 'Piano solo' ? 'Arranged by' : 'Setting by'} ${esc(item.editor)}
    ${item.credit ? '<br>' + esc(item.credit) : ''}<br>
    Source · ${link(item.source, item.provider)} · ${license}<br>Original PDF, unchanged</p>`;
}

export function christmasFormat(format, lang) {
  const translations = {
    'Melody and chords': ['Melodía y cifrado','Melodia i xifrat','Melodie mit Akkordsymbolen','Dallam akkordjelzésekkel'],
    'Piano solo': ['Piano solo','Piano sol','Klavier solo','Zongoraszóló'],
    'Four-part hymn': ['Himno a cuatro voces','Himne a quatre veus','Vierstimmiger Choral','Négyszólamú korál'],
  };
  return translations[format]?.[['es','ca','de','hu'].indexOf(lang)] || format;
}
