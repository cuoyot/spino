// The site is fully linked without JavaScript. Enhance navigation and the two galleries.
(() => {
  const menus = Array.from(document.querySelectorAll('.masthead details'));
  function closeOthers(target) {
    for (const menu of menus) if (menu !== target) menu.open = false;
  }
  menus.forEach(menu => menu.addEventListener('toggle', () => {
    if (menu.open) closeOthers(menu);
  }));
  document.addEventListener('click', event => closeOthers(event.target.closest('a') ? null : event.target.closest('details')));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    menus.find(menu => menu.open)?.querySelector('summary').focus();
    closeOthers(null);
  });
  document.addEventListener('focusin', event => closeOthers(event.target.closest('details')));

  const links = document.querySelectorAll('.masthead a[href^="#"]');
  const translations = document.querySelectorAll('.language-options a');
  function navigate(moveFocus) {
    const target = document.getElementById(location.hash.slice(1));
    const section = target?.closest('main > *') || document.getElementById('home');
    const hash = '#' + section.id;
    for (const link of links) {
      if (link.hash === hash) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
    for (const link of translations) link.hash = target ? location.hash : '';
    if (hash !== '#hanon') document.querySelector('#hanon video').pause();
    if (moveFocus) {
      const heading = section.querySelector('h1,h2') || section;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      if (section.id === 'downloads') section.scrollIntoView();
      else scrollTo(0,0);
    }
    if (target?.id.startsWith('faq-') && target.querySelector('details')) {
      target.querySelector('details').open = true;
      target.scrollIntoView();
    }
  }
  addEventListener('hashchange', () => navigate(true));
  navigate(false);

  const controls = document.querySelector('.selector');
  const buttons = controls.querySelectorAll('button');
  const photos = document.querySelectorAll('.mobile img');
  controls.hidden = false;
  buttons.forEach((button,index) => button.addEventListener('click', () => {
    buttons.forEach((item,i) => {
      item.setAttribute('aria-pressed',String(i===index));
      photos[i].hidden = i!==index;
    });
  }));

  const slides = document.querySelector('.slides');
  const steppers = document.querySelector('.steppers');
  const [back, next] = steppers.querySelectorAll('button');
  const items = Array.from(slides.children);
  let index = 0;
  function show(i) {
    index = (i + items.length) % items.length;
    items.forEach((item,j) => item.hidden = index !== j);
    steppers.querySelector('output').textContent = (index+1) + ' / ' + items.length;
  }
  back.onclick = () => show(index-1);
  next.onclick = () => show(index+1);
  document.getElementById('gallery').addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') show(index-1);
    if (event.key === 'ArrowRight') show(index+1);
  });
  let origin;
  slides.addEventListener('touchstart', event => origin = event.touches[0], {passive:true});
  slides.addEventListener('touchend', event => {
    if (!origin || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - origin.clientX;
    const dy = event.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.5)) show(index + (dx < 0 ? 1 : -1));
    origin = null;
  }, {passive:true});
  steppers.hidden = false;
  show(0);
})();
