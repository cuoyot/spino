(() => {
  for (const player of document.querySelectorAll('.shp-player')) {
    const find = name => player.querySelector('.shp-' + name);
    const steps = player.querySelectorAll('.shp-step');
    const notes = player.querySelectorAll('.shp-note');
    const keys = player.querySelectorAll('.shp-key');
    const play = find('play'), sound = find('sound'), hint = find('hint');
    const tempo = find('tempo input');
    let index = 0, running = false, muted = false, timer, next, audio, voice;

    function silence() {
      if (!voice) return;
      const now = audio.currentTime;
      voice.gain.cancelScheduledValues(now);
      voice.gain.setTargetAtTime(0, now, .006);
      voice = null;
    }

    function unavailable() {
      muted = true;
      sound.disabled = true;
      sound.classList.add('shp-off');
      sound.setAttribute('aria-label', sound.dataset.error);
      sound.title = hint.textContent = sound.dataset.error;
    }

    // Only a user action can create or resume the audio context.
    function enableSound() {
      if (muted) return;
      try {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state !== 'running') audio.resume().catch(unavailable);
      } catch {
        unavailable();
      }
    }

    function tone(key) {
      silence();
      if (muted || !audio) return;
      const now = audio.currentTime;
      const freq = 440 * 2 ** (([0,2,4,5,7,9,11,12][key] - 9) / 12);
      const note = audio.createOscillator();
      voice = audio.createGain();
      note.type = 'triangle';
      note.frequency.value = freq;
      voice.gain.setValueAtTime(0, now);
      voice.gain.linearRampToValueAtTime(.14, now + .009);
      voice.gain.exponentialRampToValueAtTime(.0001, now + .8);
      note.connect(voice).connect(audio.destination);
      note.start(now);
      note.stop(now + .82);
    }

    function select(i) {
      index = i;
      const key = Number(steps[i].dataset.key);
      steps.forEach((step,j) => {
        if (i === j) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
        notes[j].classList.toggle('shp-active', i === j);
      });
      keys.forEach((el,j) => el.classList.toggle('shp-active', key === j));
      tone(key);
    }

    function schedule() {
      clearTimeout(timer);
      // A quarter-note beat contains two notes. Skip timer drift without
      // playing a burst of missed notes when a tab becomes unresponsive.
      const duration = 30000 / Number(tempo.value);
      next += duration;
      if (next <= performance.now()) next = performance.now() + duration;
      timer = setTimeout(() => {
        select((index + 1) % steps.length);
        schedule();
      }, next - performance.now());
    }

    function setRunning(value) {
      running = value;
      clearTimeout(timer);
      play.classList.toggle('shp-running', running);
      play.querySelector('span').textContent = running ? play.dataset.pause : play.dataset.play;
      if (!running) return silence();
      enableSound();
      select(index);
      next = performance.now();
      schedule();
    }

    play.addEventListener('click', () => setRunning(!running));
    find('restart').addEventListener('click', () => {
      index = 0;
      setRunning(true);
    });
    sound.addEventListener('click', () => {
      muted = !muted;
      const label = muted ? sound.dataset.unmute : sound.dataset.mute;
      sound.setAttribute('aria-label', label);
      sound.title = label;
      sound.classList.toggle('shp-off', muted);
      if (muted) silence();
      else enableSound();
    });
    tempo.addEventListener('input', () => {
      find('tempo span').textContent = tempo.value + ' BPM';
      if (running) {
        next = performance.now();
        schedule();
      }
    });
    steps.forEach((step,i) => {
      step.disabled = false;
      step.addEventListener('click', () => {
        setRunning(false);
        enableSound();
        select(i);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setRunning(false);
    });
    window.addEventListener('pagehide', () => setRunning(false));
    find('controls').hidden = hint.hidden = false;
  }
})();
