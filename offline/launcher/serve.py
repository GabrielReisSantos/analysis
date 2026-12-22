"""Binary Analysis Studio offline asset server and inventory checker. Python 3.10+."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
from socketserver import TCPServer
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = Path(__file__).absolute().parent.parent
REQUIRED = {
    'LICENSE', 'BUILD-INFO.json', 'THIRD-PARTY-NOTICES.txt', 'README-OFFLINE.md',
    'PRIVACY.md', 'SECURITY.md', 'VERIFY.md', 'launcher/serve.py', 'start-linux.sh',
    'start-macos.command', 'start-windows.bat', 'app/index.html', 'app/mark.svg',
}
PATTERNS = [r'app/assets/teaching\.worker-[\w-]+\.js',
            r'app/assets/mentor\.worker-[\w-]+\.js',
            r'app/assets/index-[\w-]+\.js', r'app/assets/index-[\w-]+\.css',
            r'app/assets/analyze\.worker-[\w-]+\.js', r'app/assets/disassemble\.worker-[\w-]+\.js']
TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
         '.html': 'text/html; charset=utf-8'}
# Generated from the same reviewed policy as the production preview.
HEADERS = {}  # BUILD_HEADERS
DECODER_CSP = None  # DECODER_CSP


def require(condition):
    if not condition:
        raise ValueError('Inventory rejected')


def read_regular(path):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_size <= 8 * 1024**2)
    with path.open('rb') as stream:
        require(os.path.samestat(info, os.fstat(stream.fileno())))
        data = stream.read(info.st_size + 1)
    require(len(data) == info.st_size)
    return data


def verify(base):
    files = {}
    pending = [base]
    while pending:
        folder = pending.pop()
        info = folder.lstat()
        require(stat.S_ISDIR(info.st_mode) and not getattr(info, 'st_file_attributes', 0) & 1024)
        for path in folder.iterdir():
            name = path.relative_to(base).as_posix()
            if name in ('app', 'app/assets', 'launcher'):
                pending.append(path)
                continue
            require(name in REQUIRED or name == 'SHA256SUMS' or
                    any(re.fullmatch(pattern, name, re.ASCII) for pattern in PATTERNS))
            require(len(files) < len(REQUIRED) + len(PATTERNS) + 1)
            files[name] = read_regular(path)
    require(REQUIRED.issubset(files))
    for pattern in PATTERNS:
        require(sum(bool(re.fullmatch(pattern, n, re.ASCII)) for n in files) == 1)
    manifest = files.pop('SHA256SUMS')
    expected = ''.join(hashlib.sha256(files[n]).hexdigest() + '  ' + n + '\n'
                       for n in sorted(files)).encode()
    require(manifest == expected)
    build = json.loads(files['BUILD-INFO.json'])
    require(build['edition'] == 'Offline' and build['signing'] == 'unsigned-development')
    assets = {'/' + n[4:]: data for n, data in files.items() if n.startswith('app/')}
    assets['/'] = assets['/index.html']
    return assets


class Handler(BaseHTTPRequestHandler):
    # One request per connection. Never log paths, client headers or request bodies.
    def log_message(self, *args):
        pass

    def send_error(self, code, message=None, explain=None):
        self.respond(code, b'Local asset unavailable or request rejected.', 'text/plain')

    def respond(self, code, body, mime):
        self.close_connection = True
        self.send_response_only(code)
        for name, value in HEADERS.items():
            if (code == 200 and name == 'Content-Security-Policy' and
                    self.path.startswith('/assets/disassemble.worker-')):
                value = DECODER_CSP
            self.send_header(name, value)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Connection', 'close')
        self.end_headers()
        if getattr(self, 'command', '') != 'HEAD':
            self.wfile.write(body)

    def do_GET(self):
        host = '127.0.0.1:' + str(self.server.server_port)
        if (self.headers.get_all('Host') != [host] or
                self.headers.get_all('Origin', []) not in ([], ['http://' + host]) or
                self.headers.get_all('Sec-Fetch-Site', []) not in ([], ['same-origin'], ['none']) or
                self.headers.get_all('Content-Length', []) not in ([], ['0']) or
                'Transfer-Encoding' in self.headers or 'Expect' in self.headers or
                'Upgrade' in self.headers):
            return self.send_error(403)
        # Match the raw request target exactly, without decoding or filesystem joins.
        parts = self.requestline.split()
        if len(parts) != 3 or parts[1] != self.path or self.path not in self.server.assets:
            return self.send_error(404)
        self.respond(200, self.server.assets[self.path], TYPES[Path(self.path).suffix or '.html'])

    do_HEAD = do_GET


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False

    def server_bind(self):
        # HTTPServer normally resolves a host name even for numeric loopback.
        TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address
        require(self.server_name == '127.0.0.1')

    def get_request(self):
        conn, addr = super().get_request()
        conn.settimeout(5)
        return conn, addr

    def handle_error(self, request, client_address):
        pass  # Disconnected clients must not generate request logs.


def main():
    if sys.version_info < (3, 10) or sys.argv[1:] not in ([], ['--verify']):
        sys.exit('Use Python 3.10+ with serve.py or serve.py --verify')
    try:
        assets = verify(BASE)
        require(HEADERS.get('X-Frame-Options') == 'DENY')
    except (OSError, ValueError, KeyError, TypeError):
        sys.exit('Verification failed. Missing, unexpected or modified package file. Stop and obtain a trusted copy.')
    print('Package inventory matches. Unsigned development build. Authenticity is unverified.')
    if sys.argv[1:]:
        return
    with LocalServer(('127.0.0.1', 0), Handler) as server:
        server.assets = assets
        print('Local processing enabled. External integrations disabled. Press Ctrl+C to stop.')
        print('http://127.0.0.1:' + str(server.server_port) + '/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
