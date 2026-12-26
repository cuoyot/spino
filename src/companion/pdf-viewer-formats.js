import { getAppLanguage, localizeMessage } from './locale.js';
import './score-formats.css';

const copy = {
  en: {
    convert: 'Convert to PDF', confirm: 'Create PDF', cancel: 'Cancel', busy: 'Creating PDF…', retry: 'Try again',
    portrait: 'Portrait', landscape: 'Landscape',
    layout: 'The PDF layout will be fixed at the current zoom and orientation. Visible parts and fingerings will be printed on the pages.',
    original: 'SPino will keep the original MusicXML. MIDI following is only available in MusicXML.',
    next: 'The PDF will open by default. You can change this in Framing.',
    musicxml: 'Open MusicXML', pdf: 'Open PDF', view: 'View now', preferred: 'Default', error: 'Could not complete the action.',
  },
  es: {
    convert: 'Convertir a PDF', confirm: 'Crear PDF', cancel: 'Cancelar', busy: 'Creando PDF…', retry: 'Reintentar',
    portrait: 'Vertical', landscape: 'Horizontal',
    layout: 'El PDF tendrá una maquetación fija con el zoom y la orientación actuales. Las partes y digitaciones visibles quedarán impresas en las páginas.',
    original: 'SPino conservará el MusicXML original. El seguimiento MIDI solo estará disponible en MusicXML.',
    next: 'El PDF se abrirá por defecto. Puedes cambiarlo en Encuadre.',
    musicxml: 'Abrir MusicXML', pdf: 'Abrir PDF', view: 'Ver ahora', preferred: 'Por defecto', error: 'No se ha podido completar la acción.',
  },
  ca: {
    convert: 'Converteix a PDF', confirm: 'Crea el PDF', cancel: 'Cancel·la', busy: 'S’està creant el PDF…', retry: 'Torna-ho a provar',
    portrait: 'Vertical', landscape: 'Horitzontal',
    layout: 'El PDF tindrà una maquetació fixa amb el zoom i l’orientació actuals. Les parts i les digitacions visibles quedaran impreses a les pàgines.',
    original: 'SPino conservarà el MusicXML original. El seguiment MIDI només estarà disponible en MusicXML.',
    next: 'El PDF s’obrirà per defecte. Ho pots canviar a Enquadrament.',
    musicxml: 'Obre el MusicXML', pdf: 'Obre el PDF', view: 'Veure ara', preferred: 'Per defecte', error: 'No s’ha pogut completar l’acció.',
  },
  de: {
    convert: 'In PDF umwandeln', confirm: 'PDF erstellen', cancel: 'Abbrechen', busy: 'PDF wird erstellt…', retry: 'Erneut versuchen',
    portrait: 'Hochformat', landscape: 'Querformat',
    layout: 'Das PDF erhält ein festes Layout mit dem aktuellen Zoom und der aktuellen Ausrichtung. Sichtbare Stimmen und Fingersätze werden mitgedruckt.',
    original: 'SPino behält die ursprüngliche MusicXML-Datei. Die MIDI-Verfolgung ist nur in MusicXML verfügbar.',
    next: 'Das PDF wird standardmäßig geöffnet. Du kannst dies im Bereich „Seitenausschnitt“ ändern.',
    musicxml: 'MusicXML öffnen', pdf: 'PDF öffnen', view: 'Anzeigen', preferred: 'Standard', error: 'Die Aktion konnte nicht abgeschlossen werden.',
  },
  hu: {
    convert: 'Átalakítás PDF-be', confirm: 'PDF létrehozása', cancel: 'Mégse', busy: 'PDF készítése…', retry: 'Újra',
    portrait: 'Álló', landscape: 'Fekvő',
    layout: 'A PDF elrendezése a jelenlegi nagyítással és tájolással rögzül. A látható szólamok és ujjrendek rákerülnek az oldalakra.',
    original: 'A SPino megőrzi az eredeti MusicXML-fájlt. A MIDI-követés csak MusicXML-ben működik.',
    next: 'Alapértelmezés szerint a PDF nyílik meg. Ezt az Oldalkivágás résznél módosíthatod.',
    musicxml: 'MusicXML megnyitása', pdf: 'PDF megnyitása', view: 'Megnyitás', preferred: 'Alapértelmezett', error: 'A művelet nem sikerült.',
  },
};

function button(text, key, value = '') {
  const node = document.createElement('button');
  node.type = 'button';
  node.dataset[key] = value;
  node.textContent = text;
  return node;
}

function message(error, t) {
  return error?.message ? localizeMessage(error.message) : t.error;
}

