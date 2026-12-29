"""Serve the static ON:ALL sample on the local machine."""

import argparse
import json
import re
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from catalog import sample_catalog

DEMO_DIR = Path(__file__).resolve().parent
ASSETS = {
    "/": ("index.html", "text/html"),
    "/index.html": ("index.html", "text/html"),
    "/styles.css": ("styles.css", "text/css"),
    "/samples.js": ("samples.js", "text/javascript"),
    "/app.js": ("app.js", "text/javascript"),
    "/workspace.js": ("workspace.js", "text/javascript"),
    "/intake.js": ("intake.js", "text/javascript"),
    "/favicon.png": ("favicon.png", "image/png"),
}
STUDIO_ASSETS = {
    "/": ("index.html", "text/html"),
    "/index.html": ("index.html", "text/html"),
    "/app.css": ("app.css", "text/css"),
    "/app.js": ("app.js", "text/javascript"),
    "/favicon.png": ("favicon.png", "image/png"),
}
SCREENS = {
    "default": (DEMO_DIR, ASSETS),
    "studio": (DEMO_DIR.parent / "wp05-studio", STUDIO_ASSETS),
}
CSP = (
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; "
    "base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'"
)


class DemoHandler(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, _format, *_args):
        pass

    def send_content(self, content, media_type, *, send_body):
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", media_type)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        if send_body:
            self.wfile.write(content)

    def serve_catalog(self, *, send_body):
        uri = urlsplit(self.path)
        detail = re.fullmatch(r"/v1/catalog/([a-z0-9-]{1,64})", uri.path)
        if uri.path != "/v1/catalog" and not detail:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        try:
            params = parse_qs(uri.query, keep_blank_values=True, max_num_fields=1, strict_parsing=True)
            if params and (detail or set(params) != {"category"} or not params["category"][0]):
                raise ValueError("Invalid catalogue parameters")
            data = sample_catalog(category=params.get("category", [None])[0], program_id=detail[1] if detail else None)
        except ValueError:
            self.send_error(HTTPStatus.BAD_REQUEST)
            return
        except OSError:
            self.send_error(HTTPStatus.SERVICE_UNAVAILABLE)
            return
        if detail and not data["programs"]:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        content = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_content(content, "application/json; charset=utf-8", send_body=send_body)

    def serve_asset(self, *, send_body):
        port = self.server.server_port
        if self.headers.get_all("Host") not in ([f"127.0.0.1:{port}"], [f"localhost:{port}"]):
            self.send_error(HTTPStatus.BAD_REQUEST)
            return
        if self.path.startswith("/v1/catalog") and self.server.catalog_enabled:
            self.serve_catalog(send_body=send_body)
            return
        folder, assets = SCREENS[self.server.screen]
        asset = assets.get(self.path)
        if asset is None:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        name, media_type = asset
        try:
            content = (folder / name).read_bytes()
        except OSError:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        if media_type.startswith("text/"):
            media_type += "; charset=utf-8"
        self.send_content(content, media_type, send_body=send_body)

    def do_GET(self):
        self.serve_asset(send_body=True)

    def do_HEAD(self):
        self.serve_asset(send_body=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--catalog-api", action="store_true", help="Enable the read-only synthetic catalogue.")
    parser.add_argument("--screen", choices=tuple(SCREENS), default="default", help="Choose which demo screen to serve.")
    args = parser.parse_args()
    folder, assets = SCREENS[args.screen]
    if not all((folder / name).is_file() for name, _ in assets.values()):
        parser.exit(1, f"이 복사본에는 {args.screen} 화면이 없어요. 전체 저장소에서 실행하세요.\n")
    with ThreadingHTTPServer(("127.0.0.1", args.port), DemoHandler) as server:
        server.catalog_enabled = args.catalog_api
        server.screen = args.screen
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
