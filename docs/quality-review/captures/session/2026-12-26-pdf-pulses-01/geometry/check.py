"""Compare SPino's raster scanner to independent geometric checks for the pinned editions."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
import sys
import zlib

import numpy as np
from PIL import Image, ImageFilter


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[5]
SCORES = json.loads((HERE / 'scores.json').read_text())
NODE = """
import fs from 'node:fs';
import { detectSystems } from './src/companion/pdf-staves.js';
import { scanPulsePage } from './src/companion/pdf-pulse-scan.js';
const ink = fs.readFileSync(0);
const page = {width:1660, height:ink.length/1660, ink};
const {measures, skew} = scanPulsePage(page);
const lines = skew ? [] : detectSystems(page).map(({staves, bars}) =>
  ({tops:staves.map(s => s.top), bars:bars.slice(1,-1)}));
console.log(JSON.stringify({lines, systems:new Set(measures.map(m => m.y)).size,
  intervals:measures.length, meter:measures[0]?.meter ?? null, skew}));
"""


def scan(image):
    ink = np.asarray(image) < 180
    assert ink.shape[1] == 1660
    result = subprocess.run(['node', '--input-type=module', '-e', NODE], cwd=ROOT,
                            input=ink.tobytes(), stdout=subprocess.PIPE, check=True)
    return ink, json.loads(result.stdout)


def cello_strokes(data):
    # These two specific A4 editions use one Flate stream per page. Their
    # straight, stroked line segments have a scale of 0.06 PDF points per unit.
    for raw in re.findall(rb'stream\r?\n(.+?)endstream', data, re.S):
        try:
            stream = zlib.decompress(raw)
        except zlib.error:
            continue
        if b' re ' not in stream or b'0.06 0 0 0.06 0 0 cm' not in stream:
            continue
        strokes = []
        scale = 1660 / 595.28
        for segment in re.findall(rb'([\d.]+) ([\d.]+) m\s+([\d.]+) ([\d.]+) l\s+S', stream):
            x, y, end_x, end_y = map(float, segment)
            if x == end_x and 320 < abs(y - end_y) < 350:
                strokes.append((x * .06 * scale, (841.89 - .06 * max(y, end_y)) * scale))
        yield strokes


def runs(mask):
    indices = np.flatnonzero(mask)
    return [r for r in np.split(indices, np.flatnonzero(np.diff(indices) > 1) + 1) if r.size]


def reference(ink, size, vectors):
    # Use raw row lengths, without the production peak filter or stem tests.
    coverage = ink.mean(axis=1)
    rows = [r[coverage[r].argmax()] for r in runs(coverage > .73)]
    staffs = []
    for i in range(len(rows) - 4):
        top, bottom = rows[i], rows[i + 4]
        if staffs and top <= staffs[-1][1]:
            continue
        if bottom - top < 400 and np.std(np.diff(rows[i:i + 5])) < 1.3:
            staffs.append((top, bottom))
    assert staffs and len(staffs) % size == 0
    for i in range(0, len(staffs), size):
        group = staffs[i:i + size]
        top, bottom = group[0][0], group[-1][1]
        extent = max(runs(ink[top]), key=len)
        if size == 1:
            xs = sorted(x for x, y in vectors if abs(y - top) < 4)
        else:
            xs = [r.mean() for r in runs(ink[top:bottom + 1].mean(axis=0) > .95)]
        # Count each repeat/double line once and omit the two outer edges.
        bars = [x for j, x in enumerate(xs) if extent[0] + 20 < x < extent[-1] - 20
                and (j == 0 or x - xs[j - 1] > 20)]
        yield [a for a, _ in group], bars


def evaluate(directory, rendered=None):
    failures, results, skew_checks = [], {}, []
    for item in SCORES:
        pdf = directory / item['file']
        data = pdf.read_bytes()
        assert sha256(data).hexdigest() == item['sha256'], pdf.name
        vectors = list(cello_strokes(data)) if item['staves'] == 1 else [None] * item['pages']
        assert len(vectors) == item['pages'], pdf.name
        if rendered:
            files = sorted(rendered.glob(pdf.stem + '-*.pgm'))
            assert len(files) == len(vectors)
        totals = dict(pages=item['pages'], systems=0, interiors=0, intervals=0)
        results[pdf.stem] = totals
        for page, strokes in enumerate(vectors, 1):
            label = f'{pdf.stem} p{page}'
            source = files[page-1] if rendered else BytesIO(subprocess.check_output([
                'pdftoppm', '-gray', '-scale-to-x', '1660', '-scale-to-y', '-1',
                '-f', str(page), '-l', str(page), '-singlefile', str(pdf)]))
            image = Image.open(source)
            ink, found = scan(image)
            truth = list(reference(ink, item['staves'], strokes))
            totals['systems'] += found['systems']
            totals['intervals'] += found['intervals']
            totals['interiors'] += sum(len(bars) for _, bars in truth)
            if len(truth) != len(found['lines']) or found['systems'] != len(truth):
                failures.append(f'{label} system count')
            for row, ((tops, bars), line) in enumerate(zip(truth, found['lines']), 1):
                for key, expected, tolerance in [('tops', tops, 2), ('bars', bars, 8)]:
                    actual = line[key]
                    if len(actual) != len(expected) or any(abs(x - y) > tolerance for x, y in zip(actual, expected)):
                        failures.append(f'{label} system {row} {key} expected {expected} found {actual}')
            if page != 1:
                continue
            totals['opening'] = found['meter']
            if found['meter'] != item['opening']:
                failures.append(f'{label} opening meter')
            if item['skewCheck']:
                for angle in [.5, 1.3]:
                    rotated = image.rotate(angle, resample=Image.Resampling.BICUBIC, fillcolor=255)
                    _, variant = scan(rotated.filter(ImageFilter.GaussianBlur(.35)))
                    row = dict(score=pdf.stem, angle=angle)
                    for key in ('systems', 'intervals', 'meter'):
                        row[key] = variant[key]
                        if variant[key] != found[key]:
                            failures.append(f'{label} rotated {angle} degrees {key}')
                    skew_checks.append(row)
    hashes = {p.name: sha256(p.read_bytes()).hexdigest() for p in sorted((ROOT / 'src/companion').glob('pdf-*.js'))
              if p.stem in ('pdf-staves', 'pdf-pulse-scan', 'pdf-meter', 'pdf-onsets', 'pdf-beams')}
    print(json.dumps(dict(results=results, skew=skew_checks, failures=failures, source=hashes), indent=2))
    return bool(failures)


if __name__ == '__main__':
    sys.exit(evaluate(*map(Path, sys.argv[1:])))
