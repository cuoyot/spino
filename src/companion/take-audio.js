// Offline mono piano analysis. Separate the short windows needed for timing
// from the longer windows needed to distinguish neighboring fundamentals.
const clamp = x => Math.max(0, Math.min(1, x));
const keys = Array.from({ length: 88 }, (_, i) => 440 * 2 ** ((i + 21 - 69) / 12));

// Reuse the radix-2 FFT and Hann window across frames. No spectrogram is kept.
function spectrum(size) {
  const re = new Float32Array(size), im = new Float32Array(size);
  const reverse = new Uint32Array(size), window = new Float32Array(size);
  const cos = new Float32Array(size / 2), sin = new Float32Array(size / 2);
  for (let i = 0; i < size; i++) {
    reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) * (size >> 1));
    if (i < size / 2) {
      cos[i] = Math.cos(2 * Math.PI * i / size);
      sin[i] = -Math.sin(2 * Math.PI * i / size);
    }
  }
  let previous = 0;
  return (samples, start, length, out) => {
    if (length !== previous) {
      for (let i = 0; i < length; i++) window[i] = (2 - 2 * Math.cos(2 * Math.PI * i / length)) / length;
      previous = length;
    }
    im.fill(0);
    if (length < size || start < 0 || start + length > samples.length) re.fill(0);
    for (let i = Math.max(0, -start), end = Math.min(length, samples.length - start); i < end; i++) {
      re[reverse[i]] = samples[start + i] * window[i];
    }
    for (let half = 1; half < size; half *= 2) {
      const stride = size / (2 * half);
      for (let base = 0; base < size; base += 2 * half) {
        for (let i = base, k = 0; i < base + half; i++, k += stride) {
          const j = i + half;
          const x = re[j] * cos[k] - im[j] * sin[k];
          const y = re[j] * sin[k] + im[j] * cos[k];
          re[j] = re[i] - x;
          im[j] = im[i] - y;
          re[i] += x;
          im[i] += y;
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(re[i] ** 2 + im[i] ** 2);
  };
}

function findAttacks(samples, rate, progress) {
  const size = 2 ** Math.round(Math.log2(rate * .032)), hop = Math.round(rate * .008);
  const fft = spectrum(size), flux = new Float32Array(Math.ceil(samples.length / hop) + 1);
  const history = new Float32Array(size / 2), novelty = new Float32Array(flux.length);
  let current = new Float32Array(size / 2), last = current.slice(), prior = current.slice();
  for (let frame = 0; frame < flux.length; frame++) {
    fft(samples, frame * hop - size / 2, size, current);
    // Compare with 16 ms ago. Adjacent bins suppress small shifts in ringing
    // partials. Compress strong peaks and attenuate changes near the noise floor.
    let rise = 0;
    for (let k = 1; k < current.length - 1; k++) {
      const delta = current[k] - Math.max(prior[k], .8 * prior[k - 1], .8 * prior[k + 1]);
      // Slightly detuned strings beat against each other. Check for energy
      // beyond recent peaks (about 125 ms half-life) to avoid re-counting them.
      if (delta > 0) {
        const change = delta * delta / (current[k] + .001);
        rise += change;
        if (current[k] > history[k] * 1.65) novelty[frame] += change;
      }
      history[k] = Math.max(last[k], history[k] * .957);
    }
    flux[frame] = rise;
    const tmp = prior;
    prior = last;
    last = current;
    current = tmp;
    if (frame % 128 === 0) progress(.7 * frame / flux.length);
  }

  const attacks = [];
  for (let i = 0; i < flux.length; i++) {
    if (flux[i] < .0005 || flux[i - 1] >= flux[i] || flux[i + 1] > flux[i]) continue;
    // Local maximum over 80 ms. Estimate background activity on either
    // side so an abrupt transition from forte to piano is still detectable.
    let left = 0, right = 0, peak = true;
    for (let d = 1; d <= 20; d++) {
      if (d <= 5 && (flux[i - d] >= flux[i] || flux[i + d] > flux[i])) { peak = false; break; }
      if (d > 3) {
        left += flux[i - d] || 0;
        right += flux[i + d] || 0;
      }
    }
    if (!peak) continue;
    const floor = Math.min(left / Math.max(1, Math.min(17, i - 3)),
      right / Math.max(1, Math.min(17, flux.length - i - 4)));
    if (flux[i] <= 3 * floor) continue;
    const start = Math.max(0, (i - 1) * hop);
    const fresh = Math.max(novelty[i - 1] || 0, novelty[i], novelty[i + 1] || 0);
    // A clear gap lets a quieter repeat through even if a recent louder
    // attack at the same frequencies is still in the peak history.
    const level = rms(samples, start, start + 5 * hop);
    if (fresh > .08 * level || rms(samples, start - 3 * hop, start) < .20 * level) attacks.push(start);
  }
  return attacks;
}

function rms(samples, from, to) {
  const end = Math.min(samples.length, to);
  let power = 0;
  for (let i = Math.max(0, from); i < end; i++) power += samples[i] ** 2;
  return Math.sqrt(power / Math.max(1, end - Math.max(0, from)));
}

// Prefer groups of related peaks over interpreting each overtone as a key.
// A weak/missing fundamental needs multiple independent supporting partials.
function identify(peaks, resolution) {
  const pitches = [];
  let strength = 0;
  while (pitches.length < 3) {
    let best = 0, key = -1;
    for (let i = 0; i < keys.length; i++) {
      let score = 0, support = 0;
      for (const { frequency, amplitude } of peaks) {
        const h = Math.round(frequency / keys[i]);
        if (h < 1 || h > 12) continue;
        const expected = keys[i] * h;
        const offset = (frequency - expected) / Math.max(resolution * .25, expected * .032);
        if (Math.abs(offset) >= 1) continue;
        score += amplitude * (1 - offset * offset) / Math.sqrt(h);
        support |= 1 << (h - 1);
      }
      if (!(support & 1)) {
        // Require partials 2–5. A plain fifth accounts for 2, 3 and 4.
        if ((support & 0b11110) !== 0b11110) continue;
        // Strong octave multiples also support the harmonics of a chord.
        if (support & ((1 << 7) | (1 << 9))) score *= .65;
      }
      if (score > best) { best = score; key = i; }
    }
    if (key < 0 || best < strength * .24) break;
    if (!pitches.length) strength = best;
    pitches.push(21 + key);
    peaks = peaks.filter(({ frequency }) => {
      const h = Math.round(frequency / keys[key]);
      return !h || Math.abs(frequency - h * keys[key]) > Math.max(resolution, .035 * frequency);
    });
  }
  return pitches.sort((a, b) => a - b);
}

function inspectAttack(samples, rate, priorAttack, start, end, fft, before, after) {
  const length = Math.min(after.length, end - start);
  const levelWindow = Math.min(length, Math.round(rate * .048));
  const level = rms(samples, start, start + levelWindow);
  if (length < rate * .024 || level < .0005) return null;
  const previous = rms(samples, start - levelWindow, start);
  // A damper or release between repetitions can be shorter than a pitch
  // window. Weight the previous spectrum by the level just before the attack.
  const baseline = Math.min(length, start - priorAttack);
  const recent = rms(samples, start - Math.round(rate * .014), start);
  const weight = recent < previous * .72 && level > 1.28 * previous ? recent / previous : 1;
  if (baseline) fft(samples, start - baseline, baseline, before);
  else before.fill(0);
  fft(samples, start, length, after);
  const hz = rate / (2 * after.length);
  const peaks = [];
  let total = 0, maximum = 0;
  for (let i = 1; i < after.length - 1; i++) {
    // Remove tones that were already sounding, including pedal resonance.
    const delta = Math.max(0, after[i] - weight * Math.max(before[i], before[i - 1], before[i + 1]));
    total += delta ** 2;
    if (delta < .0003 || delta < level * .035 || after[i - 1] > after[i] || after[i + 1] >= after[i]) continue;
    const l = Math.log(Math.max(1e-12, after[i - 1])), r = Math.log(Math.max(1e-12, after[i + 1]));
    const bin = i + .5 * (l - r) / (l + r - 2 * Math.log(after[i]));
    if (bin * hz < 25) continue;
    peaks.push({ frequency: bin * hz, amplitude: delta });
    maximum = Math.max(maximum, delta);
  }
  // Scale by the Hann window's equivalent noise bandwidth, in padded bins.
  const concentration = total ? clamp(maximum * maximum * 1.5 * (2 * after.length / length) / total) : 0;
  const prominent = peaks.filter(p => p.amplitude >= maximum * .1).sort((a, b) => b.amplitude - a.amplitude);
  const pitches = concentration > .075 && maximum > .07 * level ? identify(prominent.slice(0, 20), rate / length) : [];
  // Keep distinct unpitched transients without assigning speculative keys.
  if (!pitches.length && (level < 2 * previous || level < .003 ||
      level < 1.5 * rms(samples, start + levelWindow, start + 2 * levelWindow))) return null;
  const confidence = pitches.length ? clamp(.25 + .45 * Math.sqrt(concentration) + .25 * clamp(maximum / level)) : .15;
  return { time: start * 1000 / rate, pitches, level: 20 * Math.log10(level), confidence };
}

// Mono PCM in [-1, 1], normally 16 kHz. Return one event per attack in
// milliseconds. Level is the whole attack's RMS in dBFS, including any
// resonance. Confidence is a heuristic signal score, not a probability.
export function detectAudio(samples, sampleRate, onProgress = () => {}) {
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 96000) throw RangeError('Unsupported audio sample rate');
  let last = -1;
  function progress(fraction) {
    const percent = Math.floor(fraction * 100);
    if (percent > last) { last = percent; onProgress(percent / 100); }
  }
  const starts = findAttacks(samples, sampleRate, progress);
  const size = 2 ** Math.round(Math.log2(sampleRate * .256)), fft = spectrum(size);
  const before = new Float32Array(size / 2), after = new Float32Array(size / 2);
  const attacks = [];
  for (let i = 0; i < starts.length; i++) {
    const event = inspectAttack(samples, sampleRate, starts[i - 1] ?? 0, starts[i], starts[i + 1] ?? samples.length, fft, before, after);
    if (event) attacks.push(event);
    progress(.7 + .3 * i / starts.length);
  }
  progress(1);
  return attacks;
}
