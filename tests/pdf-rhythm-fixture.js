import { PDFDocument, StandardFonts } from 'pdf-lib';

// Original rhythm drill. Two different bar widths, then a single staff on page two.
export async function rhythmPDF(marked = false) {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.TimesRomanBold);
  for (const paired of [true, false]) {
    const page = doc.addPage([600, 780]);
    const line = (x, y, x2, y2, thickness = .9) => page.drawLine({ start: { x, y }, end: { x: x2, y: y2 }, thickness });
    page.drawText('Pulse study', { x: 234, y: 697, size: 25, font: bold });
    if (marked && paired) {
      // The note is drawn as paths. Only the surrounding text reaches PDF.js.
      page.drawText('Poco moto (', { x: 40, y: 646, size: 15, font: bold });
      page.drawEllipse({ x: 121, y: 648, xScale: 3, yScale: 2 });
      line(123.6, 648, 123.6, 660);
      line(123.6, 659, 127, 654, 1.6);
      page.drawText('= 136)', { x: 130, y: 646, size: 15, font: bold });
    }
    for (const y of [612, 460, 308, 156]) {
      for (const top of paired ? [y, y - 86] : [y]) {
        for (let i = 0; i < 5; i++) line(40, top - 8*i, 560, top - 8*i, .75);
        if (paired && y === 612) {
          const meter = marked ? '38' : '44';
          for (const i of [0,1]) page.drawText(meter[i], { x: 60, y: top - 16 * (i + 1), size: 23, font: bold });
        }
        for (const [left, step] of [[91, 23], [300, 33]]) {
          for (let i = 0; i < (marked ? 6 : 8); i++) {
            const x = left + i * step;
            page.drawEllipse({ x, y: top - 24, xScale: 5.2, yScale: 4 });
            line(x+5, top - 24, x+5, top + 5);
            if (!(i % 2)) line(x+5, top + 5, x+5+step, top + 5, 3.8);
            if (marked && !(i % 2)) line(x+5, top - 1, x+5+step, top - 1, 3.8);
          }
        }
      }
      for (const x of [40, 278, 560]) line(x, y, x, y - (paired ? 118 : 32), 1.2);
    }
  }
  doc.addPage([600,780]);
  return Buffer.from(await doc.save());
}
