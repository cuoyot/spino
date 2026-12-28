import {defaultRestSeconds, maxRestSeconds} from './map.js';

// The buttons change the duration in five-second steps. Typing allows any whole second.
export function blockRestControl(block, t, save) {
  const control = document.createElement('section');
  control.className = 'st-rest-control';
  const id = 'rest-' + crypto.randomUUID();
  control.innerHTML = `<label for="${id}">${t.blockRest}</label>
    <span class="st-rest-stepper">
      <button type="button" aria-label="${t.blockRest} −5 s">−</button>
      <input id="${id}" type="number" inputmode="numeric" min="0" max="${maxRestSeconds}" step="1" data-rest-seconds>
      <span aria-hidden="true">s</span>
      <button type="button" aria-label="${t.blockRest} +5 s">+</button>
    </span><span role="alert"></span>`;
  const input = control.querySelector('input'), alert = control.querySelector('[role=alert]');
  const [less, more] = control.querySelectorAll('button');
  let saved = block.restSeconds ?? defaultRestSeconds;
  let requested = saved;
  function display(seconds) {
    input.value = seconds;
    less.disabled = seconds <= 0;
    more.disabled = seconds >= maxRestSeconds;
  }
  async function change(seconds) {
    const value = Number.isFinite(seconds) ? Math.min(maxRestSeconds, Math.max(0, Math.round(seconds))) : requested;
    display(value);
    alert.textContent = '';
    if (value === requested) return;
    requested = value;
    try {
      await save(value);
      saved = value;
    } catch {
      if (value !== requested) return;
      requested = saved;
      display(saved);
      alert.textContent = t.failed;
    }
  }
  input.onchange = () => change(input.valueAsNumber);
  input.onfocus = () => input.select();
  input.onkeydown = event => { if (event.key === 'Enter') input.blur(); };
  less.onclick = () => change(input.valueAsNumber - 5);
  more.onclick = () => change(input.valueAsNumber + 5);
  display(saved);
  return control;
}
