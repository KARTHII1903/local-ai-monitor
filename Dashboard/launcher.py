"""Local AI Monitor. Requires only Python 3.9+ and a browser."""
import json
import secrets
import sys
import threading
import time
import webbrowser
from datetime import datetime, timezone
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parent
FILES = {
    'index.html': 'text/html; charset=utf-8', 'style.css': 'text/css',
    'regular.woff': 'font/woff', 'bold.woff': 'font/woff',
    **{k + '.js': 'text/javascript' for k in ['api', 'snapshot', 'analysis', 'app']}
}
PROJECT = Path.home() / 'Projects' / 'local-ai-monitor'
LOGS = [p / 'logs' / 'requests.jsonl' for p in
        [BASE, BASE.parent, BASE.parent.parent, PROJECT]]
KEYS = ('total_latency_seconds', 'ttft_seconds', 'tokens_per_second',
        'prompt_tokens', 'output_tokens')
COUNTERS = ('total_requests', 'cache_hits', 'cache_misses', 'legacy_requests',
            'classified_requests', 'average_latency_seconds', 'cache_hit_ratio_percent',
            'average_ttft_seconds', 'average_tokens_per_second')
PAIR_LOCK = threading.Lock()
ERRORS = (ValueError, TypeError, OSError, HTTPException, OverflowError, RecursionError)


def numeric(obj, keys):
    if not isinstance(obj, dict):
        return {}
    return {k: obj[k] for k in keys
            if type(obj.get(k)) in (float, int) and 0 <= obj[k] < 1e20}


def resources(data):
    if not isinstance(data, dict):
        return {}
    system = numeric(data, ('ram_used_gb', 'ram_total_gb', 'ram_usage_percent'))
    gpu = numeric(data.get('gpu'), ('vram_used_gb', 'vram_total_gb',
                                    'gpu_utilization_percent'))
    if gpu:
        system['gpu'] = gpu
    return system


def measurement(obj, stamp):
    """Never forward free text such as prompts, completions or file paths."""
    if not isinstance(obj, dict) or not isinstance(stamp, str):
        return None
    timestamp = datetime.fromisoformat(stamp.replace('Z', '+00:00'))
    raw = obj.get('metrics')
    metrics = numeric(raw, KEYS)
    if not metrics:
        return None
    hit = raw.get('cache_hit', obj.get('cache_hit'))
    if isinstance(hit, bool):
        metrics['cache_hit'] = hit
    row = {'timestamp': timestamp.isoformat(), 'metrics': metrics}
    system = resources(obj.get('system_metrics'))
    if system:
        row['system_metrics'] = system
    return row


def recent():
    """Read a bounded tail. Skip incomplete JSON from concurrent writes."""
    for path in LOGS:
        if not path.is_file():
            continue
        with path.open('rb') as stream:
            stream.seek(0, 2)
            stream.seek(max(0, stream.tell() - 4194304))
            lines = stream.read(4194304).splitlines()
        result = []
        for line in reversed(lines):
            try:
                obj = json.loads(line)
                if not isinstance(obj, dict):
                    continue
                row = measurement(obj, obj.get('timestamp'))
                if row:
                    result.append(row)
                if len(result) >= 500:
                    break
            except ERRORS:
                continue
        return result[::-1]
    return []


def gateway(path, prompt=None):
    conn = HTTPConnection('127.0.0.1', 8000, timeout=3.8 if prompt is None else 90)
    try:
        if prompt is None:
            conn.request('GET', path, headers={'Accept': 'application/json'})
        else:
            conn.request('POST', '/generate', json.dumps({'prompt': prompt}),
                         {'Content-Type': 'application/json'})
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError()
        obj = json.loads(response.read(1048576))
        if not isinstance(obj, dict):
            raise ValueError()
        if path == '/stats':
            return numeric(obj, KEYS + COUNTERS)
        if path == '/healthz':
            data = {k: obj[k] for k in ('ok', 'healthy') if isinstance(obj.get(k), bool)}
            if isinstance(obj.get('status'), str):
                status = obj['status'].lower()
                data['status'] = status if status in (
                    'ok', 'healthy', 'up', 'online', 'offline', 'down', 'error',
                    'unhealthy', 'failed', 'degraded', 'unavailable'
                ) else 'unknown'
            system = resources(obj.get('system_metrics') or obj.get('system') or obj)
            if system:
                data['system_metrics'] = system
            return data
        return obj
    finally:
        conn.close()


def run_pair():
    """Two sequential calls, one unique prompt, no disk writes in the viewer."""
    prompt = 'Explain a cache hit in one short sentence. Test ID ' + secrets.token_hex(5)
    rows = []
    for _ in range(2):
        start = time.monotonic()
        try:
            obj = gateway('/generate', prompt)
            elapsed = time.monotonic() - start
            stamp = datetime.now(timezone.utc).isoformat()
            row = measurement(obj, stamp)
            if not row:
                break
            row['client_seconds'] = round(elapsed, 6)
            rows.append(row)
        except ERRORS:
            break
    return rows


class Viewer(BaseHTTPRequestHandler):
    def local(self):
        host = '127.0.0.1:' + str(self.server.server_port)
        return (self.headers.get('Host') == host
                and self.headers.get('Sec-Fetch-Site') != 'cross-site')

    def reply(self, payload, code=200, mime='application/json'):
        body = payload if isinstance(payload, bytes) else json.dumps(payload, allow_nan=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy',
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "img-src 'self' data:; frame-ancestors 'none'; object-src 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        # Only the local UI can initiate a pair. Do not accept arbitrary prompts.
        if self.path != '/run-pair':
            return self.send_error(404)
        if (not self.local() or self.headers.get('Origin') != 'http://' + self.headers['Host']
                or self.headers.get('X-Monitor-Action') != 'test-pair'):
            return self.send_error(403)
        if not PAIR_LOCK.acquire(blocking=False):
            return self.reply(None, 409)
        try:
            self.reply(run_pair())
        finally:
            PAIR_LOCK.release()

    def do_GET(self):
        if not self.local():
            return self.send_error(403)
        path = self.path.split('?')[0]
        name = 'index.html' if path == '/' else path[1:]
        try:
            if name in FILES:
                return self.reply((BASE / 'dist' / name).read_bytes(), mime=FILES[name])
            if path == '/local-log':
                return self.reply(recent())
            if path in ('/stats', '/healthz'):
                return self.reply(gateway(path))
            return self.send_error(404)
        except ERRORS:
            return self.reply(None, 502)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), Viewer) as server:
        url = 'http://127.0.0.1:' + str(server.server_port) + '/'
        print('Local AI Monitor  |  ' + url + '\nKeep this window open. Press Ctrl+C to stop.', flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
