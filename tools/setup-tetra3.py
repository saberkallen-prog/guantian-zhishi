"""Install the pinned offline solver in a project-only venv (no Docker)."""
from pathlib import Path
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parents[1]
COMMIT = 'f9fa2eb9a32a5efc529e2d86f0b59f35b1e9028d'
SOURCE = ROOT / '.local/tetra3-source'
ENV = ROOT / '.local/tetra3-venv'
PYTHON = ENV / ('Scripts/python.exe' if sys.platform == 'win32' else 'bin/python')

if not SOURCE.exists():
    SOURCE.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['git', 'clone', 'https://github.com/esa/tetra3.git', str(SOURCE)], check=True)
head = subprocess.check_output(['git', '-C', str(SOURCE), 'rev-parse', 'HEAD'], text=True).strip()
if head != COMMIT:
    if subprocess.check_output(['git', '-C', str(SOURCE), 'status', '--porcelain'], text=True).strip():
        raise SystemExit('Local tetra3 source has changes; refusing to overwrite them.')
    subprocess.run(['git', '-C', str(SOURCE), 'fetch', 'origin', COMMIT], check=True)
    subprocess.run(['git', '-C', str(SOURCE), 'checkout', '--detach', COMMIT], check=True)
if not PYTHON.exists():
    venv.create(ENV, with_pip=True)
# NumPy 2 removed np.math; keep this small compatibility patch reproducible.
source_file = SOURCE / 'tetra3/tetra3.py'
source = source_file.read_text(encoding='utf-8')
if 'np.math.factorial' in source:
    source = source.replace('np.math.factorial', '__import__("math").factorial')
    source_file.write_text(source, encoding='utf-8')
subprocess.run([str(PYTHON), '-m', 'pip', 'install', 'numpy==2.5.5', 'Pillow==13.0.0', 'scipy==1.18.1', str(SOURCE)], check=True)
subprocess.run([str(PYTHON), str(ROOT / 'server/tetra3_worker.py'), '--check'], check=True)
