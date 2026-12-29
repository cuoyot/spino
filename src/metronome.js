import { ac } from './audio.js';
import { outputClock } from './reading/transport.js';
import processorURL from './metronome-processor.js?url&no-inline';

const modules = new WeakMap();
export function preloadMetronome() {
  try {
    const context = ac();
    if (!modules.has(context)) {
      modules.set(context, context.audioWorklet.addModule(processorURL).catch(error => {
        modules.delete(context);
        throw error;
      }));
    }
    return modules.get(context);
  } catch (error) { return Promise.reject(error); }
}
export function createMetronome(onBeat = () => {}, onError = error => console.error('Metronome unavailable.', error)) {
  const context = ac();
  const audible = outputClock(context), pending = [];
  let node, stopped = false, config, raf;
  // The worklet can send several subdivisions before a high-latency device
  // plays them. After a delayed paint, show only the latest audible step.
  function paint() {
    raf = null;
    const now = audible();
    let latest;
    while (pending.length && pending[0].time * 1000 <= now) latest = pending.shift();
    if (latest) onBeat(latest);
    if (pending.length) raf = requestAnimationFrame(paint);
  }
  function cancelPaint() {
    if (raf != null) cancelAnimationFrame(raf);
    raf = null;
    pending.length = 0;
  }
  const ready = preloadMetronome().then(() => {
    if (stopped) return;
    node = new AudioWorkletNode(context, 'spino-metronome', {
      numberOfInputs: 0, outputChannelCount: [1], processorOptions: {config},
    });
    node.port.onmessage = ({data}) => {
      if (stopped || !config) return;
      if (!config.startNow || config.pattern) return onBeat(data);
      pending.push(data);
      raf ??= requestAnimationFrame(paint);
    };
    node.connect(context.destination);
  }).catch(error => { if (!stopped) onError(error); });
  return {
    ready,
    configure(value) { cancelPaint(); config = value; node?.port.postMessage(value); },
    appendBeats(beats) {
      if (node) node.port.postMessage({ appendBeats: beats });
      else if (config?.pattern) config.pattern.push(...beats);
    },
    adjust(settings) {
      if (node) node.port.postMessage({ settings });
      else if (config) Object.assign(config, settings);
    },
    stop() { stopped = true; cancelPaint(); config = null; if (node) { node.port.postMessage(null); node.port.close(); node.disconnect(); } },
  };
}
