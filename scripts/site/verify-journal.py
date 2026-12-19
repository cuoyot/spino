"""Compare the public journal with an exported snapshot. Usage: verify-journal.py [COMMIT]"""
import concurrent.futures
import datetime
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import time


SITE = pathlib.Path(__file__).resolve().parents[2] / 'site'
ORIGIN = 'https://spinoapp.com'
HOMES = ('/', '/en/', '/ca/', '/de/', '/hu/')
VIDEO = '/media/hanon-warmups-2026-10-20.mp4'


def digest(body):
    return hashlib.sha256(body).hexdigest()


def verify(path, expected, span=None, total=None):
    # Keep requests on the public URLs people visit, even during propagation.
    with tempfile.TemporaryDirectory() as folder:
        body = pathlib.Path(folder) / 'body'
        headers = pathlib.Path(folder) / 'headers'
        command = ['curl', '-q', '-sS', '--connect-timeout', '10', '--max-time', '30',
                   '-o', str(body), '-D', str(headers), '-w', '%{http_code}']
        if span:
            command.extend(['--range', span])
        for attempt in range(3):
            if attempt:
                time.sleep(3)
            result = subprocess.run([*command, ORIGIN + path], capture_output=True, text=True)
            if result.returncode:
                reason = result.stderr.strip()[:160] or f'curl exit {result.returncode}'
            elif result.stdout != ('206' if span else '200'):
                reason = f'HTTP {result.stdout}, expected {206 if span else 200}'
            elif span and f'content-range: bytes {span}/{total}' not in headers.read_text('latin1').lower().splitlines():
                reason = f'expected Content-Range bytes {span}/{total}'
            elif body.read_bytes() != expected:
                reason = f'SHA-256 {digest(body.read_bytes())}, expected {digest(expected)}'
            else:
                return digest(expected)
        raise RuntimeError(f'{path}{" bytes " + span if span else ""}: {reason}')


def verify_file(path):
    local = SITE / path.lstrip('/')
    if path.endswith('/'):
        local /= 'index.html'
    return path, verify(path, local.read_bytes())


def report():
    articles = {page.parent.name for page in (SITE / 'journal').glob('*/index.html')}
    if len(articles) < 8:
        raise RuntimeError(f'Incomplete journal snapshot ({len(articles)} articles in Spanish)')
    journal = []
    for home in HOMES:
        prefix = home + 'journal/'
        folder = SITE / prefix.lstrip('/')
        if {page.parent.name for page in folder.glob('*/index.html')} != articles:
            raise RuntimeError(f'{prefix} article IDs differ from /journal/')
        journal.append(prefix)
        journal.extend(prefix + slug + '/' for slug in sorted(articles))
    paths = [*HOMES, *journal, '/journal.css', '/sitemap.xml', '/theme.css', '/reading-demo.css', '/showcase.js', '/showcase.css']
    if (SITE / 'arcade/flow/build-info.json').is_file():
        paths.append('/arcade/flow/build-info.json')
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        hashes = dict(executor.map(verify_file, paths))

    video = SITE / VIDEO.lstrip('/')
    total = video.stat().st_size
    ranges = []
    with video.open('rb') as source:
        for start in (0, total // 2, total - 64):
            source.seek(start)
            span = f'{start}-{start + 63}'
            sha = verify(VIDEO, source.read(64), span, total)
            ranges.append({'range': span, 'status': 206, 'sha256': sha})
    return {'verifiedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'origin': ORIGIN, 'languagePages': len(HOMES), 'journalPages': len(journal),
            'sha256': hashes, 'video': {'path': VIDEO, 'bytes': total, 'ranges': ranges}}


if __name__ == '__main__':
    if len(sys.argv) > 2 or len(sys.argv) == 2 and not re.fullmatch('[a-f0-9]{40}', sys.argv[1]):
        sys.exit('Usage: python3 scripts/site/verify-journal.py [FULL_COMMIT_SHA]')
    try:
        evidence = report()
    except (OSError, RuntimeError) as error:
        sys.exit(f'Journal verification failed: {error}')
    if len(sys.argv) == 2:
        evidence['websiteCommit'] = sys.argv[1]
    print(json.dumps(evidence, separators=(',', ':')))
