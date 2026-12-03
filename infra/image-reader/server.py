"""Entry point of the image-reader container (infra/compose.yaml).

GET /health answers 200. POST /read takes the JSON of reader/service.py and answers what was found. One reading runs at
a time: a second one waits for the first, and gives up with 503 after QUEUE_SECONDS.

`python server.py --self-check` builds a coarse search and reads a drawn word with the OCR models, then exits, so an
image that cannot do either fails its build check instead of the first reading.
"""

from __future__ import annotations

import json
import logging
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from reader.service import BadRequest, Reader
from reader.store import IconStore
from reader.text import TextReader

MAX_BODY = 20 * 1024 * 1024
QUEUE_SECONDS = 60

log = logging.getLogger("image-reader")


def make_server(port: int, reader: Reader, host: str = "0.0.0.0") -> ThreadingHTTPServer:
    busy = threading.Lock()

    class Handler(BaseHTTPRequestHandler):
        server_version = "image-reader"
        sys_version = ""

        def do_GET(self):
            if self.path == "/health":
                self._answer(200, {"status": "UP"})
            else:
                self._answer(404, {"error": "not found"})

        def do_POST(self):
            if self.path != "/read":
                self._answer(404, {"error": "not found"})
                return
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0 or length > MAX_BODY:
                self._answer(413, {"error": f"the body must be 1 to {MAX_BODY} bytes"})
                return
            try:
                request = json.loads(self.rfile.read(length))
            except ValueError:
                self._answer(400, {"error": "the body is not JSON"})
                return
            if not isinstance(request, dict):
                self._answer(400, {"error": "the body must be a JSON object"})
                return
            if not busy.acquire(timeout=QUEUE_SECONDS):
                self._answer(503, {"error": "another reading is still running"})
                return
            try:
                self._answer(200, reader.read(request))
            except BadRequest as failure:
                self._answer(400, {"error": str(failure)})
            except Exception:  # noqa: BLE001 (logged, answered 500)
                log.exception("Reading failed")
                self._answer(500, {"error": "the reading failed"})
            finally:
                busy.release()

        def _answer(self, status: int, body: dict):
            data = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, format, *args):  # noqa: A002 (the name BaseHTTPRequestHandler gives it)
            log.info("%s %s", self.address_string(), format % args)

    server = ThreadingHTTPServer((host, port), Handler)
    server.daemon_threads = True
    return server


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    threads = int(os.environ.get("READER_THREADS") or max(1, min(4, os.cpu_count() or 1)))
    prefixes = [p.strip() for p in os.environ.get("ICON_PREFIXES", "").split(",") if p.strip()]
    text = TextReader(threads)
    if "--self-check" in sys.argv:
        from reader.selfcheck import run

        print(run(text, threads))
        return 0
    reader = Reader(IconStore(prefixes), text, threads)
    server = make_server(int(os.environ.get("PORT", "8096")), reader)
    log.info("image-reader listens on %s with %s threads", server.server_address[1], threads)
    server.serve_forever()
    return 0


if __name__ == "__main__":
    sys.exit(main())
