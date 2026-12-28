import { writtenScore } from './sign-studies.js';
import { drawDirections } from './sign-notation.js';
import { triadLabel } from './harmony.js';
import {
  Renderer, Stave, StaveConnector, TimeSignature, StaveNote, StaveTie, Barline, BarlineType, Beam, Accidental,
  Articulation, Modifier, Dot, ModifierContext, TickContext,
} from 'vexflow/bravura';
import { beatMarks, cursorX, guidePath, phoneScore, scoreLayout, writtenInterval, performanceLayout } from './notation-layout.js';

const GUIDE = '#174da6';
const CLEFS = { R:'treble', L:'bass' };
const DURATION = { .5:'8', 1:'4', 1.5:'4', 2:'2', 3:'2', 4:'1' };
const COPY = {
  en:['Bar', 'Move', 'Right', 'Left', 'rest', 'tie'],
  es:['Compás', 'Mueve', 'Derecha', 'Izquierda', 'silencio', 'ligadura'],
  ca:['Compàs', 'Mou', 'Dreta', 'Esquerra', 'silenci', 'lligadura'],
  de:['Takt', 'Wechsel', 'Rechts', 'Links', 'Pause', 'Bindung'],
  hu:['Ütem', 'Váltás', 'Jobb', 'Bal', 'szünet', 'átkötés'],
};

function shape(parent, name, attrs = {}, text) {
  const elem = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k,v] of Object.entries(attrs)) elem.setAttribute(k, String(v));
  if (text !== undefined) elem.textContent = text;
  parent.appendChild(elem);
  return elem;
}

function label(parent,x,y,text,{color = GUIDE,size = 12,max = 60} = {}) {
  const attrs = {
    x, y, 'text-anchor':'middle', fill:color, stroke:'none',
    'font-family':'system-ui, sans-serif', 'font-size':size, 'font-weight':650,
  };
  if (String(text).length * size * .61 > max) {
    attrs.textLength = max;
    attrs.lengthAdjust = 'spacingAndGlyphs';
  }
  return shape(parent, 'text', attrs, text);
}

const meterScale = .76;
function stave(study,hand,first,phone,x = 0,y = 0,w = 400) {
  const staff = new Stave(x, y, w).addClef(CLEFS[hand],phone ? 'small' : 'default');
  if (phone) staff.getModifiers().at(-1).setPadding(3);
  if (study.key !== 'C' && study.key !== 'Am') {
    staff.addKeySignature(study.key);
    if (phone) staff.getModifiers().at(-1).setPadding(4);
  }
  if (first && !phone) staff.addTimeSignature(study.meter);
  return staff;
}

