# Real catalog integration research (2026-12-18)

## Findings

- `sunnysky123/hongguo-web` exposes **local, self-hosted** search/rank/episode endpoints. They are not official/public Hongguo APIs. Its video path relies on local Node.js processing and is **not** a drop-in Cloudflare Worker.
- `beilunyang/openhongguo` is an **unofficial** anonymous-device SDK written in Go with native Node bindings. Its disclaimer limits use to learning/reference and disallows commercial use; it is not a standard Workers-native API client.
- Public third-party Hongguo metadata products exist but may charge per lookup and require permission/licensing. No verified free, officially supported public Hongguo metadata/playback API was established during this review.
- Even if metadata can be fetched, third-party video playback/rehosting needs separate authorization. DRM or encrypted playback must not be bypassed.

## Implemented: opt-in metadata adapter

The Worker now supports a **generic, permissioned HTTPS JSON catalog** behind the existing frontend API contract. This is a new integration point, not a connection to Hongguo yet.

In Cloudflare Worker settings configure:

- `CATALOG_API_BASE_URL`: HTTPS base URL of your *authorized* metadata provider (for example `https://catalog.example.com/v1`). Do not add a trailing query.
- `CATALOG_API_TOKEN`: optional secret, sent as a Bearer token to the provider. Set it as a **Secret**, not plain public source code.

The provider must implement:

```text
GET /dramas
GET /search?q=keyword
GET /dramas/:id
```

List/search JSON:

```json
{
  "items": [
    { "id":"series-123", "title":"Example", "description":"Synopsis", "genre":"Drama", "coverUrl":"https://example.org/cover.jpg", "episodeCount":12 }
  ]
}
```

Details JSON:

```json
{
  "id":"series-123", "title":"Example", "description":"Synopsis",
  "episodes":[{"number":1},{"number":2}]
}
```

The Worker restricts returned fields and **does not expose upstream credentials or video URLs**. Playback in catalog mode intentionally returns 404 until a separate authorized playback contract is designed.

Without `CATALOG_API_BASE_URL`, existing **three demo dramas** and public sample-video playback continue working.

### Tests

- `GET /health` — `mode: demo` or `mode: catalog-configured`
- `GET /api/source` — shows whether the adapter is configured
- `GET /api/dramas` — three demo dramas until a permitted provider is configured
- `GET /api/search?q=...` — demo search or configured catalog search
- `GET /api/dramas/:id` — demo or catalog detail

## Before switching to live content

1. Obtain provider usage terms and confirm API permission, embedding permissions (if any), and quotas.
2. Confirm Worker can reach the provider and the response matches the contracts above.
3. Only then set the Worker environment variable and secret.
4. Test full flows on GitHub Pages.
5. Keep video playback disabled for catalog content until the owner supplies a licensed, browser-compatible playback mechanism.

References:
- https://github.com/sunnysky123/hongguo-web
- https://github.com/beilunyang/openhongguo
- https://github.com/kyrqon/hongguo-web
