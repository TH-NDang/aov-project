import json
import threading
import unittest
import urllib.error
import urllib.request

from reader import samples
from reader.service import Reader
from reader.store import IconStore
from server import make_server
from tests.fixtures import MemoryIcons, base64_png, png


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        icons = MemoryIcons({f"https://img.example/{n}.png": png(samples.icon(n)) for n in range(20)})
        cls.server = make_server(0, Reader(IconStore(fetch=icons), None, threads=2), host="127.0.0.1")
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def post(self, path: str, body: bytes):
        request = urllib.request.Request(self.base + path, data=body, method="POST",
                                         headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=60) as answer:
                return answer.status, json.loads(answer.read())
        except urllib.error.HTTPError as failure:
            return failure.code, json.loads(failure.read())

    def test_answers_the_health_check(self):
        with urllib.request.urlopen(self.base + "/health", timeout=10) as answer:
            self.assertEqual(json.loads(answer.read()), {"status": "UP"})

    def test_answers_a_reading_as_json(self):
        picture = samples.screen(640, 360, 2)
        samples.paste(picture, samples.icon(4), 200, 100, 44, round_cut=False)
        things = [{"kind": "item", "id": f"id-{n}", "icons": [f"https://img.example/{n}.png"]} for n in range(20)]
        status, body = self.post("/read", json.dumps({"image": base64_png(picture), "things": things}).encode())
        self.assertEqual(status, 200)
        self.assertIn("id-4", [f["id"] for f in body["found"]])

    def test_answers_400_to_a_body_that_is_not_a_reading(self):
        self.assertEqual(self.post("/read", b"{not json")[0], 400)
        self.assertEqual(self.post("/read", b"[]")[0], 400)
        self.assertEqual(self.post("/read", json.dumps({"image": "x", "things": []}).encode())[0], 400)

    def test_answers_404_elsewhere(self):
        self.assertEqual(self.post("/other", b"{}")[0], 404)


if __name__ == "__main__":
    unittest.main()
