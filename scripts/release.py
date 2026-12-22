"""Local release tooling. No signing or publishing operations."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import signal
import stat
import subprocess as sp
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
sys.path.insert(0, str(ROOT / 'offline/launcher'))
from serve import REQUIRED, PATTERNS, verify, require

PKG = json.loads(Path('package.json').read_text())
VERSION = PKG['version']
require(re.fullmatch(r'\d+\.\d+\.\d+', VERSION))
NAME = 'Binary-Analysis-Studio-v' + VERSION
OUT = ROOT / 'release'
if os.environ.get('BAS_VERIFY_CANDIDATE') == '1':
    OUT = OUT / 'candidate'
ARCHIVE = OUT / (NAME + '-offline.zip')
BOM = OUT / (NAME + '.cdx.json')
SUMS = OUT / 'SHA256SUMS'
DIST = Path('dist-offline')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, sort_keys=True, indent=2) + '\n').encode()


def manifest(files):
    return ''.join(sha(files[key]) + '  ' + key + '\n' for key in sorted(files)).encode()


def sbom():
    OUT.mkdir(parents=True, exist_ok=True)
    obj = json.loads(sp.check_output(['npm', 'sbom', '--sbom-format=cyclonedx', '--package-lock-only']))
    # Remove optional run-specific fields. npm can derive the root name from the checkout directory.
    obj.pop('serialNumber', None)
    obj['metadata'].pop('timestamp', None)
    obj['metadata']['component'].update(name=PKG['name'], type='application')
    obj['components'].sort(key=lambda c: c['bom-ref'])
    obj['dependencies'].sort(key=lambda d: d['ref'])
    for dep in obj['dependencies']:
        dep['dependsOn'].sort()
    require(obj['bomFormat'] == 'CycloneDX')
    require(len(obj['components']) == len(json.loads(Path('package-lock.json').read_text())['packages']) - 1)
    BOM.write_bytes(encode(obj))
    print(BOM, len(obj['components']), 'components')


def notices():
    data = []
    for package in ('react', 'react-dom', 'scheduler'):
        folder = Path('node_modules') / package
        version = json.loads((folder / 'package.json').read_bytes())['version']
        data += [package + ' ' + version, (folder / 'LICENSE').read_text(encoding='utf-8')]
    data += ['iced-x86 ' + PKG['dependencies']['iced-x86'],
             Path('node_modules/iced-x86/LICENSE.txt').read_text(encoding='utf-8')]
    data += ['Public Suffix List 20260129.1928-1 · MPL-2.0 · PSL maintainers',
             Path('src/data/MPL-2.0.txt').read_text(encoding='utf-8'),
             Path('src/data/public_suffix_list.dat').read_text(encoding='utf-8')]
    return '\n'.join(data).encode()


def package():
    sbom()
    config = json.loads((DIST / 'build.json').read_bytes())
    info = config['info']
    require(info['version'] == VERSION and info['edition'] == 'Offline')
    info.update(signing='unsigned-development', lockSHA256=sha(Path('package-lock.json').read_bytes()),
                tools={'node': sp.check_output(['node', '-v'], text=True).strip(),
                       'npm': sp.check_output(['npm', '-v'], text=True).strip(),
                       'vite': PKG['devDependencies']['vite'], 'python': platform.python_version(),
                       'typescript': PKG['devDependencies']['typescript']},
                config={'base': '/', 'mode': 'offline', 'sourceMaps': False, 'modulePreload': False, 'analysis': 'LOCAL_ONLY',
                        'responseHeaders': config['headers'], 'decoderCsp': config['decoderCsp']})
    files = {'BUILD-INFO.json': encode(info), 'THIRD-PARTY-NOTICES.txt': notices()}
    for name in REQUIRED - files.keys():
        if name.startswith('app/'):
            path = DIST / name[4:]
        elif name == 'VERIFY.md':
            path = Path('docs/RELEASE_SIGNING.md')
        elif name in ('LICENSE', 'README-OFFLINE.md'):
            path = Path(name)
        else:
            path = Path('offline') / name
        require(not path.is_symlink())
        files[name] = path.read_bytes()
    marker = b'{}  # BUILD_HEADERS'
    launcher = 'launcher/serve.py'
    require(files[launcher].count(marker) == 1)
    files[launcher] = files[launcher].replace(marker, json.dumps(config['headers'], sort_keys=True).encode())
    files[launcher] = files[launcher].replace(b"None  # DECODER_CSP", json.dumps(config['decoderCsp']).encode())
    files['start-windows.bat'] = files['start-windows.bat'].replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
    for path in (DIST / 'assets').iterdir():
        name = 'app/assets/' + path.name
        require(not path.is_symlink() and any(re.fullmatch(p, name, re.ASCII) for p in PATTERNS))
        files[name] = path.read_bytes()
        if path.suffix == '.js':
            require(all(marker not in files[name] for marker in (b'rdap.verisign.com/', b'api.certspotter.com/', b'dns.google/resolve', b'Approve one lookup')))
    require(len(files) == len(REQUIRED) + len(PATTERNS))
    files['SHA256SUMS'] = manifest(files)
    with zipfile.ZipFile(ARCHIVE, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for name in sorted(files):
            entry = zipfile.ZipInfo(NAME + '/' + name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            mode = 0o755 if name.endswith(('.command', '.sh')) else 0o644
            entry.external_attr = (stat.S_IFREG | mode) << 16
            z.writestr(entry, files[name], compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    SUMS.write_bytes(manifest({p.name: p.read_bytes() for p in (ARCHIVE, BOM)}))
    (OUT / ('v' + VERSION + '-SHA256SUMS')).write_bytes(SUMS.read_bytes())
    print('Unsigned development artifacts\n' + SUMS.read_text())


@contextmanager
def extracted():
    # Validate outer checksums, entry names, type and allocation bounds before writing anything.
    require(ARCHIVE.stat().st_size <= 16 * 1024**2)
    require(SUMS.read_bytes() == manifest({p.name: p.read_bytes() for p in (ARCHIVE, BOM)}))
    with tempfile.TemporaryDirectory(prefix='bas-accept-') as tmp:
        base = Path(tmp) / NAME
        with zipfile.ZipFile(ARCHIVE) as z:
            names = z.namelist()
            require(len(names) == len(set(names)) == len(REQUIRED) + len(PATTERNS) + 1)
            require(sum(e.file_size for e in z.infolist()) < 16 * 1024**2)
            for e in z.infolist():
                require(e.filename.startswith(NAME + '/') and stat.S_ISREG(e.external_attr >> 16))
                name = e.filename[len(NAME) + 1:]
                require(name in REQUIRED or name == 'SHA256SUMS' or
                        any(re.fullmatch(p, name, re.ASCII) for p in PATTERNS))
                dest = base / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(z.read(e))
                if name.endswith(('.sh', '.command')):
                    dest.chmod(0o755)
        verify(base)
        info = json.loads((base / 'BUILD-INFO.json').read_bytes())
        require(info['version'] == VERSION and info['lockSHA256'] == sha(Path('package-lock.json').read_bytes()))
        require(info['tools']['vite'] == PKG['devDependencies']['vite'])
        require(json.loads(BOM.read_bytes())['metadata']['component']['version'] == VERSION)
        print('Archive, SBOM, inventory and metadata match. Unsigned development build.', flush=True)
        yield base


def acceptance(base):
    from launcher_checks import check_inventory, check_http
    launcher = [sys.executable, '-I', '-B', str(base / 'launcher/serve.py')]
    sp.run(launcher + ['--verify'], check=True, cwd=base)
    check_inventory(base, launcher)
    proc = sp.Popen(launcher, cwd=base, stdout=sp.PIPE, stderr=sp.PIPE, text=True)
    try:
        proc.stdout.readline()
        proc.stdout.readline()
        url = proc.stdout.readline().strip()
        require(re.fullmatch(r'http://127\.0\.0\.1:\d+/', url))
        check_http(base, url)
        env = dict(os.environ, BAS_OFFLINE_URL=url.rstrip('/'), BAS_ASSETS=str(base / 'app/assets'))
        sp.run(['node_modules/.bin/playwright', 'test', '--config=playwright.offline.config.ts',
                '--output=' + str(base.parent / 'browser-results')],
               env=env, check=True)
        Path('test-results').mkdir(exist_ok=True)
        sp.run(['node', 'scripts/timing.mjs', url, 'test-results/offline-timing.json'], check=True)
    finally:
        if proc.poll() is None:
            proc.send_signal(signal.SIGINT)
        try:
            proc.wait(timeout=8)
        except sp.TimeoutExpired:
            proc.kill()
            proc.wait()
            raise
        require(proc.returncode == 0 and not proc.stderr.read())
        print('Launcher stopped cleanly. No request logs.')


def repeat():
    # Two isolated source copies, no inherited dependencies or user data.
    snapshot = ['.npmrc', 'package.json', 'package-lock.json', 'tsconfig.json', 'index.html',
                'vite.config.ts', 'public/mark.svg', 'public/CNAME', 'LICENSE', 'README-OFFLINE.md',
                'docs/RELEASE_SIGNING.md', 'scripts/release.py']
    for folder in ('src', 'offline'):
        snapshot.extend(p.as_posix() for p in Path(folder).rglob('*')
                        if p.is_file() and p.suffix in ('.tsx', '.ts', '.css', '.txt', '.dat', '.s', '.c', '.json', '.py', '.md', '.bat', '.sh', '.command'))
    rev = sp.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    dirty = bool(sp.check_output(['git', 'status', '--porcelain']))
    env = dict(os.environ, BAS_SNAPSHOT_REVISION=rev, BAS_SNAPSHOT_DIRTY=str(int(dirty)))
    sources = {n: Path(n).read_bytes() for n in snapshot}
    results = []
    for _ in range(2):
        with tempfile.TemporaryDirectory(prefix='bas-build-') as tmp:
            root = Path(tmp)
            for n, data in sources.items():
                dest = root / n
                dest.parent.mkdir(exist_ok=True, parents=True)
                dest.write_bytes(data)
            for command in (['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline'],
                            ['run', 'build'], ['run', 'package:offline']):
                sp.run(['npm', *command], cwd=root, env=env, check=True)
            results.append({str(p.relative_to(root)): sha(p.read_bytes())
                            for folder in ('dist', 'dist-offline', 'release')
                            for p in (root / folder).rglob('*') if p.is_file()})
    require(results[0] == results[1])
    require(all(Path(p).is_file() and sha(Path(p).read_bytes()) == digest
                for p, digest in results[0].items()))
    print('Two fresh builds match each other and the working build.', len(results[0]), 'files.',
          'Base', rev, 'modified source snapshot' if dirty else 'clean revision', sha(ARCHIVE.read_bytes()))


def main():
    op = sys.argv[1]
    if op == 'package':
        package()
    elif op == 'sbom':
        sbom()
    elif op == 'repeat':
        repeat()
    elif op in ('test', 'verify', 'production'):
        with extracted() as base:
            if op == 'test':
                acceptance(base)
            if op == 'production':
                sys.exit('INELIGIBLE: unsigned development package. A separately reviewed signed release is required.')
    else:
        sys.exit('Unknown release operation')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError, zipfile.BadZipFile) as error:
        sys.exit('Release check failed. Review inputs and rebuild from trusted source. ' + str(error))
