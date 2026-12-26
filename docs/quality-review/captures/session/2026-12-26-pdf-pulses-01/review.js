import './src/style.css';
import './src/layout.css';
import './src/companion/theme.css';
import './src/companion/appearance.css';
import './src/midi-indicator.css';
import { openScore } from './src/companion/pdf-viewer.js';
import { setAppLanguage, ui } from './src/companion/locale.js';

const params = new URLSearchParams(location.search);
setAppLanguage(params.get('lang') || 'en');
const target = document.querySelector('main p'), input = document.querySelector('input'), demo = document.querySelector('button');
target.textContent = ui('Try the PDF metronome. Changes last until you close the score.', 'Prueba el metrónomo para PDF. Los cambios se descartan al cerrar la partitura.');
document.querySelector('label span').textContent = ui('Open a local PDF', 'Abrir un PDF local');
demo.textContent = ui('Open the rhythm study', 'Abrir el estudio de ritmo');

async function open(file, example = false) {
  const base64 = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  await openScore({ asset: { name: file.name || 'Pulse study', base64 }, save: async () => {} });
  const button = name => document.querySelector('[data-pulse=' + name + ']');
  button('toggle').click();
  if (example) return;
  const set = (element, value) => {
    element.value = value;
    element.dispatchEvent(new Event('change'));
  };
  if (params.has('bpm')) set(document.querySelector('.pulse-tempo input'), params.get('bpm'));
  if (params.has('clicks')) set(button('subdivision'), params.get('clicks'));
  for (let n = 1; n < Number(params.get('page')); n++) {
    const next = document.querySelector('[data-pdf=next]');
    if (next.disabled) break;
    next.click();
    while (document.querySelector('.pdf-paper')?.getAttribute('aria-busy') === 'true') await new Promise(r=>setTimeout(r,25));
  }
  button('toggle').click();
}
input.onchange = () => {
  const file = input.files[0];
  if (file) void open(file);
  input.value = '';
};
demo.onclick = async () => open(await (await fetch('./rhythm.pdf')).blob(), true);
