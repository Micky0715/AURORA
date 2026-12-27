"""Local launcher for the prebuilt demo. The server uses the standard library. ASR can load the supplied offline models."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import subprocess
import sys
import urllib.request
import webbrowser
import json
import recognition

ROOT = Path(__file__).resolve().parent / 'dist'


class StaticFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.glb': 'model/gltf-binary',
                      '.gz': 'application/octet-stream'}

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try:
            self.wfile.write(body)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            # Switching or cancelling recognition also cancels partial requests.
            self.close_connection = True

    def copyfile(self, source, outputfile):
        # Reloading or leaving while a GLB / large audio file is in transit
        # closes that socket. A disk or decoding error must still surface.
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            self.close_connection = True

    def do_GET(self):
        if self.path == '/api/voice':
            self.send_json({'engines': recognition.available()})
            recognition.prepare_live()
        else:
            super().do_GET()

    def do_POST(self):
        name = self.path[len('/api/voice/'):] if self.path.startswith('/api/voice/') else ''
        if name not in recognition.available():
            return self.send_json({'error':'unavailable'}, 404)
        hosts = {f'{host}:{self.server.server_port}' for host in ('127.0.0.1','localhost')}
        host = self.headers.get('Host')
        if host not in hosts or self.headers.get('Origin') != 'http://' + host:
            return self.send_json({'error':'origin'}, 403)
        size = self.headers.get('Content-Length','')
        if not size.isdecimal() or len(size)>6 or not 2 <= int(size) <= 480000 or int(size)%2:
            return self.send_json({'error':'invalid audio length'}, 400)
        if self.headers.get_content_type() != 'application/octet-stream':
            return self.send_json({'error':'invalid audio format'}, 415)
        self.connection.settimeout(15)
        pcm = self.rfile.read(int(size))
        if len(pcm) != int(size):
            return self.send_json({'error':'short read'}, 400)
        try:
            result = recognition.recognize(name, pcm)
        except Exception as error:
            print('Voice engine error:', type(error).__name__, flush=True)
            return self.send_json({'error':'decoder-error'}, 503)
        self.send_json(result)
        # Only after an actual local speech request, usually an interim chunk.
        # No secondary model allocation on a normal showroom visit or film.
        if name == 'sensevoice':
            recognition.prepare_live('paraformer')

    def end_headers(self):
        if not self.path.startswith('/api/'):
            # Versioned application entry points are revalidated. The large,
            # immutable art payload can be reused on a short local demo loop.
            artwork = self.path.endswith(('.glb','.exr','.bin','.hdr','.wasm','.wav','.ogg','.mp3'))
            self.send_header('Cache-Control','private, max-age=900' if artwork else 'no-cache')
        self.send_header('X-Aurora', 'experience-3.0')
        super().end_headers()

    def log_message(self, *args):
        pass


def browser_candidates(prefer_chrome=False):
    # Both use the same local URL. Do not touch system defaults or browser flags.
    edge = 'Microsoft/Edge/Application/msedge.exe'
    chrome = 'Google/Chrome/Application/chrome.exe'
    for relative in ((chrome, edge) if prefer_chrome else (edge, chrome)):
        for key in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'):
            folder = os.environ.get(key)
            if folder:
                executable = Path(folder) / relative
                if executable.is_file():
                    yield executable


def open_demo(url):
    if '--voice-check' in sys.argv:
        url += 'voice-check.html'
    print('AURORA   ' + url, flush=True)
    if '--no-browser' in sys.argv:
        return
    for executable in browser_candidates('--chrome' in sys.argv):
        try:
            subprocess.Popen([str(executable), url])
            return
        except OSError:
            print('Browser unavailable:', executable.name, flush=True)
    webbrowser.open(url)


def main():
    ThreadingHTTPServer.request_queue_size = 64
    ThreadingHTTPServer.allow_reuse_address = False
    if '--voice-check' in sys.argv:
        for asset in ('voice-check.html', 'asr/voice-summary.js'):
            if not (ROOT / asset).is_file():
                raise FileNotFoundError(ROOT / asset)
    required_models = ('Berlinetta','Atelier','Gallery','Bosco','Silk','Grove','Meadow','Corsa3','Branch','Arboretum')
    for asset in ('index.html','assets/contact.png','voice-control.js','asr/check-reading.js','film.css','asr/cn-0.22.tar.gz',
                  *('assets/'+name+'.glb' for name in required_models)):
        if not (ROOT / asset).is_file():
            raise FileNotFoundError(ROOT / asset)
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for port in range(4210, 4230):
        url = f'http://127.0.0.1:{port}/'
        try:
            server = ThreadingHTTPServer(('127.0.0.1', port), partial(StaticFiles, directory=str(ROOT)))
        except OSError:
            try:
                with client.open(url, timeout=.6) as response:
                    if response.headers.get('X-Aurora') == 'experience-3.0' and response.read() == (ROOT/'index.html').read_bytes():
                        open_demo(url)
                        return
            except (OSError, ValueError):
                pass
            continue
        with server:
            open_demo(url)
            print('Keep this window open. Press Ctrl+C to stop.')
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
        return
    raise RuntimeError('No available local port in 4210-4229.')


if __name__ == '__main__':
    main()


