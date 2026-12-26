import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { PDFDocument } from 'pdf-lib';
import { excerptXML } from './musicxml-segments.js';
import { drawSVG } from './score-print.js';

const PT_PER_PX = 72 / 96;
const MAX_PDF_BYTES = 20_000_000;
const TOP_MARGIN = 16, BOTTOM_MARGIN = 8;

// The reader and PDF use the same screen-height breaks between whole systems.
export function musicXMLPages(display, height, offset = 0) {
  const boxes = [], pages = [], unit = 10 * display.Zoom;
  for (const page of display.GraphicSheet?.MusicPages || []) {
    for (const system of page.MusicSystems) {
      const shape = system.PositionAndShape, y = shape.AbsolutePosition.y;
      boxes.push({ top: offset + (y + shape.BorderTop) * unit, bottom: offset + (y + shape.BorderBottom) * unit });
    }
  }
  boxes.sort((a, b) => a.top - b.top);
  for (let i = 0; i < boxes.length;) {
    const top = pages.length ? Math.max(0, boxes[i].top - TOP_MARGIN) : 0;
    while (i + 1 < boxes.length && boxes[i + 1].bottom + BOTTOM_MARGIN - top <= height) i++;
    pages.push({ top, bottom: boxes[i++].bottom + BOTTOM_MARGIN });
  }
  return pages;
}

function addFingering(display, selection, marks, origin, pageAt) {
  const chords = new Map(), prefix = selection.join(',') + ':';
  for (const mark of marks) {
    if (mark.type !== 'finger' || !mark.key?.startsWith(prefix)) continue;
    const [m, s, e, v, n] = mark.key.slice(prefix.length).split(':').map(Number);
    const note = display.GraphicSheet.MeasureList[m]?.[s]?.staffEntries[e]?.graphicalVoiceEntries[v]?.notes[n];
    const element = note?.getSVGGElement?.();
    if (!element || note.sourceNote?.isRest?.()) continue;
    const head = note.getNoteheadSVGs()[note.vfnoteIndex] || element;
    if (!chords.has(element)) chords.set(element, []);
    chords.get(element).push({ mark, rect: head.getBoundingClientRect() });
  }
  for (const [element, entries] of chords) {
    const bounds = element.getBoundingClientRect(), zoom = display.Zoom;
    const page = pageAt(bounds.top + bounds.height / 2 - origin.top);
    let y = (bounds.top - origin.top) / zoom - 6;
    for (const { mark, rect } of entries.sort((a, b) => b.rect.top - a.rect.top)) {
      const size = 720 * (mark.fontSize ?? .025), x = (rect.left + rect.width / 2 - origin.left) / zoom;
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', x);
      text.setAttribute('y', y);
      text.setAttribute('text-anchor', 'middle');
      text.style.font = `bold ${size}px system-ui`;
      text.style.fill = mark.color;
      text.textContent = mark.digit;
      page.nodes.push(text);
      y -= size;
      page.minY = Math.min(page.minY, y * zoom);
    }
  }
}

// Long titles and credit lines can extend beyond a phone viewport. Fit
// standalone labels only, keeping staff size and system breaks unchanged.
export function fitMusicXMLLabels(svg, width, zoom) {
  const origin = svg.getBoundingClientRect();
  const inset = Math.min(20, width * .04);
  for (const label of svg.querySelectorAll(':scope > .vf-text')) {
    if (label.hasAttribute('data-fitted')) {
      label.removeAttribute('transform');
      label.removeAttribute('data-fitted');
    }
    const r = label.getBoundingClientRect(), left = r.left - origin.left;
    if (!r.width || (left >= 0 && left + r.width <= width)) continue;
    const scale = Math.min(1, (width - 2 * inset) / r.width);
    const x = (width / 2 - (left + r.width / 2) * scale) / zoom;
    const y = (r.top + r.height / 2 - origin.top) * (1 - scale) / zoom;
    label.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    label.setAttribute('data-fitted', '');
  }
}

