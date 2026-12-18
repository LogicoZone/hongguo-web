#!/usr/bin/env python3
"""Read-only access and robots-policy check for publicly visible metadata pages.
No private Hongguo APIs, signatures, account spoofing, or video requests.
Never downloads full video or protected media.
"""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser

ORIGIN = "https://hongguoduanju.com"
PAGE = ORIGIN + "/rank/new-drama"
USER_AGENT = "LogicoZoneHongguoMetadataResearch/0.1 (public-page-policy-check)"
MAX_BYTES = 200_000

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/plain,text/html"})
    with urllib.request.urlopen(req, timeout=12) as resp:
        final = urllib.parse.urlsplit(resp.url)
        if final.scheme != "https" or final.netloc != "hongguoduanju.com":
            raise ValueError("Unexpected redirect destination")
        return resp.status, resp.headers.get("Content-Type", ""), resp.read(MAX_BYTES + 1)

def main():
    result = {"source": ORIGIN, "page": PAGE, "privateApiCalls": 0, "videoRequests": 0}
    try:
        status, typ, body = fetch(ORIGIN + "/robots.txt")
        result["robotsStatus"] = status
        if status != 200 or len(body) > MAX_BYTES:
            raise ValueError("robots.txt unavailable or too large; do not request content")
        parser = urllib.robotparser.RobotFileParser()
        parser.parse(body.decode("utf-8", errors="replace").splitlines())
        allowed = parser.can_fetch(USER_AGENT, PAGE)
        result["robotsAllowed"] = allowed
        if not allowed:
            result["status"] = "blocked-by-robots"
            print(json.dumps(result, ensure_ascii=False))
            return 0
        status, typ, body = fetch(PAGE)
        result.update({"status": "reachable" if status == 200 else "unexpected-response",
                       "httpStatus": status, "contentType": typ, "boundedBytes": len(body),
                       "htmlLike": b"<html" in body[:20000].lower() or b"<!doctype" in body[:20000].lower(),
                       "bodyOverLimit": len(body) > MAX_BYTES})
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        result.update({"status": "unverified", "reason": type(exc).__name__})
    print(json.dumps(result, ensure_ascii=False))
    # Always informational. Explicit status must be reviewed before any automated ingestion.
    return 0

if __name__ == "__main__":
    sys.exit(main())
