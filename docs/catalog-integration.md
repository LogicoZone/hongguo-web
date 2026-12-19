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

The Worker restricts metadata fields and never exposes upstream credentials or incidental video URLs. Playback in catalog mode returns 404 by default.

Without `CATALOG_API_BASE_URL`, existing **three demo dramas** and public sample-video playback continue working.

## Optional public MP4 playback

Enable only when the provider and rights holder authorize public browser embedding. This does not enable unofficial Hongguo playback or support protected media.

In addition to the catalog variables, configure:

- `CATALOG_PUBLIC_PLAYBACK_ENABLED`: exactly `true`.
- `CATALOG_PLAYBACK_ORIGINS`: comma-separated exact HTTPS origins (e.g. `https://media.example.com`), without paths or queries.

List items may include `playbackAvailable: true`. Detail responses must mark each publicly playable episode explicitly:

```json
{"id":"series-123","title":"Example","episodes":[{"number":1,"playbackAvailable":true},{"number":2,"playbackAvailable":false}]}
```

The provider must expose **anonymous** `GET /dramas/:id/episodes/:episode` with:

```json
{"id":"series-123","episode":1,"public":true,"protected":false,"mediaType":"video/mp4","playbackUrl":"https://media.example.com/sample.mp4"}
```

A Node-style authorized provider may use `url` instead of `playbackUrl` (if both exist they must agree). A raw response containing only `vid`, `url`, `codec` and `playable` is insufficient: it must include the requested `id` and `episode`, `public: true`, `protected: false`, and `mediaType: "video/mp4"`. The `playable` field does not prove that a video is unencrypted. The provider must explicitly declare `protected: false`; missing or unknown status is rejected. The media URL must be HTTPS on an explicitly configured origin, with no embedded credentials, query string or fragment. The endpoint is intentionally called **without** the metadata API token. The response must identify the exact requested drama and episode. The Worker returns a direct URL, never proxies video bytes, follows provider redirects, decrypts media, or exposes provider secrets. Ensure the media server permits public browser playback, including range requests and any required cross-origin settings. Signed/private playback, HLS, and DRM are outside this contract.

The frontend disables individual unavailable episodes, records history only after playback starts, and reports playback errors. If the provider denies access, the Worker stops and returns an unavailable response rather than falling back to another source.

No provider is configured in production by default.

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
5. Enable public MP4 playback only after confirming the provider's permission and matching the playback contract above.

References:
- https://github.com/sunnysky123/hongguo-web
- https://github.com/beilunyang/openhongguo
- https://github.com/kyrqon/hongguo-web

## Official links alternative

`GET /api/official?q=...` serves seven manually verified public page links from `worker/src/official-links.js`. Results are static until that file is updated, not a live catalog; counts are snapshots. Navigation opens the actual official player, not an embedded copy, and does not expose media URLs or call private endpoints. This route is independent of the optional catalog configuration.

The `webAvailability` property on selected curated entries is a dated manual snapshot of observed web availability (`open` and `locked` arrays of inclusive episode-number ranges). Missing ranges mean unknown. `選集` routes confirmed locks to the official download page; open or unknown rows prioritize inline playback with the anonymous public MP4 contract only when explicitly configured for an independently authorized provider whose series ID and episode match exactly. There is no automatic fallback to a private source, no episode-specific official deep links, and no FFmpeg conversion of protected media.

### Browser compatibility conversion

For authorized public MP4 files that permit transcoding, the anonymous episode endpoint must return `protected: false` and may additionally return `allowTranscode: true`. Both values must be explicit before the Worker advertises `clearTranscodeAllowed: true`. Explicit protected/unknown status is rejected. The browser's optional compatibility button uses FFmpeg.wasm without credentials or server proxy, requires CORS-enabled `video/mp4`, and limits input and output to 32 MiB. Sources explicitly marked clear without transcoding permission retain native playback only.
