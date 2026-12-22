// Run from the repository root with cwebp installed after changing the home screenshots.
// Website builds use the checked-in encodings, so publishing never requires an image tool.
import { execFileSync } from 'node:child_process';
import { LANGUAGES } from './seo.mjs';

const encode = (input, options, output) =>
  execFileSync('cwebp', ['-quiet', ...options, input, '-o', 'scripts/site/hero-previews/' + output]);

for (const lang of LANGUAGES) {
  encode(`docs/quality-review/captures/website/2026-10-23-de-hu-04/${lang}/phone/01-today.png`,
    ['-q','87','-resize','432','0'], lang + '.webp');
}
encode('public/catalogue-previews/pdf/mutopia-75.png', ['-lossless','-m','6'], 'menuet.webp');
