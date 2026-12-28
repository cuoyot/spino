import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from './browser.js';
import { alignmentCases, assertScoreGuides, measureScoreGuides } from './score-geometry.js';

test('beat rectangles clear the notes and the reading light follows each visible system', { timeout: 60000 }, async t => {
  const { send, evaluate, errors, url } = await openBrowser(t, { rootDirectory: process.env.SPINO_BROWSER_ROOT });
  await send('Page.navigate', { url });
  await evaluate(`(async () => {
    const start = performance.now();
    while (!window.__sr?.layout) {
      if (performance.now() - start > 10000) throw Error('Reader did not open');
      await new Promise(requestAnimationFrame);
    }
    window.measureScoreGuides = ${measureScoreGuides.toString()};
  })()`);
  for (const [width, height] of [[390,844], [844,390], [768,1024], [1180,820]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    for (const sample of alignmentCases(width, height)) {
      // Keep the promise reachable until the DevTools protocol reads its value.
      const result = await evaluate(`window.sample = measureScoreGuides(${JSON.stringify(sample)})`);
      assertScoreGuides(sample, result);
    }
  }
  assert.deepEqual(errors, []);
});
