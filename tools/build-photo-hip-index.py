"""Export existing local HIP coordinates; no images, solving or network requests."""
from pathlib import Path
import hashlib
import json
import math
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / '.local/tetra3-source/tetra3/data/default_database.npz'
with np.load(SOURCE, allow_pickle=False) as db:
    props = db['props_packed']
    if str(props['star_catalog']) != 'hip_main':
        raise SystemExit('Expected HIP identifiers, not another star catalogue')
    stars = [[int(hip), round(float(row[0]) * 180 / math.pi, 8),
              round(float(row[1]) * 180 / math.pi, 8), round(float(row[5]), 4)]
             for hip, row in zip(db['star_catalog_IDs'], db['star_table'])]
    source = {'name': 'tetra3 default_database / Hipparcos',
              'url': 'https://github.com/esa/tetra3',
              'revision': 'f9fa2eb9a32a5efc529e2d86f0b59f35b1e9028d',
              'sha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
              'equinox': int(props['epoch_equinox']),
              'properMotionEpoch': float(props['epoch_proper_motion']),
              'magnitudeLimit': float(props['star_max_magnitude']),
              'scope': 'Spatially thinned HIP database; not the complete Hipparcos catalogue.'}
catalogue = json.loads((ROOT / 'dist/data/chinese-asterisms.json').read_text(encoding='utf-8'))
covered = sum(f'HIP {s[0]}' in catalogue['objects'] for s in stars)
data = {'schemaVersion': 1, 'source': source, 'columns': ['hip', 'raDeg', 'decDeg', 'magnitude'],
        'stats': {'stars': len(stars), 'withChineseEntry': covered}, 'stars': stars}
(ROOT / 'dist/data/photo-hip-index.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'Exported {len(stars)} local HIP coordinates; {covered} have entries in the Chinese catalogue.')
