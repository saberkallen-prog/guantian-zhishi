"""Package the corresponding local engine/application source, without toolchains or Git."""
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SHA = '2103935134e09ba1715171241769fce03cebebe4'
ENGINE = ROOT / '.build-tools' / ('stellarium-web-engine-' + SHA)
VENDOR = ROOT / 'dist/vendor/stellarium'

def package():
    if ENGINE.exists():
        with zipfile.ZipFile(VENDOR / 'engine-source.zip', 'w', zipfile.ZIP_DEFLATED) as z:
            for p in sorted(ENGINE.rglob('*')):
                if not p.is_file():
                    continue
                rel = p.relative_to(ENGINE)
                if any(part in {'build', '__pycache__', '.git'} for part in rel.parts) or rel.name.startswith('.sconsign'):
                    continue
                z.write(p, str(Path('stellarium-web-engine') / rel))
    source = ROOT / 'dist/source'
    source.mkdir(exist_ok=True)
    with zipfile.ZipFile(source / 'guantian-source.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for base in [ROOT / 'dist', ROOT / 'tests', ROOT / 'tools', ROOT / 'data-sources', ROOT / 'server', ROOT / 'docs']:
            for p in sorted(base.rglob('*')):
                if not p.is_file() or source in p.parents or '__pycache__' in p.parts:
                    continue
                z.write(p, str(p.relative_to(ROOT)))
        for name in ['README.md', 'preview.cjs', '.gitignore', '.gitattributes', '.env.example', 'astrometry.example.json']:
            z.write(ROOT / name, name)
    print('Updated engine and project corresponding-source archives.')

if __name__ == '__main__':
    package()
