// Use the full movement, even when only a crop or one page is visible.
export function blockTones(blocks) {
  const sections = new Map(), counts = new Map(), tones = new Map();
  for (const b of blocks) {
    if (b.kind !== 'section') continue;
    const index = counts.get(b.movement) ?? 0;
    sections.set(b.id, {movement:b.movement, tone:index % 5});
    counts.set(b.movement, index + 1);
  }
  for (const b of blocks) {
    if (b.kind !== 'section') continue;
    const linked = sections.get(b.link);
    tones.set(b.id, (linked?.movement === b.movement ? linked : sections.get(b.id)).tone);
  }
  for (const b of blocks) {
    if (b.kind !== 'section') tones.set(b.id, tones.get(b.parent) ?? 5);
  }
  return tones;
}
