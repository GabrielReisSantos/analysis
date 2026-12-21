"""Acceptance checks use temporary copies and harmless local HTTP requests."""
from http.client import HTTPConnection
import json
from pathlib import Path
import subprocess as sp
from urllib.parse import urlparse
from serve import require, verify


def check_inventory(base, command):
    def rejected():
        result = sp.run(command + ['--verify'], capture_output=True, timeout=10)
        require(result.returncode != 0 and b'Verification failed' in result.stderr)

    asset = base / 'app/mark.svg'
    original = asset.read_bytes()
    asset.write_bytes(original + b' ')
    rejected()
    asset.unlink()
    rejected()
    asset.symlink_to(base / 'LICENSE')
    rejected()
    asset.unlink()
    asset.write_bytes(original)
    extra = base / 'app/unlisted.txt'
    extra.write_text('fixture')
    rejected()
    extra.unlink()
    directory = base / 'app/assets'
    saved = base.parent / 'test-assets'
    directory.rename(saved)
    directory.symlink_to(saved, target_is_directory=True)
    rejected()
    directory.unlink()
    saved.rename(directory)
    verify(base)
    print('Five modified, missing, unexpected and symlink inventory checks passed.')


def check_http(base, url):
    port = urlparse(url).port
    host = '127.0.0.1:' + str(port)
    expected = json.loads((base / 'BUILD-INFO.json').read_bytes())['config']['responseHeaders']
    require(expected['X-Frame-Options'] == 'DENY' and "connect-src 'none'" in expected['Content-Security-Policy'])
    count = 0

    def request(method, path, status, headers=(), content=None):
        nonlocal count
        http = HTTPConnection('127.0.0.1', port, timeout=5)
        http.putrequest(method, path, skip_host=True)
        for k, v in [('Host', host), *headers]:
            http.putheader(k, v)
        http.endheaders()
        response = http.getresponse()
        require(response.status == status)
        for k, value in expected.items():
            if status == 200 and path.startswith('/assets/disassemble.worker-') and k == 'Content-Security-Policy':
                value = value.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'")
            require(response.getheader(k) == value)
        require(response.getheader('Access-Control-Allow-Origin') is None)
        body = response.read()
        if content is not None:
            mime = {'.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
                    '.html': 'text/html'}[Path(path).suffix or '.html']
            require(response.getheader('Content-Type').split(';')[0] == mime)
            require(body == (content if method == 'GET' else b''))
        http.close()
        count += 1

    for path, data in verify(base).items():
        for method in ('GET', 'HEAD'):
            request(method, path, 200, content=data)
    for path in ('/assets/', '/launcher/serve.py', '/SHA256SUMS', '/LICENSE', '/../LICENSE',
                 '/%2e%2e/LICENSE', '//index.html', '/index.html?file=synthetic', '/upload', '/unknown.js'):
        request('GET', path, 404)
    for method in ('POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'TRACE', 'CONNECT'):
        request(method, '/', 501)
    for header in [('Host', 'example.test'), ('Origin', 'https://example.test'),
                   ('Sec-Fetch-Site', 'cross-site'), ('Content-Length', '1'),
                   ('Transfer-Encoding', 'chunked'), ('Upgrade', 'websocket')]:
        request('GET', '/', 403, [header])
    for host in ('localhost:' + str(port), 'example.test', '127.0.0.1:0'):
        request('GET', '/', 403)
    print(count, 'HTTP cases passed, including method, path, headers and origin checks.', flush=True)
