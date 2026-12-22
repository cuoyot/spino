// The site is fully linked without JavaScript. Enhance the shared menu, product tour and image viewer.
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

  const zoom = document.querySelector('.zoom');
  if (zoom?.showModal) setupGallery(zoom);
  if (!document.getElementById('home')) return;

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
    const video = document.querySelector('#hanon video');
    if (hash !== '#hanon') video.pause();
    else if (!video.poster) video.poster = video.dataset.poster;
    if (hash === '#features') schedule();
    if (moveFocus) {
      const heading = section.querySelector('h1,h2') || section;
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      if (section.id === 'downloads' || section.id === 'spino-7' || section.id === 'practice') section.scrollIntoView();
      else scrollTo(0,0);
    }
    if (target?.id.startsWith('faq-') && target.querySelector('details')) {
      target.querySelector('details').open = true;
      target.scrollIntoView();
    }
  }
  addEventListener('hashchange', () => navigate(true));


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

  // Follow normal scrolling. Keep the matching device on screen only when
  // there is room for the story and its screenshot side by side.
  const tour = document.querySelector('.tour');
  const scenes = Array.from(tour.querySelectorAll('.scene'));
  const wide = matchMedia('(min-width:700px) and (orientation:landscape),(min-width:1025px)');
  const motion = matchMedia('(prefers-reduced-motion:no-preference)');
  const header = document.querySelector('.masthead');
  let scheduled = false;
  function followScroll() {
    scheduled = false;
    if (!tour.getClientRects().length) return;
    const center = (innerHeight + header.offsetHeight) / 2;
    const rects = scenes.map(scene => scene.firstElementChild.getBoundingClientRect());
    const index = rects.findIndex(r => r.bottom >= center);
    const active = index < 0 ? scenes.length - 1 : index;
    scenes.forEach((scene,i) => {
      const current = i === active;
      scene.classList.toggle('active', current);
      scene.querySelector('figure').inert = wide.matches && !current;
      if (current && motion.matches && wide.matches) {
        const rect = rects[i];
        const dy = (rect.top + rect.height/2 - center) / Math.max(rect.height,1);
        scene.style.setProperty('--drift', Math.round(32 * dy) + 'px');
      }
    });
  }
  function schedule() {
    if (scheduled || !tour.getClientRects().length) return;
    scheduled = true;
    requestAnimationFrame(followScroll);
  }
  if ('inert' in HTMLElement.prototype) {
    tour.classList.add('enhanced');
    addEventListener('scroll', schedule, {passive:true});
    addEventListener('resize', schedule);
    addEventListener('pageshow', schedule);
    tour.addEventListener('toggle', schedule, true);
    scenes.forEach((scene, i) => {
      const button = scene.querySelector('.advance');
      if (!button) return;
      button.hidden = false;
      button.onclick = () => {
        const heading = scenes[i+1].querySelector('h3');
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
        scenes[i+1].firstElementChild.scrollIntoView({block:'start',behavior:motion.matches?'smooth':'instant'});
      };
    });
  }

  // The tour uses thumbnail links. Arcade provides localized image links without
  // loading any screenshots until the viewer opens.
  function setupGallery(zoom) {
    const gallery = zoom.parentElement;
    const items = [...gallery.querySelectorAll('.frames a, a[data-alt]')];
    const large = zoom.querySelector('img');
    const page = zoom.querySelector('.zoom-page');
    let index = 0;
    function enlarge(i) {
      index = (i + items.length) % items.length;
      const link = items[index];
      const thumb = link.querySelector('img');
      page.scrollTop = 0;
      large.src = thumb?.src || link.href;
      large.alt = thumb?.alt || link.dataset.alt;
      zoom.querySelector('figcaption').textContent = (index+1) + ' / ' + items.length + ' · ' + large.alt;
      if (!zoom.open) zoom.showModal();
    }
    gallery.querySelectorAll('.scene').forEach(scene => {
      const button = scene.querySelector('.enlarge');
      button.hidden = false;
      button.onclick = () => enlarge(items.indexOf(scene.querySelector('.frames a')));
    });
    items.forEach((link,i) => link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      enlarge(i);
    }));
    zoom.querySelector('.zoom-prev').onclick = () => enlarge(index-1);
    zoom.querySelector('.zoom-next').onclick = () => enlarge(index+1);
    zoom.querySelector('.zoom-close').onclick = () => zoom.close();
    zoom.addEventListener('click', event => {
      if (event.target === zoom) zoom.close();
    });
    zoom.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') enlarge(index-1);
      if (event.key === 'ArrowRight') enlarge(index+1);
    });
    let origin;
    zoom.addEventListener('touchstart', event => origin = event.touches[0], {passive:true});
    zoom.addEventListener('touchend', event => {
      if (!origin || event.touches.length) return;
      const dx = event.changedTouches[0].clientX - origin.clientX;
      const dy = event.changedTouches[0].clientY - origin.clientY;
      if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.5)) enlarge(index + (dx < 0 ? 1 : -1));
      origin = null;
    }, {passive:true});
    addEventListener('hashchange', () => { if (zoom.open) zoom.close(); });
  }
  navigate(false);
})();
