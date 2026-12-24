import { ui } from './locale.js';
import { applyTextFont } from './pdf-fonts.js';

// Keep the input on the same page coordinates as the SVG text, including at zoom.
export function inlineTextEditor({ paper, viewport, mark, finish }) {
  const input = document.createElement('textarea');
  input.className = 'pdf-inline-text';
  input.setAttribute('aria-label', ui('Text on the score', 'Texto en la partitura'));
  input.maxLength = 500;
  input.enterKeyHint = 'done';
  input.wrap = 'off';
  paper.append(input);

  const screen = window.visualViewport;
  const stage = paper.parentElement;
  const initialScroll = viewport.scrollTop;
  const initialWidth = viewport.clientWidth;
  const initialHeight = screen?.height ?? viewport.clientHeight;
  let keyboardOpen = false;
  // Keep the keyboard and selection focus alive when moving to another annotation.
  function show(next) {
    mark = next;
    const point = mark.points[0];
    input.style.left = `${point.x * 100}%`;
    input.style.top = `${point.y * 100}%`;
    input.style.color = mark.color;
    applyTextFont(input, mark.font);
    input.value = mark.text;
    layout();
    if (mark.font) document.fonts.ready.then(() => { if (input.isConnected) layout(); });
    input.setSelectionRange(mark.text.length, mark.text.length);
  }
  function reveal() {
    const top = screen?.offsetTop ?? 0;
    const height = screen?.height ?? viewport.clientHeight;
    // The iOS keyboard can cover the bottom of the layout viewport without resizing it.
    stage.style.marginBottom = `${Math.max(0, viewport.clientHeight - height)}px`;
    const rect = input.getBoundingClientRect();
    if (rect.bottom > top + height - 12) viewport.scrollTop += rect.bottom - top - height + 12;
    else if (rect.top < top + 12) viewport.scrollTop += rect.top - top - 12;
  }
  function layout() {
    const width = paper.getBoundingClientRect().width;
    const size = width * (mark.fontSize ?? .025);
    // Keep the native font at least 16px to avoid focus zoom on iOS.
    const scale = Math.min(1, size / 16);
    input.style.fontSize = `${Math.max(16, size)}px`;
    // Align the native line box with the hanging baseline used by PDF text marks.
    input.style.transform = `scale(${scale}) translateY(-.18em)`;
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.width = `${Math.max(32, Math.min(input.scrollWidth + 4, width * (1 - mark.points[0].x) / scale))}px`;
    input.style.height = `${Math.min(input.scrollHeight + 1, (screen?.height ?? viewport.clientHeight) * .75 / scale)}px`;
    reveal();
  }
  function keyboardResize() {
    const height = screen?.height ?? viewport.clientHeight;
    if (viewport.clientWidth === initialWidth) {
      if (initialHeight - height > 100) keyboardOpen = true;
      // Some mobile keyboards dismiss without blurring the textarea.
      if (keyboardOpen && height >= initialHeight - 32) { finish(); return; }
    }
    layout();
  }
  let multiline = false;
  function keydown(event) {
    if (event.isComposing) return;
    multiline = event.key === 'Enter' && event.shiftKey;
    if (event.key === 'Escape' || (event.key === 'Enter' && !event.shiftKey)) {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Escape');
    }
  }
  const blur = () => finish();
  input.addEventListener('keydown', keydown);
  // A virtual Done key may only fire beforeinput, with no identifiable keydown.
  input.addEventListener('beforeinput', event => {
    if (!multiline && !event.isComposing && event.inputType === 'insertLineBreak') {
      event.preventDefault();
      finish();
    }
    multiline = false;
  });
  input.addEventListener('blur', blur);
  input.addEventListener('input', layout);
  const resizeTarget = screen ?? window;
  resizeTarget.addEventListener('resize', keyboardResize);
  show(mark);
  return {
    input, get mark() { return mark; }, show, layout, initialWidth,
    remove() {
      resizeTarget.removeEventListener('resize', keyboardResize);
      input.removeEventListener('blur', blur);
      input.remove();
      stage.style.marginBottom = '';
      viewport.scrollTop = initialScroll;
    },
  };
}
