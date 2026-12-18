#!/usr/bin/env python3
"""Download one bounded public rankings HTML document for ephemeral CI parser testing.

No credentials, private APIs, protected media, or automated recurring ingestion.
Never commit saved HTML. Exit nonzero if robots rules disallow the URL.
"""
import pathlib
import sys
import urllib.parse
import urllib.request
import urllib.robotparser

BASE = "https://hongguoduanju.com"
PAGE = BASE + "/rank/new-drama"
UA = "LogicoZoneHongguoMetadataResearch/0.1 (bounded CI HTML parser verification)"
MAX_HTML = 600_000
def read(url, limit, accept):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept})
    with urllib.request.urlopen(req, timeout=15) as resp:
        parsed = urllib.parse.urlsplit(resp.url)
        if parsed.scheme != "https" or parsed.netloc != "hongguoduanju.com":
            raise ValueError("Unexpected destination")
        if resp.status != 200:
            raise ValueError("Unexpected status")
        data = resp.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Response exceeded bound")
        return data, resp.headers.get("Content-Type", "")
def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: save-public-rank-html.py output_path")
    robots, _ = read(BASE + "/robots.txt", 80_000, "text/plain")
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(robots.decode("utf-8", "replace").splitlines())
    if not rp.can_fetch(UA, PAGE):
        raise SystemExit("Ranking URL is disallowed by robots.txt")
    html, typ = read(PAGE, MAX_HTML, "text/html")
    if "text/html" not in typ.lower():
        raise SystemExit("Ranking URL did not return HTML")
    destination = pathlib.Path(sys.argv[1])
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(html)
    print(f"Bounded public HTML saved to ephemeral CI path ({len(html)} bytes).")
if __name__ == "__main__":
    main()
