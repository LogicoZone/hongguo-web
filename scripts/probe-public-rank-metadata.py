#!/usr/bin/env python3
"""Bounded, read-only inspection of public ranking-page anchors.

Reports at most five public title links; does NOT save HTML or publish an index.
Requires robots.txt allowance. No app APIs, signatures, video requests or logins.
"""
import json
import re
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from html.parser import HTMLParser

BASE = "https://hongguoduanju.com"
PAGE = BASE + "/rank/new-drama"
UA = "LogicoZoneHongguoMetadataResearch/0.1 (limited public HTML structure test)"
MAX_HTML = 1_000_000
MAX_RECORDS = 5

class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.current = None
        self.depth = 0
        self.records = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if self.current is not None:
            self.depth += 1
            return
        if tag != "a":
            return
        href = attrs.get("href", "")
        url = urllib.parse.urljoin(BASE, href)
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != "https" or parsed.netloc != "hongguoduanju.com" or parsed.path != "/detail":
            return
        series_id = urllib.parse.parse_qs(parsed.query).get("series_id", [""])[0]
        if not re.fullmatch(r"[0-9]{6,30}", series_id):
            return
        self.current = {"id": series_id, "url": BASE + "/detail?series_id=" + series_id, "title": ""}
        self.depth = 1
    def handle_data(self, data):
        if self.current:
            self.current["title"] += data
    def handle_endtag(self, tag):
        if self.current is None:
            return
        self.depth -= 1
        if self.depth > 0:
            return
        title = re.sub(r"\s+", " ", self.current["title"]).strip()[:120]
        if title and not re.fullmatch(r"[0-9]+", title) and title != "播放正片":
            self.current["title"] = title
            self.records.append(self.current)
        self.current = None
        self.depth = 0

def request(url, limit):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,text/plain"})
    with urllib.request.urlopen(req, timeout=15) as response:
        final = urllib.parse.urlsplit(response.url)
        if final.scheme != "https" or final.netloc != "hongguoduanju.com":
            raise ValueError("Unexpected redirect host")
        data = response.read(limit + 1)
        return response.status, data, response.headers.get("Content-Type", "")

def main():
    report = {"page": PAGE, "purpose": "read-only HTML anchor feasibility", "privateApiRequests": 0, "videoRequests": 0}
    try:
        code, robots, _ = request(BASE + "/robots.txt", 200_000)
        if code != 200 or len(robots) > 200_000:
            raise ValueError("robots.txt unavailable")
        robot = urllib.robotparser.RobotFileParser()
        robot.parse(robots.decode("utf-8", errors="replace").splitlines())
        if not robot.can_fetch(UA, PAGE):
            report["status"] = "robots-disallow"
        else:
            code, html, content_type = request(PAGE, MAX_HTML)
            report.update({"httpStatus": code, "contentType": content_type, "bytesRead": len(html)})
            if code != 200 or len(html) > MAX_HTML or "html" not in content_type.lower():
                report["status"] = "nonparseable"
            else:
                parser = LinkParser()
                parser.feed(html.decode("utf-8", errors="replace"))
                dedup = {}
                for item in parser.records:
                    dedup.setdefault(item["id"], item)
                report.update({"status": "parsed", "uniqueDramaLinks": len(dedup),
                               "sample": list(dedup.values())[:MAX_RECORDS]})
    except (urllib.error.URLError, TimeoutError, ValueError) as error:
        report.update({"status": "unverified", "reason": type(error).__name__})
    print(json.dumps(report, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
