"""Exercise the exported files or the operational standalone launcher on loopback."""
import argparse
import contextlib
import functools
import http.client
import os
from pathlib import Path
import re
import socket
import subprocess
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

APP = Path("apps/edunic-fe")
OUT = APP / "out"
HOST = "127.0.0.1"


class ExportHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Static hosting contract: /admin maps to admin.html before admin/.
        target = Path(super().translate_path(path))
        html = Path(str(target) + ".html")
        return str(html if html.is_file() else target)

    def log_message(self, *_):
        pass


@contextlib.contextmanager
def export_server():
    handler = functools.partial(ExportHandler, directory=str(OUT))
    with ThreadingHTTPServer((HOST, 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            thread.join()


@contextlib.contextmanager
def standalone_server():
    with socket.socket() as sock:
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
    process = subprocess.Popen(
        ["node", "tools/start-fe-standalone.mjs", "--loopback"],
        env={**os.environ, "PORT": str(port)},
    )
    try:
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError(f"standalone exited {process.returncode}")
            try:
                with socket.create_connection((HOST, port), timeout=1):
                    break
            except (ConnectionRefusedError, TimeoutError):
                time.sleep(0.2)
        else:
            raise TimeoutError("standalone startup")
        yield port
    finally:
        process.terminate()
        process.wait(timeout=10)


def check_export():
    files = [f for f in OUT.rglob("*") if f.is_file()]
    sizes = [f.stat().st_size for f in files]
    assert 0 < len(files) <= 512, f"export file count: {len(files)}"
    assert max(sizes) <= 2 * 1024**2, f"largest asset: {max(sizes)} bytes"
    assert sum(sizes) <= 6 * 1024**2, f"total export: {sum(sizes)} bytes"
    assert (OUT / "404.html").is_file()
    forbidden = re.compile(
        rb"postgres(?:ql)?://|rediss?://|JWT_SECRET|RESEND_API_KEY|SERVICE_ROLE_KEY|"
        rb"edunic_ci_artifact_marker|edunic_spike_local_only|synthetic-familia@example\.invalid"
    )
    for f in files:
        assert not re.search(r"^\.env(?:\.|$)|\.(pem|key)$", f.name, re.I), f
        assert not forbidden.search(f.read_bytes()), f
    print(f"{len(files)} files, {sum(sizes)} bytes, largest {max(sizes)} bytes")


def request(port, path):
    conn = http.client.HTTPConnection(HOST, port, timeout=10)
    try:
        conn.request("GET", path)
        response = conn.getresponse()
        return response.status, response.headers, response.read()
    finally:
        conn.close()


def check_routes(mode, port):
    root = APP / "src/app"
    routes = {"/" + p.parent.relative_to(root).as_posix().strip(".") for p in root.rglob("page.tsx")}
    assert len(routes) >= 28, f"expected at least the 28 baseline routes, found {len(routes)}"
    assert {"/", "/admin", "/admin/dashboard", "/admin/login", "/parents/login", "/teachers/login"} <= routes
    assets = set()
    for route in sorted(routes):
        status, headers, body = request(port, route + "?ci=1")
        if route == "/admin" and mode == "standalone" and status == 307:
            assert headers["Location"] == "/admin/dashboard"
            continue
        assert status == 200 and "text/html" in headers["Content-Type"], (route, status)
        if route == "/admin":
            assert b"NEXT_REDIRECT;replace;/admin/dashboard;307;" in body
        else:
            assert re.search(rb'<html[^>]+lang="es"', body), route
        assets.update(re.findall(rb'(?:src|href)="(/_next/static/[^"]+)"', body))
    assert assets
    for asset in assets:
        path = asset.decode().replace("&amp;", "&")
        status, headers, body = request(port, path)
        assert status == 200 and body and "text/html" not in headers["Content-Type"], path
    assert request(port, "/__edunic_missing_route__")[0] == 404
    print(f"{mode}: {len(routes)} deep links, {len(assets)} referenced assets and missing-route 404 passed")


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Smoke checks require Python assertions")
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=("export", "standalone"))
    mode = parser.parse_args().mode
    if mode == "export":
        check_export()
    with (export_server() if mode == "export" else standalone_server()) as port:
        check_routes(mode, port)
