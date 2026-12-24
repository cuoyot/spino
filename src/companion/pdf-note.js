export const NOTE_DURATIONS = ['whole', 'half', 'quarter', 'eighth', 'sixteenth', 'thirtySecond', 'sixtyFourth'];
export const NOTE_HEIGHT = 40;
export const DEFAULT_NOTE_SIZE = .04;

// The tap is the centre of the head. One staff space is 10 units, so changing
// duration keeps the head on the same line and at the same scale.
const whole = 'M-8.5 0C-8.5-6.7 8.5-6.7 8.5 0S-8.5 6.7-8.5 0Z M-2.8 1C-.7 5.7 5 4.7 2.8-1S-5-4.7-2.8 1Z';
const head = 'M-6 2C-6-3 2-7 5-4C8-1 4 5-2 5Q-6 5-6 2Z';
const opening = 'M-4.7 2.8C-4.7 5.7 4.6 .4 4.6-2.7C4.6-5.6-4.7-.2-4.7 2.8Z';
const stem = 'M4.6-35H6V-2H4.6Z';

function flags(count) {
  let d = '';
  for (let i = 0; i < count; i++) {
    const start = `M5 ${-35 + i * 6}`;
    if (i < count - 1) d += start + 'h1c3 5 10 5 9 12l-1-.2c0-3-3-5-9-6Z';
    else if (count === 1) d += start + 'h1c1 9 15 11 6 28l-1-.5c5-13-1-15-6-18Z';
    else d += start + 'h1c3 6 13 8 7 19l-1-.4c3-8-2-10-7-12Z';
  }
  return d;
}

export function notePath(duration) {
  if (duration === 'whole') return whole;
  return head + (duration === 'half' ? opening : '') + stem + flags(NOTE_DURATIONS.indexOf(duration) - 2);
}

export function noteIcon(duration) {
  const viewBox = duration === 'whole' ? '-13 -20 26 40' : `${NOTE_DURATIONS.indexOf(duration) > 2 ? -9 : -13} -35 26 40`;
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="${viewBox}"><path fill="currentColor" d="${notePath(duration)}"/></svg>`;
}
