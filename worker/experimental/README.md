# Isolated GPL signer experiment

This directory is deliberately **not** part of the production Worker deployment (`worker/wrangler.jsonc` continues to point at `worker/src/index.js`).

- `vendor/thl-sign.cjs` is an **unmodified upstream signing file**, pinned to `sunnysky123/hongguo-web@35dd1efdeca15aeb898e392d275bb17528844ee4`.
- Source: https://github.com/sunnysky123/hongguo-web/blob/35dd1efdeca15aeb898e392d275bb17528844ee4/server/src/core/thl-sign.js
- Upstream file identifies the portable implementation as **GPL-3.0-only**. Keep the embedded copyright/license notices. Before redistributing or combining this with production code, comply with applicable GPL obligations; GPL acceptance by the project owner does not grant access to an unrelated private API.
- The test only signs synthetic `example.invalid` fixtures and returns **presence, header lengths, and repeatability**, never signature values.
- **No Hongguo API calls. No device registration. No video extraction. No public deployment.**

To run the experiment locally, from `worker/` (with `npm install` completed):

```sh
npx wrangler dev experimental/src/index.js --local --compatibility-flags nodejs_compat --port 8798
```

Then request `http://localhost:8798/offline-check`. Do **not** deploy this experimental Worker publicly.

Next technical gates: check test results against Node, investigate the nondeterministic fields with controlled fixtures, then confirm upstream authorization separately before any live connection.

## Offline signed-request construction

The new `src/request-builder.js` prepares **synthetic** GET and POST requests. It validates:
- Stable URL query encoding and request method.
- All six upstream signing headers are present.
- JSON POST `x-ss-stub` matches MD5 of the **exact body bytes**.
- No signature values or secret data leave the Worker response.
- No outbound requests are made.

`GET /request-check` executes this offline diagnostic in the local experimental Worker. The GitHub Actions workflow checks `requestConstructionPassed: true`.

**Not yet proven:** signature validity to a real Hongguo API, platform authorization, or drama metadata retrieval. The test target is intentionally `example.invalid`; the production Worker remains unchanged.

## End-to-end API contract smoke test

The experimental Worker now serves these **synthetic** catalog paths for frontend integration checks:

- `GET /api/source` → explicitly reports `offline-fixture`, `realHongguo:false`.
- `GET /api/dramas` → three synthetic drama entries from fixture data.
- `GET /api/search?q=...` → filters fixture entries.
- `GET /api/dramas/111111111` → fixture detail and two episodes.
- `GET /api/dramas/111111111/episodes/1` → intentionally returns HTTP 404 (no licensed video).

GitHub Actions now exercises the routes using Wrangler's local workerd runtime. These routes are confined to this experimental branch and Worker; nothing in production or your Cloudflare deployment configuration has been changed.

**Next blocker:** obtaining a free **authorized** Hongguo metadata source. Passing a GPL signing-module smoke test does not grant third-party access to private application endpoints or redistribution rights. Until a permitted source is found, do not represent fixtures as actual drama data or deploy a private-app emulator publicly.

## No-charge, real-title proof of concept (curated links)

A separate `/api/public/*` namespace now contains three **real titles and publicly visible detail-page links**, manually reviewed on 2026-12-18. These are **not live API results** and will not update automatically.

- `GET /api/public/source` — `mode: curated-public-links`, `live: false`, `paidApi: false`.
- `GET /api/public/dramas` — three manual title references.
- `GET /api/public/search?q=公路` — filter the curated list.
- `GET /api/public/dramas/7716027118269778969` — title, episode count and public source link, but **no video streams**.

Public pages referenced:
- https://hongguoduanju.com/detail?series_id=7716027118269778969
- https://hongguoduanju.com/detail?series_id=7717682679008742424
- https://hongguoduanju.com/detail?series_id=7707574881889553432

This mode entails **no scraping or network traffic to Hongguo** and no paid API. The domains are referenced as public webpages; no assumption is made that embedding, republication, or API access is licensed. Source ownership, branding, and permitted reuse should be independently checked.

**Important:** This is a free public-link directory, not a working free Hongguo search API. Avoid changing the production Worker's `/api/dramas` behavior until there's a genuine permitted data source.

## Experimental Cloudflare HTML parser

The `live-html-catalog.js` module uses Cloudflare's `HTMLRewriter` to extract title text and series IDs from a publicly reachable ranking page. It validates source links, caps the response body at 600 KB, checks public robots rules, limits results to 40 items, and uses the Workers cache for six hours.

New paths:
- `GET /html-parser-check` — synthetic HTML fixture test, no network.
- `GET /api/live/source` — reports source and whether live retrieval is configured.
- `GET /api/live/dramas` — live rankings only **after** configuration.
- `GET /api/live/search?q=...` — searches only the fetched ranking subset, not all Hongguo titles.

The live endpoints **return HTTP 503 by default** and are **not deployed to production**. This is deliberate: source robots access proves technical reachability, not permission to republish or automate the material. Before enabling, confirm website terms and required attribution, then set `ENABLE_PUBLIC_HTML_CATALOG=true` for a separate experimental deployment; do not add it to production until permission and quota checks are complete.

No access to the private Hongguo API, no video playback, no additional server, no paid API.

## API-first provider contract (not deployed)

An independent `/api/json/` namespace now lets us verify the frontend-facing contract using **structured JSON** processed by the actual Workers port of the upstream Node.js response parsers. It never scrapes HTML.

- `GET /api/json/source`: provider status; always reports no authorized live access.
- `GET /api/json/dramas`: ranking metadata.
- `GET /api/json/search?q=...`: text search.
- `GET /api/json/dramas/:id`: detail and episode numbers.
- `GET /api/json/dramas/:id/episodes/:number`: returns 404 because no authorized video source is configured.

Default provider is `disabled` (HTTP 503). Local **fixture-only** mode can be enabled with `wrangler dev ... --var HG_JSON_PROVIDER:fixture`, which runs JSON through the production-style parsing adapters but never calls an upstream site. The GitHub Actions offline compatibility workflow asserts both modes, including the UI contract. The experimental Worker remains undeployed. The separate `app-api-client.js` request construction and signature checks remain offline with a mock transport.

**Authorization gate:** The upstream Node.js project is a third-party reverse-engineered client, **not** a free public developer API. Passing the fixture and signature checks does not confer rights to use its upstream service, nor does it demonstrate working live connectivity. Do not wire the client to public routes, expose device credentials, or relay copyrighted video without the data provider's applicable authorization and rights.
