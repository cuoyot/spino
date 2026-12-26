import { children, xmlDocument } from './musicxml-document.js';

const MAX_PASSES = 32;
const MAX_ROUTE = 20000;
const fail = (code = 'repeats') => { throw Error(code); };

// MusicXML barlines belong to boundaries. A forward sign on the right of bar
// two and one on the left of bar three have precisely the same meaning.
function symbols(parts, first, last) {
  const bars = Array.from({length: parts[0].measures.length}, () => ({}));
  const set = (index, key, value) => {
    if (index < first - 1 || index > last || !bars[index]) return;
    const existing = bars[index][key];
    if (existing != null && existing !== value) fail();
    bars[index][key] = value;
  };
  for (const part of parts) {
    for (let i = Math.max(0, first - 2); i <= Math.min(last + 1, bars.length - 1); i++) {
      const xml = part.measures[i].xml;
      if (!xml || !/(?:repeat|ending|dacapo|dalsegno|tocoda|segno|coda|words|time-only)/i.test(xml)) continue;
      const measure = xmlDocument(xml).documentElement;
      if (i >= first && i <= last) {
        // A navigation instruction cannot be inferred safely from a coda sign.
        if (/<(?:\w+:)?(?:segno|coda|measure-repeat|beat-repeat)\b|[\s](?:dacapo|dalsegno|tocoda|time-only)\s*=/i.test(xml)) fail('unsupported');
        for (const direction of children(measure, 'direction')) {
          if (/\b(?:da\s+capo|dal\s+segno|d\s*\.?\s*[sc]\b|to\s+coda)\b/i.test(direction.textContent)) fail('unsupported');
        }
      }
      for (const barline of children(measure, 'barline')) {
        const side = barline.getAttribute('location');
        const left = side === 'right' ? i + 1 : i;
        const right = side === 'left' ? i - 1 : i;
        for (const node of children(barline)) {
          if (node.localName !== 'repeat' && node.localName !== 'ending') continue;
          if (side && side !== 'left' && side !== 'right') fail();
          if (node.localName === 'repeat') {
            const direction = node.getAttribute('direction');
            if (direction === 'forward') set(left, 'start', true);
            else if (direction === 'backward') {
              const times = node.hasAttribute('times') ? Number(node.getAttribute('times')) : 2;
              if (!Number.isInteger(times) || times < 1 || times > MAX_PASSES) fail();
              set(right, 'times', times);
            } else fail();
          } else {
            const type = node.getAttribute('type');
            const numbers = (node.getAttribute('number') || '').trim().split(/\s*,\s*/).map(Number);
            if (numbers.some(n => !Number.isInteger(n) || n < 1 || n > MAX_PASSES)) fail();
            const value = numbers.sort((a,b) => a-b).join(',');
            if (type === 'start') set(left, 'ending', value);
            else if (type === 'stop' || type === 'discontinue') set(right, 'close', value);
            else fail();
          }
        }
      }
    }
  }
  return bars;
}

// Read successive brackets as one choice per pass. The final discontinue ends
// the bracket without drawing a closing hook. Never play every bracket on
// every visit, or silently invent a route for overlapping / missing numbers.
function endings(bars, first, last) {
  const choices = [], times = [];
  let i = first;
  while (i <= last && bars[i].ending) {
    const start = i, label = bars[i].ending;
    for (; i <= last; i++) {
      const b = bars[i];
      if ((i !== start && b.ending) || b.start || (b.times && !b.close)) fail();
      if (b.close) break;
    }
    if (i > last || bars[i].close !== label) fail();
    const span = {start, end:i, repeat:bars[i].times};
    if (span.repeat) times.push(span.repeat);
    for (const number of label.split(',').map(Number)) {
      if (choices[number-1]) fail();
      choices[number-1] = span;
    }
    i++;
    if (!span.repeat) break;
  }
  if (choices.length < 2 || choices.at(-1)?.repeat || !times.length) fail();
  for (let n = 0; n < choices.length; n++) {
    if (!choices[n] || (n < choices.length-1 && !choices[n].repeat)) fail();
  }
  return {choices, next:i};
}

// The stack stores already expanded inner sections. Implicit start signs refer
// to the start of the piece or the bar following the previous closed section.
export function performanceOrder(parts, first, last, repeats) {
  if (!repeats) return Array.from({length:last-first+1}, (_,i) => first+i);
  const bars = symbols(parts, first, last);
  const order = [], starts = [];
  let implicit = first === 0 || bars[first - 1]?.times || bars[first - 1]?.close ? 0 : null;
  const add = index => {
    if (order.length >= MAX_ROUTE) fail('limit');
    order.push(index);
  };
  const duplicate = (count, choices) => {
    const from = starts.length ? starts.pop() : implicit;
    if (from == null || from === order.length) fail();
    const body = order.slice(from);
    for (let n = 0; n < count; n++) {
      if (n > 0) for (const index of body) add(index);
      if (choices) for (let k = choices[n].start; k <= choices[n].end; k++) add(k);
    }
    implicit = order.length;
  };
  for (let i=first; i<=last;) {
    const bar = bars[i];
    if (bar.start) starts.push(order.length);
    if (bar.ending) {
      const {choices,next} = endings(bars, i, last);
      duplicate(choices.length, choices);
      i = next;
    } else {
      if (bar.close) fail();
      add(i++);
      if (bar.times) duplicate(bar.times);
    }
  }
  if (starts.length) fail();
  return order;
}
