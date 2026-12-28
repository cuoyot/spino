import { ui } from './locale.js';
import { uid } from './model.js';
import { bytesToBase64 } from './musicxml-document.js';
import { digest } from './library.js';

// Both formats belong to one library edition. Changing viewers must not end the
// practice block, return to a lesson or leave a second MIDI listener running.
export async function openEditionScore({
  id, source, segment, session, store, resolveAsset, getLibrary, setLibrary,
  onRendered, onClose, recording, title, loadStudy,
}) {
  const execution = () => getLibrary().executions[id];
  const initial = execution();
  const unavailable = () => new Error(ui('Add or download the score again.', 'Vuelve a añadir o descargar la partitura.'));
  let current, switching = false, closed = false, busy = false;

  function checkSource() {
    const entry = execution();
    if (closed || entry?.assetId !== source.id || entry.sha256 !== source.sha256 ||
        entry.configHash !== initial.configHash) throw unavailable();
    return entry;
  }

  async function savePair(pair, pdf) {
    const entry = checkSource();
    if (pdf ? entry.framedPDF : entry.framedPDF?.assetId !== pair.assetId) throw unavailable();
    const library = getLibrary();
    const next = { ...library, executions: { ...library.executions, [id]: { ...entry, framedPDF: pair } } };
    if (pdf) await store.commitLibraryAsset(pdf, next);
    else await store.saveLibrary(next);
    setLibrary(next);
  }

  async function changeDefault(defaultFormat) {
    const pair = checkSource().framedPDF;
    if (!pair || !['musicxml', 'pdf'].includes(defaultFormat)) throw unavailable();
    if (pair.defaultFormat !== defaultFormat) await savePair({ ...pair, defaultFormat });
  }

  function canSwitch() {
    if (recording?.()) throw new Error(ui('Finish the recording first.', 'Termina primero la grabación.'));
    if (busy || closed || session?.read().running) throw unavailable();
  }

  async function convert({ xml, selection, zoom, view, width, height, marks }) {
    canSwitch();
    if (checkSource().framedPDF) throw unavailable();
    busy = true;
    try {
      const { musicXMLToPDF } = await import('./musicxml-pdf.js');
      const { inspectPDF } = await import('./pdf-document.js');
      const bytes = await musicXMLToPDF({ xml, selection, marks, zoom, view, width, height });
      const base64 = bytesToBase64(bytes);
      await inspectPDF(base64);
      const asset = {
        id: uid(), pieceId: id, type: 'application/pdf', format: 'pdf', base64, sha256: await digest(bytes),
        name: (title || source.name).replace(/\.(mxl|musicxml|xml)$/i, '').slice(0, 246) + '.pdf',
        musicxmlSource: { id: source.id, sha256: source.sha256, selection, zoom, width, height, view },
      };
      await savePair({ assetId: asset.id, defaultFormat: 'pdf' }, asset);
      await present('pdf', asset);
    } finally { busy = false; }
  }

  async function openOther(format) {
    canSwitch();
    busy = true;
    try {
      const entry = checkSource();
      const asset = await resolveAsset(format === 'pdf' ? entry.framedPDF.assetId : entry.assetId);
      if (!asset?.base64) throw unavailable();
      await present(format, asset);
    } finally { busy = false; }
  }

  function finish() {
    if (switching) return;
    closed = true;
    onClose();
  }

  async function present(format, asset) {
    const pdf = format === 'pdf';
    const viewer = pdf ? await import('./pdf-viewer.js') : await import('./musicxml-viewer.js');
    const entry = checkSource();
    if (pdf ? asset.id !== entry.framedPDF?.assetId || asset.type !== 'application/pdf'
            : asset.id !== source.id || asset.sha256 !== source.sha256) throw unavailable();
    if (current) {
      switching = true;
      try {
        if (!await current.close()) throw new Error(ui('Could not save annotations.', 'No se pudieron guardar las anotaciones.'));
      } finally { switching = false; }
    }
    const formats = segment ? null : {
      defaultFormat: entry.framedPDF?.defaultFormat || null,
      onOpen: openOther, onDefault: changeDefault, onConvert: convert,
    };
    const shared = { asset, session, formats, onClose: finish };
    try {
      current = pdf ? await viewer.openScore({
        ...shared, title, loadStudy,
        save: annotations => store.saveAnnotations(asset.id, annotations),
        saveView: view => store.saveScoreView(asset.id, view),
      }) : await viewer.openMusicScore({
        ...shared, selection: entry.selection, start: segment?.start_measure_index || 0,
        end: segment?.end_measure_index_exclusive ?? entry.analysis?.metrics.measure_count
          ?? entry.parts.find(p => p.id === entry.selection[0]).measures,
        saveMarks: async musicxmlMarks => {
          const latest = await store.asset(source.id);
          if (!latest || latest.sha256 !== source.sha256) throw unavailable();
          await store.putAsset({ ...latest, musicxmlMarks });
        },
        onRendered,
      });
    } catch (error) {
      if (current) finish();
      throw error;
    }
  }

  const pair = !segment && initial.framedPDF;
  const pdf = pair?.defaultFormat === 'pdf' ? await resolveAsset(pair.assetId) : null;
  await present(pdf?.base64 ? 'pdf' : 'musicxml', pdf?.base64 ? pdf : source);
  return { close: () => !busy && current.close() };
}
