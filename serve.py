"""Run the standalone arcade locally with Python 3."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC = {"/", "/index.html", "/manifest.webmanifest", "/style.css", "/sw.js",
          "/game.mjs", "/camera.mjs", "/tracking.mjs", "/main.mjs"}
PUBLIC.update("/assets/" + item.name for item in (ROOT / "assets").iterdir() if item.is_file())


class GameHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript", ".webmanifest": "application/manifest+json"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        if urlsplit(self.path).path not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Permissions-Policy", "camera=(self), microphone=()")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; object-src 'none'; base-uri 'none'")
        super().end_headers()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3000)
    args = parser.parse_args()
    with ThreadingHTTPServer((args.bind, args.port), GameHandler) as server:
        print(f"Serving LaserVerse at http://{args.bind}:{args.port}/", flush=True)
        server.serve_forever()
