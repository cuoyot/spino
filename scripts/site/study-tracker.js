for (const tracker of document.querySelectorAll('.stp-tracker')) {
  const days = [...tracker.querySelectorAll('.stp-day input')];
  const goal = tracker.querySelector('.stp-goal');
  const inputs = [goal, ...days];
  const bars = tracker.querySelectorAll('.stp-track span');
  const title = tracker.querySelector('.stp-title');
  const progress = tracker.querySelector('.stp-progress');
  const total = tracker.querySelector('.stp-total');
  const message = tracker.querySelector('.stp-message');
  const example = tracker.querySelector('.stp-example');
  const print = tracker.querySelector('.stp-print');

  function update(sample = false) {
    title.textContent = sample ? example.textContent : title.dataset.mine;
    example.hidden = sample;
    const valid = inputs.every(field => field.validity.valid);
    for (const field of inputs) field.setAttribute('aria-invalid', String(!field.validity.valid));
    const minutes = days.map(day => day.validity.valid ? day.valueAsNumber || 0 : 0);
    const scale = Math.max(1, ...minutes);
    bars.forEach((bar, i) => bar.style.setProperty('--stp-height', minutes[i] / scale * 100 + '%'));
    const sum = minutes.reduce((value, day) => value + day, 0);
    const difference = goal.valueAsNumber - sum;
    const complete = valid && difference <= 0;
    tracker.classList.toggle('stp-met', complete);
    print.disabled = !valid;
    progress.hidden = !valid;
    if (valid) {
      progress.max = goal.valueAsNumber;
      progress.value = Math.min(sum, progress.max);
    }
    const label = difference > 0 ? tracker.dataset.remaining : difference < 0 ? tracker.dataset.over : tracker.dataset.reached;
    total.textContent = valid ? sum : '—';
    message.textContent = valid ? label.replace('{n}', Math.abs(difference)) : tracker.dataset.error;
  }

  for (const field of inputs) {
    field.disabled = false;
    field.addEventListener('input', () => update());
  }
  tracker.querySelector('.stp-reset').addEventListener('click', () => {
    for (const day of days) day.value = '';
    if (!goal.validity.valid) goal.value = goal.defaultValue;
    update();
    days[0].focus();
  });
  example.addEventListener('click', () => {
    for (const field of inputs) field.value = field.defaultValue;
    update(true);
    days[0].focus();
  });
  print.addEventListener('click', () => {
    if (typeof window.print !== 'function') return;
    tracker.classList.add('stp-printing');
    window.addEventListener('afterprint', () => tracker.classList.remove('stp-printing'), { once: true });
    window.print();
  });
  print.hidden = typeof window.print !== 'function';
  tracker.querySelector('.stp-tools').hidden = false;
  tracker.querySelector('.stp-hint').hidden = false;
  update(true);
}
