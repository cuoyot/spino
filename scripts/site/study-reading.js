(() => {
  const naturals = [0, 2, 4, 5, 7];
  // Move by step or third, then resolve to C, E or G.
  function phrase(previous) {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const notes = [pick([0,2,4].filter(i => i !== previous[0]))];
    while (notes.length < 8) {
      const pool = notes.length === 7 ? [0,2,4] : [0,1,2,3,4];
      notes.push(pick(pool.filter(n => n !== notes.at(-1) && Math.abs(n-notes.at(-1)) <= 2)));
    }
    return notes;
  }

  let audio;
  function play(pitch) {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const now = audio.currentTime;
      const hz = 440 * 2 ** ((pitch-9)/12);
      const envelope = audio.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(.14, now + .009);
      envelope.gain.exponentialRampToValueAtTime(.001, now + .75);
      envelope.connect(audio.destination);
      for (const [multiple, level] of [[1,1],[2,.25],[3,.08]]) {
        const osc = audio.createOscillator(), gain = audio.createGain();
        osc.frequency.value = hz * multiple;
        gain.gain.value = level;
        osc.connect(gain).connect(envelope);
        osc.start(now);
        osc.stop(now + .76);
      }
      return true;
    } catch { return false; }
  }

  function setup(root) {
    const get = selector => root.querySelector(selector);
    const t = JSON.parse(root.dataset.copy);
    const score = get('.srp-score');
    const slots = [...root.querySelectorAll('.srp-note')];
    const keys = [...root.querySelectorAll('[data-pitch]')];
    const progress = get('.srp-progress');
    const feedback = get('.srp-feedback');
    const hints = get('.srp-hints');
    const listen = get('.srp-listen');
    let notes = Array.from(root.dataset.notes, Number);
    let at = 0, misses = 0, missed = false, demo = -1, timer, release;

    function draw() {
      slots.forEach((slot, i) => {
        const state = i < at ? 'past' : i === at ? 'now' : 'later';
        slot.dataset.step = demo === -1 ? state : i === demo ? 'now' : 'later';
      });
      progress.textContent = at + ' / ' + notes.length;
      root.classList.toggle('srp-complete', at === notes.length);
    }
    function highlight(pitch, state) {
      clearTimeout(release);
      keys.forEach(key => {
        if (Number(key.dataset.pitch) === pitch) key.dataset.flash = state;
        else delete key.dataset.flash;
      });
      if (state) release = setTimeout(() => highlight(), 290);
    }
    function stop() {
      clearTimeout(timer);
      demo = -1;
      listen.querySelector('span').textContent = t.listen;
      listen.querySelector('path').setAttribute('d', 'M6 4l13 8L6 20z');
      highlight();
      draw();
    }
    function hear() {
      if (++demo >= notes.length) return stop();
      const pitch = naturals[notes[demo]];
      if (!play(pitch)) {
        feedback.textContent = t.silent;
        return stop();
      }
      draw();
      highlight(pitch, 'hear');
      timer = setTimeout(hear, 600);
    }
    function reset(fresh) {
      at = misses = 0;
      missed = false;
      if (fresh) {
        notes = phrase(notes);
        root.dataset.notes = notes.join('');
        score.setAttribute('aria-label', t.title + ' · ' + notes.map(n => t.names[n]).join(', '));
        slots.forEach((slot,i) => {
          const note = notes[i];
          slot.querySelector('.srp-tone').setAttribute('transform', 'translate(0 ' + (102 - 7*note) + ')');
          slot.querySelector('.srp-ledger').setAttribute('visibility', note === 0 ? 'visible' : 'hidden');
          slot.querySelector('text').textContent = t.names[note];
        });
      }
      feedback.textContent = t.start;
      stop();
    }
    function press(pitch) {
      if (demo !== -1) stop();
      play(pitch);
      if (at === notes.length) return highlight(pitch, 'hear');
      const target = naturals[notes[at]];
      if (pitch !== target) {
        missed = true;
        highlight(pitch, 'miss');
        feedback.textContent = pitch < target ? t.higher : t.lower;
        return;
      }
      if (missed) misses++;
      missed = false;
      at++;
      draw();
      highlight(pitch, 'hit');
      feedback.textContent = at === notes.length
        ? t.done.replace('#', notes.length - misses)
        : t.next + ' (' + at + '/8)';
    }
    keys.forEach(key => key.addEventListener('click', () => press(Number(key.dataset.pitch))));
    root.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || !/^[1-5]$/.test(event.key)) return;
      event.preventDefault();
      press(naturals[Number(event.key) - 1]);
    });
    hints.addEventListener('click', () => {
      const show = hints.getAttribute('aria-pressed') !== 'true';
      hints.setAttribute('aria-pressed', String(show));
      root.classList.toggle('srp-labelled', show);
    });
    listen.addEventListener('click', () => {
      if (demo !== -1) return stop();
      listen.querySelector('span').textContent = t.stop;
      listen.querySelector('path').setAttribute('d', 'M6 6h12v12H6z');
      hear();
    });
    get('.srp-retry').addEventListener('click', () => reset(false));
    get('.srp-new').addEventListener('click', () => reset(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && demo !== -1) stop();
    });
  }
  document.querySelectorAll('.srp-player').forEach(setup);
})();
