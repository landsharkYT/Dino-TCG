"""Verify that credited PhyloPic downloads match the bundled silhouettes."""
import hashlib
import json
import pathlib
import urllib.request
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sources = json.loads((ROOT / 'public/species-family-icons/licenses/sources.json').read_text())
files = [source['file'] for source in sources]
bundled = {path.name for path in (ROOT / 'public/species-family-icons').glob('*.svg')}
if len(files) != len(set(files)) or set(files) != bundled:
    raise SystemExit(f"Silhouette credit coverage mismatch. Uncredited: {sorted(bundled - set(files))}; missing assets: {sorted(set(files) - bundled)}")
for source in sources:
    local = ROOT / 'public/species-family-icons' / source['file']
    actual = hashlib.sha256(local.read_bytes()).hexdigest()
    original = urllib.request.urlopen(source['svgUrl'], timeout=30).read() if '--remote' in sys.argv else local.read_bytes()
    if actual != source['sha256'] or hashlib.sha256(original).hexdigest() != actual:
        raise SystemExit(f"Original SVG mismatch: {source['family']}")
    print(f"Verified {source['family']}: {source['sourceUrl']}")
