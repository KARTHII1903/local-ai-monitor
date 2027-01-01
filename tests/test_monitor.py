"""Exercise the real local HTTP handler. No running gateway or GPU is required."""
import json
import subprocess
import tempfile
import threading
import unittest
from datetime import datetime
from http.client import HTTPConnection
from pathlib import Path
from unittest.mock import patch

from Dashboard import launcher


class MonitorTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        out = subprocess.check_output(['node', str(Path(__file__).with_name('replay.mjs'))])
        cls.samples = [json.loads(line) for line in out.splitlines()]
        cls.server = launcher.ThreadingHTTPServer(('127.0.0.1', 0), launcher.Viewer)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def request(self, path, post=False, trusted=True):
        conn = HTTPConnection('127.0.0.1', self.server.server_port, timeout=3)
        origin = 'http://127.0.0.1:' + str(self.server.server_port)
        headers = {'Origin': origin, 'X-Monitor-Action': 'test-pair'} if trusted else {}
        try:
            conn.request('POST' if post else 'GET', path, headers=headers)
            response = conn.getresponse()
            return response.status, response.read()
        finally:
            conn.close()

    def test_saved_log(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'requests.jsonl'
            with patch.object(launcher, 'LOGS', [path]):
                for i, row in enumerate(self.samples, 1):
                    with path.open('a', encoding='utf8') as log:
                        log.write(json.dumps(dict(row, prompt='private', response='private')) + '\n')
                    status, body = self.request('/local-log')
                    self.assertEqual(status, 200)
                    self.assertNotIn(b'private', body)
                    results = json.loads(body)
                    self.assertEqual(len(results), i)
                    self.assertEqual(results[-1]['metrics'], row['metrics'])
                    self.assertEqual(results[-1]['system_metrics'], row['system_metrics'])
                    self.assertEqual(datetime.fromisoformat(results[-1]['timestamp']),
                                     datetime.fromisoformat(row['timestamp'].replace('Z','+00:00')))
                print('HTTP log replay passed for', len(results), 'saved rows')
                with path.open('a') as log:
                    log.write('null\n{}\n{"incomplete":')
                self.assertEqual(results, json.loads(self.request('/local-log')[1]))

    def test_explicit_pair_with_recorded_responses(self):
        # Recorded fixtures exercise parsing only. They are not new model outputs.
        replies = [dict(r, prompt='private', response='private') for r in self.samples[-2:]]
        with patch.object(launcher, 'gateway', side_effect=replies) as gateway:
            status, body = self.request('/run-pair', post=True)
            self.assertEqual(status, 200)
            self.assertNotIn(b'private', body)
            self.assertEqual(gateway.call_count, 2)
            self.assertEqual(gateway.call_args_list[0], gateway.call_args_list[1])
            results = json.loads(body)
            self.assertEqual([r['metrics']['cache_hit'] for r in results], [False, True])
            self.assertTrue(all(r['client_seconds'] >= 0 for r in results))

    def test_offline(self):
        with patch.object(launcher, 'gateway', side_effect=TimeoutError):
            self.assertEqual(self.request('/stats')[0], 502)
            self.assertEqual(self.request('/healthz')[0], 502)
            self.assertEqual(self.request('/run-pair', post=True)[1], b'[]')

    def test_assets_and_routes(self):
        for name in launcher.FILES:
            self.assertEqual(self.request('/' + name)[0], 200)
        for url in ['/generate', '/run-pair', '/../launcher.py']:
            self.assertEqual(self.request(url)[0], 404)
        self.assertEqual(self.request('/run-pair', post=True, trusted=False)[0], 403)

    def test_partial_result(self):
        with patch.object(launcher, 'gateway', side_effect=[self.samples[0], TimeoutError]):
            self.assertEqual(len(launcher.run_pair()), 1)


if __name__ == '__main__':
    unittest.main()
