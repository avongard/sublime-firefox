import sublime, threading, json, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8765
TOKEN = "insert-token"
server = None

def ask_path(kind, timeout=120):
    """Show a native file dialog and wait for the result."""
    result = {}
    done = threading.Event()

    def callback(path):
        result["path"] = path
        done.set()

    def show():
        if kind == "open":
            sublime.open_dialog(callback)
        else:
            sublime.save_dialog(callback)

    sublime.set_timeout(show, 0)
    done.wait(timeout)
    return result.get("path")


def write_file(path, text, mode):
    path = os.path.expanduser(path)
    if mode == "append":
        sep = ""
        if os.path.exists(path) and os.path.getsize(path) > 0:
            with open(path, "rb") as f:
                f.seek(-1, os.SEEK_END)
                if f.read(1) != b"\n":
                    sep = "\n"
        with open(path, "a", encoding="utf-8", newline="") as f:
            f.write(sep + text + "\n")
    else:
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(text)
    sublime.set_timeout(lambda: sublime.active_window().open_file(path), 0)


def read_file(path):
    """Return the full text of a file as saved on disk."""
    with open(os.path.expanduser(path), "rb") as f:
        raw = f.read()
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        text = raw.decode("utf-16", errors="replace")
    elif b"\0" in raw:
        raise ValueError("this looks like a binary file")
    else:
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = raw.decode("cp1252", errors="replace")
    return text.replace("\r\n", "\n").replace("\r", "\n")


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body=None):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Token")
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        if body is not None:
            self.wfile.write(json.dumps(body).encode())

    def do_OPTIONS(self):
        self._send(204)

    def do_POST(self):
        if self.headers.get("X-Token") != TOKEN:
            return self._send(403, {"error": "bad token"})
        try:
            length = int(self.headers.get("Content-Length", 0))
            data = json.loads(self.rfile.read(length) or b"{}")

            if self.path == "/open":
                sublime.set_timeout(
                    lambda: sublime.active_window().open_file(data["path"]), 0)
            elif self.path == "/pick":
                path = ask_path("open" if data.get("kind") == "open" else "save")
                return self._send(200, {"path": path})
            elif self.path == "/read":
                return self._send(200, {"text": read_file(data["path"])})
            elif self.path == "/write":
                write_file(data["path"], data["text"], data.get("mode", "append"))
            else:
                return self._send(404, {"error": "not found"})
            self._send(200, {"ok": True})
        except Exception as e:
            self._send(400, {"error": str(e)})

    def log_message(self, *args):
        pass


def plugin_loaded():
    global server
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()


def plugin_unloaded():
    if server:
        server.shutdown()
        server.server_close()
