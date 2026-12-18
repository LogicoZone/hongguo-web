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
