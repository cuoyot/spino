import { readScorePages } from '../pdf-bar-reader.js';

// Only commit a complete map. Skipping an unreadable page would silently
// mislabel every block that comes after it.
export async function locateBars(base64, sha256, active, onFailure = () => {}) {
  const { loadPDF } = await import('../pdf-document.js');
  const task = loadPDF(base64);
  try {
    const pdf = await task.promise, systems = [];
    if (pdf.numPages > 16) { onFailure(null); return; }
    for await (const scan of readScorePages(pdf, sha256, { active })) {
      if (!scan.systems.length || scan.systems.some(row => row.cuts.length > 65) ||
          systems.length + scan.systems.length > 1000) {
        onFailure(scan.page);
        return;
      }
      systems.push(...scan.systems);
    }
    if (active()) return { sha256, systems };
  } finally { await task.destroy(); }
}
