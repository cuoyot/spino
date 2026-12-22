for (const exercise of document.querySelectorAll('.sap-exercise')) {
  const fingers = exercise.querySelectorAll('.sap-finger');
  const notes = exercise.querySelectorAll('.sap-note');
  const marker = exercise.querySelector('.sap-mark');
  const status = exercise.querySelector('.sap-status');
  const text = exercise.dataset;

  function choose(value) {
    for (const finger of fingers) finger.setAttribute('aria-pressed', String(finger.dataset.finger === value));
  }
  function mark(visible) {
    marker.setAttribute('aria-pressed', String(visible));
    exercise.classList.toggle('sap-unmarked', !visible);
  }
  function annotate(note, value) {
    const label = note.dataset.name + ' · ' + (value ? text.fingerName + ' ' + value : text.empty);
    note.setAttribute('aria-label', label);
    note.querySelector('span').textContent = value;
    return label;
  }

  for (const finger of fingers) finger.addEventListener('click', () => choose(finger.dataset.finger));
  for (const note of notes) {
    note.disabled = false;
    note.addEventListener('click', () => {
      const selected = exercise.querySelector('.sap-finger[aria-pressed=true]').dataset.finger;
      const previous = note.querySelector('span').textContent;
      status.textContent = annotate(note, previous === selected ? '' : selected);
    });
  }
  marker.addEventListener('click', () => mark(marker.getAttribute('aria-pressed') !== 'true'));
  exercise.querySelector('.sap-reset').addEventListener('click', () => {
    choose('2');
    mark(true);
    for (const note of notes) annotate(note, note.dataset.initial);
    status.textContent = text.restored;
  });
  for (const bar of exercise.querySelectorAll('[hidden]')) bar.hidden = false;
}
