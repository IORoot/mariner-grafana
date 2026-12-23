"""Three pretend servers for the tutorial, as Prometheus metrics that you can change.

GET  /metrics
POST /set?instance=web-1&cpu=95     gives a server another CPU use
POST /stop?instance=web-2           takes a server away, with all its metrics
POST /reset                         puts everything back
"""

import math
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl, urlsplit

DEFAULTS = {"web-1": 30.0, "web-2": 45.0, "db-1": 60.0}

lock = threading.Lock()
cpu = dict(DEFAULTS)


def metrics():
    # A slow wave, so that the numbers move.
    wave = 3 * math.sin(time.time() / 10)
    lines = ["# TYPE demo_cpu_percent gauge"]
    lines += [f'demo_cpu_percent{{instance="{name}"}} {value + wave:.1f}' for name, value in cpu.items()]
    lines.append("# TYPE demo_queries_per_second gauge")
    lines += [
        f'demo_queries_per_second{{instance="{name}"}} {value * 4 + wave:.1f}'
        for name, value in cpu.items()
        if name.startswith("web")
    ]
    return "\n".join(lines) + "\n"


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, text):
        body = text.encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/metrics":
            return self.reply(404, "not found\n")
        with lock:
            self.reply(200, metrics())

    def do_POST(self):
        url = urlsplit(self.path)
        query = dict(parse_qsl(url.query))
        name = query.get("instance")
        with lock:
            if url.path == "/reset":
                cpu.clear()
                cpu.update(DEFAULTS)
            elif name not in DEFAULTS:
                return self.reply(400, f"instance must be one of: {', '.join(DEFAULTS)}\n")
            elif url.path == "/stop":
                cpu.pop(name, None)
            elif url.path == "/set":
                try:
                    cpu[name] = float(query["cpu"])
                except (KeyError, ValueError):
                    return self.reply(400, "cpu must be a number\n")
            else:
                return self.reply(404, "not found\n")
            self.reply(200, metrics())

    def log_message(self, *args):
        pass


ThreadingHTTPServer(("", 8000), Handler).serve_forever()
