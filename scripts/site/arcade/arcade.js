// A self-paced, five-note example. It never writes to the game's progress or settings.
(() => {
  const panel = document.querySelector('.console');
  const keys = [...panel.querySelectorAll('[data-midi]')];
  const notes = [...panel.querySelectorAll('[data-note]')];
  const lives = panel.querySelector('.lives');
  const status = panel.querySelector('[role=status]');
  const sound = panel.querySelector('.sound');
  const replay = panel.querySelector('.replay');
  const samples = ['C4','Db4','D4','Eb4','E4','F4','Gb4','G4','Ab4','A4','Bb4','B4','C5'];
  const audio = new Map();
  let step = 0;
  let hearts = lives.children.length;

  function playSound(key) {
    if (sound.getAttribute('aria-pressed') !== 'true') return;
    if (!audio.has(key)) {
      const file = samples[Number(key.dataset.midi) - 60];
      audio.set(key, new Audio('/arcade/flow/assets/piano/' + file + '.mp3'));
    }
    const note = audio.get(key);
    note.currentTime = 0;
    note.play().catch(() => { /* Keep the keys usable without audio. */ });
  }

  function update(miss = false) {
    const next = hearts && notes[step];
    const target = next && keys.find(key => key.dataset.midi === next.dataset.note);
    keys.forEach(key => key.classList.toggle('is-next', key === target));
    notes.forEach((note,i) => {
      note.classList.toggle('current', note === next);
      note.classList.toggle('played', i < step);
    });
    [...lives.children].forEach((heart,i) => heart.classList.toggle('lost', i >= hearts));
    lives.setAttribute('aria-label', lives.dataset.name + ' ' + hearts);
    panel.classList.toggle('won', step === notes.length);
    replay.hidden = Boolean(target);
    if (target) {
      const prompt = miss ? panel.dataset.wrong : panel.dataset.play;
      status.textContent = prompt + ' ' + target.textContent + ' · ' + (step + 1) + '/' + notes.length;
    } else {
      status.textContent = hearts ? panel.dataset.win : panel.dataset.lost;
    }
  }

  keys.forEach(key => {
    key.disabled = false;
    key.addEventListener('click', () => {
      playSound(key);
      if (!replay.hidden) return;
      const miss = key.dataset.midi !== notes[step].dataset.note;
      if (miss) hearts--;
      else step++;
      update(miss);
      if (!replay.hidden && key.matches(':focus-visible')) replay.focus({preventScroll:true});
    });
  });
  replay.addEventListener('click', () => {
    step = 0;
    hearts = lives.children.length;
    update();
    panel.querySelector('.is-next').focus({preventScroll:true});
  });
  sound.hidden = false;
  sound.addEventListener('click', () => {
    const mute = sound.getAttribute('aria-pressed') === 'true';
    sound.setAttribute('aria-pressed',String(!mute));
    if (mute) audio.forEach(note => note.pause());
  });
  document.querySelector('.instrument figcaption').hidden = false;
  update();

  function syncSection() {
    const hash = location.hash;
    if (hash === '#android-auto-review') document.getElementById('android-auto-review').open = true;
    document.querySelectorAll('.language-options a').forEach(link => {
      link.hash = document.getElementById(hash.slice(1)) ? hash : '';
    });
  }
  window.addEventListener('hashchange', syncSection);
  syncSection();
})();