function confirmConversion(host, t, frame, onConvert) {
  const dialog = document.createElement('dialog');
  dialog.dataset.conversionDialog = '';
  dialog.setAttribute('aria-label', t.convert);
  const title = document.createElement('h2');
  title.textContent = t.convert;
  const summary = document.createElement('strong');
  const orientation = frame.width > frame.height ? t.landscape : t.portrait;
  summary.textContent = `${Math.round(frame.zoom * 100)} % · ${orientation} · ${frame.width} × ${frame.height} px`;
  dialog.append(title, summary);
  for (const text of [t.layout, t.original, t.next]) {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    dialog.append(paragraph);
  }
  const error = document.createElement('div');
  error.setAttribute('role', 'alert');
  const actions = document.createElement('div');
  actions.className = 'score-conversion-actions';
  const cancel = button(t.cancel, 'cancelPdf');
  const confirm = button(t.confirm, 'confirmPdf');
  actions.append(cancel, confirm);
  dialog.append(error, actions);

  dialog.addEventListener('cancel', event => {
    event.stopPropagation();
    if (confirm.disabled) event.preventDefault();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  cancel.onclick = () => { if (!confirm.disabled) dialog.close(); };
  confirm.onclick = async () => {
    if (confirm.disabled) return;
    confirm.disabled = cancel.disabled = true;
    dialog.setAttribute('aria-busy', 'true');
    confirm.textContent = t.busy;
    error.textContent = '';
    try {
      await onConvert(frame);
      dialog.close();
    } catch (reason) {
      dialog.removeAttribute('aria-busy');
      confirm.disabled = cancel.disabled = false;
      confirm.textContent = t.retry;
      error.textContent = message(reason, t);
      confirm.focus();
    }
  };
  host.append(dialog);
  dialog.showModal();
}

export function scoreFormats({ current, defaultFormat, onOpen, onDefault, onConvert, snapshot }) {
  const t = copy[getAppLanguage()] || copy.en;
  const host = document.createElement('div');
  host.className = 'score-formats';
  const error = document.createElement('div');
  error.setAttribute('role', 'alert');
  // Keep the viewer's page-turn shortcuts out of the controls and confirmation.
  host.addEventListener('keydown', event => event.stopPropagation());
  host.addEventListener('click', event => event.stopPropagation());
  if (!defaultFormat) {
    const convert = button(t.convert, 'convertPdf');
    convert.setAttribute('aria-haspopup', 'dialog');
    convert.onclick = () => {
      if (host.querySelector('dialog[open]')) return;
      error.textContent = '';
      try { confirmConversion(host, t, snapshot(), onConvert); }
      catch (reason) { error.textContent = message(reason, t); }
    };
    host.append(convert, error);
    return host;
  }

  host.classList.add('score-versions');
  const controls = [];
  let preferred = defaultFormat;

  async function change(input, permanent) {
    if (host.hasAttribute('aria-busy')) return;
    host.setAttribute('aria-busy', 'true');
    error.textContent = '';
    for (const control of controls) control.disabled = true;
    try {
      if (permanent) {
        await onDefault(input.value);
        preferred = input.value;
      } else {
        await onOpen(input.value);
      }
    } catch (reason) {
      error.textContent = message(reason, t);
    } finally {
      host.removeAttribute('aria-busy');
      for (const control of controls) {
        control.disabled = false;
        control.checked = control.value === (control.name === 'score-default' ? preferred : current);
      }
      if (input.isConnected && !document.activeElement?.closest('input, button, select')) {
        controls.find(node => node.name === input.name && node.checked)?.focus({ preventScroll: true });
      }
    }
  }

  // The two native groups support arrow keys independently. Rows stay in the
  // same order even when the open version differs from the saved preference.
  for (const permanent of [false, true]) {
    const group = document.createElement('div');
    group.className = permanent ? 'score-default-format' : 'score-current-format';
    const title = permanent ? t.preferred : t.view;
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', title);
    const heading = document.createElement('span');
    heading.textContent = title;
    group.append(heading);
    for (const [value, name] of [['musicxml', 'MusicXML'], ['pdf', 'PDF']]) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = permanent ? 'score-default' : 'score-current';
      input.value = value;
      input.checked = value === (permanent ? preferred : current);
      input.dataset[permanent ? 'defaultFormat' : 'openFormat'] = value;
      input.setAttribute('aria-label', permanent ? title + ' · ' + name : t[value]);
      input.onchange = () => change(input, permanent);
      label.title = permanent ? `${title} · ${name}` : t[value];
      if (permanent) {
        label.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 2.8 2.9 6 6.6.96-4.77 4.64 1.13 6.57L12 17.86l-5.86 3.11 1.13-6.57L2.5 9.76l6.6-.96Z"/></svg>';
      } else label.textContent = name;
      label.prepend(input);
      controls.push(input);
      group.append(label);
    }
    host.append(group);
  }
  host.append(error);
  return host;
}
