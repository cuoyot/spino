const labels = {
  en: ['Switch to light mode', 'Switch to dark mode'],
  es: ['Cambiar al modo claro', 'Cambiar al modo oscuro'],
  ca: ['Canvia al mode clar', 'Canvia al mode fosc'],
  de: ['Zum hellen Modus wechseln', 'Zum dunklen Modus wechseln'],
  hu: ['Váltás világos módra', 'Váltás sötét módra'],
};

// Set the palette before paint. Storage may be disabled in a private window.
export const themeHead = `<script>
(() => {
  const root = document.documentElement, key = 'spino.site.theme';
  function apply(theme) {
    const light = theme === 'light';
    root.dataset.theme = light ? 'light' : 'dark';
    document.querySelectorAll('.theme-toggle').forEach(button => {
      button.title = light ? button.dataset.dark : button.dataset.light;
      button.setAttribute('aria-label', button.title);
    });
  }
  function restore() {
    try { apply(localStorage.getItem(key)); } catch { apply(root.dataset.theme); }
  }
  restore();
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    document.querySelectorAll('.theme-toggle').forEach(button => button.addEventListener('click', () => {
      apply(root.dataset.theme === 'light' ? 'dark' : 'light');
      try { localStorage.setItem(key, root.dataset.theme); } catch {}
    }));
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.addEventListener('storage', event => { if (event.key === key) restore(); });
})();
</script>`;

export function themeButton(lang) {
  const [light, dark] = labels[lang] || labels.en;
  return `<button class="theme-toggle" type="button" aria-label="${light}" data-light="${light}" data-dark="${dark}">
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <g class="theme-sun"><circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></g>
      <path class="theme-moon" d="M20.9 14.1A9.2 9.2 0 0 1 9.9 3.1a9.2 9.2 0 1 0 11 11Z"/>
    </svg>
  </button>`;
}
