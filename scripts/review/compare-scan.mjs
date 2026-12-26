// Compare an OMR export with a trusted edition. No PDF processing or network I/O.
import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {parseScore} from '../../src/companion/musicxml-analysis.js';
import {children,readMusicXML,SCORE_LIMITS} from '../../src/companion/musicxml-document.js';
import {performanceOrder} from '../../src/companion/performance-engine-route.js';

const tags = ['dynamics','wedge','slur','pedal','tie','tied','articulations','ornaments','fingering',
  'accidental','tuplet','clef','key','time','rest','grace','cue','metronome'];
const ticks = quarters => Math.round(quarters * 1e6);

// Multiset intersection counts each occurrence at most once.
function agreement(reference,scan) {
  const available = new Map();
  for (const key of reference) available.set(key,(available.get(key)||0)+1);
  let matched = 0;
  for (const key of scan) {
    if (!available.get(key)) continue;
    available.set(key,available.get(key)-1);
    matched++;
  }
  const total = reference.length + scan.length;
  return {reference:reference.length,scan:scan.length,matched,missing:reference.length-matched,
    extra:scan.length-matched,f1:total ? 2*matched/total : null};
}

function describe(bytes,format) {
  const {xml,document} = readMusicXML(bytes,format);
  const {parts} = parseScore(xml);
  const measures = parts[0].measures.length;
  if (parts.some(p=>p.measures.length!==measures)) throw Error('Parts have unequal bar counts.');
  const symbols = Object.fromEntries(tags.map(t=>[t,0]));
  for (const node of document.getElementsByTagName('*')) {
    if (Object.hasOwn(symbols,node.localName)) symbols[node.localName]++;
    if ((node.localName==='sound' && ['fine','segno','coda','forward-repeat'].some(a=>node.hasAttribute(a))) ||
        (node.localName==='words' && /^fine\.?$/i.test(node.textContent.trim()))) throw Error('Unsupported score navigation.');
  }
  let order;
  try { order=performanceOrder(parts,0,measures-1,true); }
  catch (error) { throw Error('Unsupported or invalid score navigation ('+error.message+').'); }

  // A right-hand barline and the next left-hand barline share a boundary.
  // Ignore duplicate signs across staves, but retain explicit starts and times.
  const repeats = new Set(), endings = new Set();
  for (const part of children(document.documentElement,'part')) {
    for (const [index,bar] of children(part,'measure').entries()) {
      for (const line of children(bar,'barline')) {
        const side = line.getAttribute('location');
        const boundary = starts => index + Number(side ? side==='right' : !starts);
        for (const sign of children(line,'repeat')) {
          const direction = sign.getAttribute('direction');
          const count = direction==='backward' ? Number(sign.getAttribute('times') || 2) : 1;
          repeats.add([boundary(direction==='forward'),direction,count].join('/'));
        }
        for (const sign of children(line,'ending')) {
          const type = sign.getAttribute('type');
          const numbers = sign.getAttribute('number').split(',').map(Number).sort((a,b)=>a-b);
          endings.add([boundary(type==='start'),type,numbers].join('/'));
        }
      }
    }
  }

  const pitchInBar=[], pitchAtPosition=[], withDuration=[], withStaff=[], attacks=new Set();
  for (const [partIndex,part] of parts.entries()) for (const bar of part.measures) for (const n of bar.notes) {
    if (n.rest || n.cue || n.grace || n.tiedStop) continue;
    const midi = n.pitch?.midi;
    if (!Number.isInteger(midi) || midi<0 || midi>127) throw Error('Unsupported pitch in bar '+(bar.index+1)+'.');
    const position = bar.index+'/'+ticks(n.onset), key = position+'/'+midi;
    attacks.add(position);
    pitchInBar.push(bar.index+'/'+midi);
    pitchAtPosition.push(key);
    withDuration.push(key+'/'+ticks(n.duration));
    withStaff.push(key+'/'+partIndex+'/'+n.staff);
  }
  return {measures,parts:parts.length,order,repeats:[...repeats],endings:[...endings],symbols,
    notes:{pitchInBar,attackPositions:[...attacks],pitchAtPosition,withDuration,withStaff}};
}

export function compareScan(reference,scan) {
  const a=describe(reference.bytes,reference.format), b=describe(scan.bytes,scan.format);
  const barAt=(route,i)=>i<route.length ? route[i]+1 : null;
  let first=0;
  while (first<a.order.length && a.order[first]===b.order[first]) first++;
  const sameOrder=first===a.order.length && first===b.order.length;
  return {
    method:'Written bars by index. Sounding pitches across parts. Positions in millionths of a quarter. Chords share an attack. Rests, grace notes, cues and tie continuations excluded. Duration and staff include pitch and position. Staff uses part order.',
    measures:{reference:a.measures,scan:b.measures}, parts:{reference:a.parts,scan:b.parts},
    agreement:Object.fromEntries(Object.keys(a.notes).map(k=>[k,agreement(a.notes[k],b.notes[k])])),
    playbackOrder:{equal:sameOrder,referenceVisits:a.order.length,scanVisits:b.order.length,
      firstDifference:sameOrder ? null : {visit:first+1,referenceBar:barAt(a.order,first),scanBar:barAt(b.order,first)}},
    repeatSigns:agreement(a.repeats,b.repeats), numberedEndings:agreement(a.endings,b.endings),
    symbolCountsOnly:{description:'Raw XML element counts. They do not measure symbol accuracy. Start and stop marks count separately.',
      reference:a.symbols,scan:b.symbols},
  };
}

async function load(path) {
  if (!/\.(musicxml|xml|mxl)$/i.test(path)) throw Error('Expected MusicXML or MXL files.');
  if ((await stat(path)).size>SCORE_LIMITS.maxBytes) throw Error('Score exceeds 25 MB.');
  return {bytes:await readFile(path),format:/\.mxl$/i.test(path)?'mxl':'musicxml'};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length!==4) throw Error('Usage: node scripts/review/compare-scan.mjs REFERENCE SCAN');
    const report=compareScan(await load(process.argv[2]),await load(process.argv[3]));
    console.log(JSON.stringify(report,null,2));
  } catch (error) {
    console.error('Comparison failed. '+error.message);
    process.exitCode=1;
  }
}