// VexFlow groups each staff, brace and label under the root SVG. Assign them
// once, so a tall chord or a hanging slur cannot bleed onto an adjacent page.
function partition(display, svg, width, height, selection, marks) {
  const origin = svg.getBoundingClientRect();
  const pages = musicXMLPages(display, height).map(({ top, bottom }, index, spans) => ({
    // At low zoom, the reader's margins can overlap. Split the gap between
    // adjacent systems instead of using the padded top as a content boundary.
    boundary: index ? (spans[index - 1].bottom - BOTTOM_MARGIN + top + TOP_MARGIN) / 2 : -Infinity,
    minY: top, maxY: bottom, height, left: 0, right: width, nodes: [],
  }));
  if (!pages.length) throw new Error('No printable pages.');
  const pageAt = y => pages.findLast(page => page.boundary <= y);
  for (const node of svg.children) {
    const r = node.getBoundingClientRect();
    const page = pageAt(r.top + r.height / 2 - origin.top);
    const left = r.left - origin.left, right = r.right - origin.left;
    page.left = Math.min(page.left, Math.floor(left));
    page.right = Math.max(page.right, Math.ceil(right));
    page.nodes.push(node);
    page.minY = Math.min(page.minY, r.top - origin.top - 1);
    page.maxY = Math.max(page.maxY, r.bottom - origin.top + 1);
  }
  addFingering(display, selection, marks, origin, pageAt);
  return pages;
}

async function writePage(pdf, svg, page, zoom, canvas) {
  const width = page.right - page.left, height = Math.max(page.height, Math.ceil(page.maxY - page.minY));
  const scale = Math.min(3, Math.sqrt(4_000_000 / (width * height)), 4096 / Math.max(width, height));
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const slice = svg.cloneNode(false);
  slice.setAttribute('width', canvas.width);
  slice.setAttribute('height', canvas.height);
  slice.setAttribute('viewBox', `${page.left / zoom} ${page.minY / zoom} ${width / zoom} ${height / zoom}`);
  slice.setAttribute('preserveAspectRatio', 'none');
  for (const node of page.nodes) slice.append(node);
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await drawSVG(canvas, slice);
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!png) throw new Error('Could not render a PDF page.');
  const image = await pdf.embedPng(await png.arrayBuffer());
  const sheet = pdf.addPage([width * PT_PER_PX, height * PT_PER_PX]);
  sheet.drawImage(image, sheet.getSize());
  // Flush each image now. Otherwise pdf-lib holds every decoded bitmap until save().
  await image.embed();
  return pdf.context.lookup(image.ref).getContentsSize();
}

export async function musicXMLToPDF({ xml, selection, marks = [], zoom = 1, view = {}, width, height }) {
  if (![width, height, zoom].every(value => Number.isFinite(value) && value > 0) ||
      zoom < .2 || zoom > 3 || !selection?.length) throw new Error('Invalid MusicXML view.');
  const score = excerptXML(xml, selection, 0);
  const host = document.createElement('div'), canvas = document.createElement('canvas');
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;min-width:320px;color:#111`;
  host.setAttribute('aria-hidden', 'true');
  document.body.append(host);
  let display;
  try {
    const heading = view.heading !== false;
    display = new OpenSheetMusicDisplay(host, {
      backend: 'svg', pageFormat: 'Endless', autoResize: false, drawingParameters: 'default',
      drawPartNames: !!view.names, drawPartAbbreviations: !!view.names,
      drawTitle: heading, drawSubtitle: heading, drawComposer: heading, drawLyricist: heading,
      drawFingerings: view.fingering !== false,
    });
    await display.load(score.trimStart().startsWith('<?xml') ? score : '<?xml version="1.0"?>' + score);
    display.Zoom = zoom;
    display.render();
    const svg = host.querySelector('svg');
    if (!svg) throw new Error('The renderer did not produce a score.');
    fitMusicXMLLabels(svg, width, zoom);
    const pages = partition(display, svg, width, height, selection, view.marks === false ? [] : marks);
    const pdf = await PDFDocument.create();
    let imageBytes = 0;
    for (const page of pages) {
      imageBytes += await writePage(pdf, svg, page, zoom, canvas);
      if (imageBytes > MAX_PDF_BYTES) throw new Error('The PDF exceeds 20 MB.');
    }
    const bytes = await pdf.save();
    if (bytes.length > MAX_PDF_BYTES) throw new Error('The PDF exceeds 20 MB.');
    return bytes;
  } finally {
    canvas.width = canvas.height = 0;
    host.remove();
    display?.clear();
  }
}