function drawStaves(ctx, study, plan, row) {
  const last = row.index === plan.rows.length - 1;
  const repeat = study.sign === 'repeat' ? plan.bars.length : study.sign === 'endings' ? 3 : 0;
  const endRepeat = row.bars.at(-1).number === repeat && repeat > 0;
  const staves = {};
  plan.hands.forEach((hand,i) => {
    const y = row.top + plan.staffTop + i * plan.staffGap - 40;
    const staff = stave(study, hand, !row.index, plan.phone, plan.left, y, plan.logicalWidth - plan.left - 7);
    staff.setEndBarType(endRepeat ? BarlineType.REPEAT_END : last ? BarlineType.END : BarlineType.SINGLE);
    staff.setContext(ctx).draw();
    if (plan.phone && !row.index) {
      // Scale only the digits about the middle line. Accidentals retain
      // their staff positions and both hands share the same first onset.
      const group = ctx.openGroup('timesignature');
      const x = staff.getNoteStartX() + 4;
      const y = staff.getYForLine(2) * (1 - meterScale);
      group.setAttribute('transform','translate('+x+' '+y+') scale('+meterScale+')');
      new TimeSignature(study.meter).drawAt(ctx,staff,0);
      ctx.closeGroup();
    }
    staves[hand] = staff;
  });
  if (plan.hands.length > 1) {
    const connectors = ['singleLeft', last ? 'boldDoubleRight' : 'singleRight'];
    if (!plan.phone) connectors.unshift('brace');
    for (const type of connectors) {
      new StaveConnector(staves.R, staves.L).setType(type).setContext(ctx).draw();
    }
  }
  for (const bar of row.bars.slice(1)) {
    if (repeat && bar.number === repeat+1) {
      new Barline(BarlineType.REPEAT_END).setStave(staves.R).setX(bar.left).setContext(ctx).draw();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(bar.left, row.top + plan.staffTop);
    ctx.lineTo(bar.left, row.top + plan.staffBottom);
    ctx.stroke();
  }
  return staves;
}

// Accidentals have separate state for each staff, octave and written bar.
function noteAt(ctx, key, staff, event, x, state) {
  const rest = !event.notes.length;
  const keys = rest ? ['r/4'] : event.notes.map(p => p.slice(0,-1) + '/' + p.at(-1));
  const dotted = event.dur === 1.5 || event.dur === 3;
  const duration = DURATION[event.dur] + (rest ? 'r' : '');
  const sn = new StaveNote({
    clef:CLEFS[event.hand], keys, duration, dots:dotted ? 1 : 0, autoStem:true,
  });
  sn.setStave(staff).setContext(ctx);
  sn.setLedgerLineStyle({ strokeStyle:'#000' });
  if (dotted) Dot.buildAndAttach([sn], { all:true });
  if (event.detached) {
    const modifier = new Articulation('a.').setPosition(sn.getStemDirection() > 0 ? Modifier.Position.BELOW : Modifier.Position.ABOVE);
    sn.addModifier(modifier, 0);
  }
  event.notes.forEach((pitch, i) => {
    const slot = pitch[0] + pitch.at(-1);
    const signature = (key === 'G' || key === 'Em') && pitch[0] === 'F' ? '#' : key === 'F' && pitch[0] === 'B' ? 'b' : '';
    const accidental = pitch.slice(1,-1);
    if (!event.tieIn && (state[slot] ?? signature) !== accidental) {
      sn.addModifier(new Accidental(accidental || 'n'), i);
    }
    if (!event.tieIn) state[slot] = accidental;
  });
  sn.addToModifierContext(new ModifierContext());
  const tick = new TickContext().addTickable(sn).preFormat().setX(0);
  tick.setX(x - (sn.getNoteHeadBeginX() + sn.getNoteHeadEndX()) / 2);
  return sn;
}

// Group consecutive eighths within a single pulse. Breaking a beam at a
// quarter beat in 6/8 would hide the compound metre's two groups of three.
function drawVoice(ctx, voice, pulse, tied, hand) {
  const beams = [];
  let run = [];
  function flush() {
    if (run.length > 1) beams.push(new Beam(run, true));
    run = [];
  }
  for (const { event, sn } of voice) {
    if (event.dur !== .5 || !event.notes.length || event.at % pulse === 0) flush();
    if (event.dur === .5 && event.notes.length) run.push(sn);
  }
  flush();
  for (const { sn, event } of voice) {
    sn.draw();
    if (event.tieIn) new StaveTie({ firstNote:tied[hand], lastNote:sn }).setContext(ctx).draw();
    tied[hand] = event.tieOut ? sn : undefined;
  }
  for (const beam of beams) beam.setContext(ctx).draw();
}

function cueMode(study, requested) {
  if (requested !== 'focus' || study.sign) return requested;
  if (study.variant === 'unmarked') return 'none';
  if (study.level === 1) return 'names';
  if ([3,6].includes(study.level)) return 'intervals';
  if ([4,10,11,17,18,19].includes(study.level)) return 'pulse';
  return 'focus';
}

function cueFor(study, mode, event, previous, first, noteName) {
  if (!event.notes.length || event.tieIn || mode === 'none' || mode === 'pulse') return '';
  if (mode === 'intervals') {
    if (event.notes.length !== 1 || previous?.notes.length !== 1 || previous.tieIn) return '';
    return writtenInterval(previous.notes[0], event.notes[0]) || '';
  }
  if (mode === 'start' && (!first || (study.level === 8 && event.hand !== 'L'))) return '';
  if (mode === 'focus') {
    const show = study.level === 2 ? event.notes.includes('F3') : event.target || event.move;
    if (!show) return '';
  }
  if(study.level>=21 && event.notes.length>1){
    if(mode==='focus'&&event.notes.length===3&&study.key!=='Em'){
      const label=triadLabel(event.notes,noteName);
      if(label)return label;
    }
    return event.notes.map(n=>noteName(n).replace(/[0-9]+$/,'')).join('·');
  }
  return event.notes.map(p => noteName(p)).join('·');
}

function markMove(overlay, previous, current, text) {
  const { x, top, event } = current;
  if (event.finger) label(overlay, x, top - 23, event.finger);
  if (!previous) return;
  const end = previous.bar.left + previous.bar.width - 6;
  const slots = previous.bar.runs;
  const firstSlot = slots.at(-Math.max(1,current.travel))?.x ?? previous.x;
  const left = Math.max(previous.bar.left + 5, firstSlot - 16);
  const right = Math.min(end,previous.x + 16);
  const center = (left + right) / 2;
  const y = previous.top - 23;
  shape(overlay, 'path', {
    d:'M' + left + ' ' + (y + 5) + 'v-5H' + right + 'v5',
    fill:'none', stroke:GUIDE, 'stroke-width':1.7, 'stroke-linecap':'round',
  });
  label(overlay, center, y - 5, text, { size:11, max:44 });
}

function drawEvent({ ctx, study, plan, bar, staff, event, previous, first, mode, noteName, underlay, overlay, state, copy }) {
  const top = staff.getYForLine(0);
  const wholeRest = !event.notes.length && event.dur === bar.end - bar.start;
  const x = wholeRest ? bar.left + bar.width / 2 : bar.xAt(event.at);
  const text = cueFor(study, mode, event, previous?.event, first, noteName);
  const focus = !!text && (mode === 'focus' || mode === 'start');
  const written = event.writtenDuration ? { ...event, dur:event.writtenDuration } : event;
  const sn = noteAt(ctx,study.key,staff,written,x,state);
  const current = { sn, event, x, top, bar };
  if (event.dynamic) {
    shape(overlay, 'text', {
      x, y:top + 73, 'text-anchor':'middle', 'font-family':'Bravura',
      'font-size':36, fill:'#000', stroke:'none',
    }, event.dynamic === 'p' ? '\ue520' : '\ue522');
  }
  if (mode === 'focus' && event.move) {
    current.travel = study.moves?.find(m => m.hand === event.hand && m.at === bar.start + event.at)?.travel ?? 1;
    markMove(overlay,previous,current,copy[1]);
  }
  if (text) {
    const col = bar.runs.find(cell => cell.at === event.at);
    const max = Math.min(64, col.w - 3);
    const cueWidth = Math.min(max, 12 + text.length * 8);
    const y = top + 72 + (plan.hasDynamics && (event.hand === 'R' || plan.hands.length === 1) ? 23 : 0);
    if (focus) {
      shape(underlay,'rect',{ x:x - 13, y:top - 9, width:26, height:63, rx:6, fill:'#d6e5ff' });
      shape(overlay,'rect',{ x:x - cueWidth/2, y:y - 14, width:cueWidth, height:20, rx:6, fill:'#e6efff' });
    }
    label(overlay, x, y, text, { max:max - 3, size:plan.phone?13:12 });
  }
  return current;
}

function paint(ctx,svg,study,plan,{ aid,mark,lang,noteName = p => p }) {
  const underlay = shape(svg,'g',{ stroke:'none' });
  const overlay = shape(svg,'g',{ stroke:'none' });
  const previous = {}, started = new Set(), copy = COPY[lang] ?? COPY.en;
  const mode = cueMode(study,aid);
  const description = [study.meter];
  for (const row of plan.rows) {
    const staves = drawStaves(ctx,study,plan,row);
    const tied = {};
    for (const bar of row.bars) {
      const raw = study.bars[bar.index];
      if (mark === bar.index) {
        shape(underlay, 'rect', {
          x:bar.left + 1, y:row.top + plan.staffTop - 14, width:bar.width - 2,
          height:plan.staffBottom - plan.staffTop + 29, rx:7, fill:'#dbeafe',
        });
      }
      if (bar.number) label(overlay,bar.left + 8,row.top + 16,bar.number,{ color:'#000',size:plan.phone?11:10 });
      if (study.sign) drawDirections(overlay,study,bar,row.top+plan.staffTop,mode,lang,shape,label);
      description.push(copy[0] + ' ' + bar.number);
      for (const hand of plan.hands) {
        const events = raw.events.filter(e => e.hand === hand).sort((a,b) => a.at - b.at);
        const state = {};
        const voice = [];
        description.push(copy[hand === 'R' ? 2 : 3]);
        for (const event of events) {
          const item = drawEvent({
            ctx,study,plan,bar,staff:staves[hand],event,previous:previous[hand],first:!started.has(hand),
            mode,noteName,underlay,overlay,state,copy,
          });
          previous[hand] = item;
          if (event.notes.length) started.add(hand);
          voice.push(item);
          const pitches = event.notes.map(n => noteName(n)).join('+') || copy[4];
          description.push((event.tieIn ? copy[5] + ' ' : '') + pitches + ' (' + event.dur + ')');
        }
        drawVoice(ctx,voice,study.meter === '6/8' ? 1.5 : 1,tied,hand);
      }
      if (mode === 'pulse') {
        const y = row.top + plan.staffBottom + 32 + (plan.hasDynamics && plan.hands.length === 1 ? 23 : 0);
        for (const { at,label:text } of beatMarks(study,bar)) {
          label(overlay,bar.xAt(at),y,text,{ color:text === '1' ? GUIDE : '#485e77' });
        }
      }
    }
    // A cross-system tie has one arc on each side of the break.
    for (const sn of Object.values(tied)) if (sn) new StaveTie({ firstNote:sn }).setContext(ctx).draw();
  }
  svg.appendChild(overlay);
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',description.join(', '));
}

function tracking(container,sheet,plan,{paged,onBar},route) {
  const { rows,rowHeight,staffTop,staffBottom,scale } = plan;
  const { visits:bars, lines } = performanceLayout(plan,route);
  // Keep the moving line independent of the engraved SVG. Only its transform
  // changes, so the browser can play the whole motion between audio samples.
  const cursor = document.createElement('div');
  cursor.className = 'reading-guide';
  cursor.setAttribute('aria-hidden','true');
  cursor.style.cssText = `position:absolute;pointer-events:none;background:#d73b45;left:${-scale}px;top:${(staffTop-10)*scale}px;width:${2*scale}px;height:${(staffBottom-staffTop+20)*scale}px`;
  cursor.hidden = true;
  sheet.appendChild(cursor);
  const translate = (x,top) => `translate3d(${x*scale}px,${top*scale}px,0)`;
  const width = container.clientWidth;
  const overflow = plan.logicalWidth * scale > width + 1;
  let motion, origin;
  function clear() {
    motion?.cancel();
    motion = null;
    cursor.hidden = true;
  }
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let previousBar = -1, previewed = -1;
  function showBar(index) {
    const bar = bars[index];
    if (!bar) return;
    const height = paged ? 0 : container.clientHeight;
    const top = rows[bar.row].top * scale;
    const bottom = top + rowHeight * scale;
    if (paged) onBar(bar.written ?? index);
    if (!paged && height && (top < container.scrollTop - 1 || bottom > container.scrollTop + height + 1)) {
      // Retain a little of the preceding line and room to see the next one.
      container.scrollTop = Math.max(0, top - Math.max(0,(height - rowHeight * scale) * .18));
    }
    const start = bar.left * scale, end = (bar.left + bar.width) * scale;
    if (overflow && width && (start < container.scrollLeft || end > container.scrollLeft + width)) {
      container.scrollLeft = Math.max(0, start - 10);
    }
    previousBar = index;
  }
  function follow(beat) {
    const bar = bars.find(b => b.start <= beat && b.end > beat);
    if (!bar) return null;
    if (previousBar !== bar.index) showBar(bar.index);
    const next = bars[bar.index + 1];
    // Bring the next system into view before the turn if we can keep all
    // of the current one on screen. Never scroll outside the score pane.
    if (!paged && next && next.row !== bar.row && previewed !== bar.index && bar.end - beat <= 1.5) {
      previewed = bar.index;
      const top = rows[bar.row].top * scale;
      const end = rows[next.row].top * scale + rowHeight * scale;
      if (top > container.scrollTop && end > container.scrollTop + container.clientHeight) {
        if (!reducedMotion && container.scrollTo) container.scrollTo({top,behavior:'smooth'});
        else container.scrollTop = top;
      }
    }
    if (width > 0 && overflow && (bar.left + bar.width) * scale > width - 20) {
      // A deliberately wide single measure can exceed a narrow phone.
      // Keep the written onset and its next group visible as the beat moves.
      const currentX = cursorX(bars, bar, beat) * scale;
      container.scrollLeft = Math.max(0, currentX - width * .36);
    }
    return bar;
  }
  function highlight(beat, quarterMs) {
    const bar = follow(Math.max(0,beat));
    if (!bar) return clear();
    if (cursor.hidden) cursor.hidden = false;
    if (!quarterMs || !cursor.animate) {
      const x = Math.max(bar.left,cursorX(bars, bar, beat));
      cursor.style.transform = translate(x,rows[bar.row].top);
      return;
    }
    // Audio determines the origin. Do not seek on each frame or use the
    // document's last painted time after a main-thread stall.
    const target = performance.now() - beat * quarterMs;
    if (!motion) {
      const path = guidePath(lines);
      const lead = -path[0].beat;
      const duration = path.at(-1).beat + lead;
      const frames = path.map(p => ({ offset:(p.beat+lead)/duration, transform:translate(p.x,p.top) }));
      motion = cursor.animate(frames,{ duration:duration*quarterMs, fill:'both', easing:'linear' });
      origin = target;
      motion.startTime = origin - lead*quarterMs;
    } else if (Math.abs(target-origin) > 20) {
      const correction = Math.max(-3,Math.min(3,target-origin));
      origin += correction;
      motion.startTime += correction;
    }
  }
  return { highlight,clear,showBar,follow,rows,visits:bars,rowHeight:rowHeight*scale };
}

export function renderScore(container, study, options = {}) {
  const sheet = document.createElement('div');
  sheet.className = 'reading-staves';
  const empty = { highlight() {},clear() {},showBar() {},follow() {} };
  if (!study?.bars?.length) {
    container.replaceChildren();
    return empty;
  }
  study = writtenScore(study);
  if (study.route && options.mark != null) options = { ...options, mark:study.route[options.mark]-1 };
  const view = container.ownerDocument?.defaultView;
  const phone = options.phone ?? (view ? phoneScore(view.innerWidth,view.innerHeight) : false);
  const meterWidth = phone ? 4 + Math.ceil(new TimeSignature(study.meter).getWidth()*meterScale) : 0;
  const header = Math.ceil(Math.max(...Object.keys(CLEFS).map(hand => stave(study,hand,true,phone).getNoteStartX()))) + meterWidth + 2;
  const plan = scoreLayout(study,{ ...options,width:container.clientWidth || 320,header,phone,meterWidth });
  const renderer = new Renderer(sheet,Renderer.Backends.SVG);
  const height = plan.rowHeight * plan.rows.length;
  renderer.resize(plan.logicalWidth,height);
  const svg = sheet.querySelector('svg');
  const widthPx = plan.logicalWidth * plan.scale + 'px';
  const heightPx = height * plan.scale + 'px';
  sheet.style.cssText = 'position:relative;width:' + widthPx + ';height:' + heightPx + ';flex:none;margin:auto';
  svg.style.cssText = 'display:block;width:' + widthPx + ';height:' + heightPx + ';max-width:none';
  paint(renderer.getContext(),svg,study,plan,{ aid:'none', ...options });
  container.replaceChildren(sheet);
  return tracking(container,sheet,plan,options,study.route);
}
