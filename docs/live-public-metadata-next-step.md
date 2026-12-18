# Next milestone: test publicly visible HTML before integrating any live catalog

Date: 2026-12-18

The signed-app API remains **unverified and unauthorized for third-party use**. The GPL-3.0-only license covers code reuse, **not** access to a private upstream service or redistribution of media.

We identified a normal public webpage at `https://hongguoduanju.com/rank/new-drama` displaying ranking information. No claim is made that a particular hostname is an authorized metadata API.

A new separate GitHub Actions workflow **Public Metadata Feasibility** performs a deliberately bounded one-time check:
1. Request that hostname's `robots.txt` using a clearly identified user agent.
2. Stop if disallowed, inaccessible, or ambiguous.
3. Otherwise request a maximum of 200 KB from the public rankings HTML and report only whether HTML is reachable.
4. Do **not** extract titles, copy video, call hidden APIs, imitate devices, or attempt to bypass site controls.

Run / view: `.github/workflows/public-metadata-feasibility.yml`.

**Interpretation:** `reachable` would show only publicly accessible HTML technical availability. robots access by itself does **not** establish legal reuse permission or a service commitment. `unverified` means no live integration should be activated.

Next steps only after access and acceptable terms are established: safely parse minimal metadata in a small bounded index with origin credit, rate limits, short caching, and official outbound links. Keep playback separate.

The existing production GitHub Pages + Cloudflare Worker demo is unchanged, and there are no paid API dependencies.
