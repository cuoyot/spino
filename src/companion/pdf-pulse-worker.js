import { scanPulsePage } from './pdf-pulse-scan.js';

self.onmessage = ({ data: { width, height, data } }) => {
  // Dense black ink survives a coloured highlighter. Ignore bright pen marks.
  const ink = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < ink.length; i++, p += 4) {
    ink[i] = Math.max(data[p], data[p + 1], data[p + 2]) < 180 ? 1 : 0;
  }
  self.postMessage(scanPulsePage({ width, height, ink, rgba: data }));
};
