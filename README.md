# Hongguo Web — GitHub Pages + Cloudflare Workers PoC

An **independent proof-of-concept scaffold** for testing a free static frontend and serverless JSON API. This is **not** an embedded Hongguo content client. The landing page is a small curated directory of public Hongguo links; the separate catalog defaults to made-up demo entries and its local player uses an unrelated public test MP4. No unofficial Hongguo API, authentication emulation, scraping, DRM circumvention, or video rehosting is included.

## Layout

- `frontend/`: GitHub Pages static frontend, mobile friendly (Traditional Chinese).
- `worker/`: Cloudflare Worker demo APIs.
- `.github/workflows/deploy.yml`: publish `frontend/` to GitHub Pages upon pushes to main.

## 1. Deploy API (free Cloudflare Workers plan)

For this repository, Cloudflare's existing GitHub integration deploys pushes to main automatically. The following manual commands are only for a new, unconnected deployment.

```sh
cd worker
npm install
npx wrangler login
npm run deploy
```

Copy the deployed URL, e.g. `https://hongguo-web-api.YOUR_SUBDOMAIN.workers.dev`.

Verify:
- `https://YOUR_WORKER/health`
- `https://YOUR_WORKER/api/source`
- `https://YOUR_WORKER/api/dramas`
- `https://YOUR_WORKER/api/search?q=city`
- `https://YOUR_WORKER/api/dramas/demo-city/episodes/1`

## 2. Configure frontend

Edit `frontend/js/config.js` and replace `https://REPLACE-ME.workers.dev` with your own actual Worker URL, then commit the file.

## 3. Enable GitHub Pages

In GitHub repo **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. The included workflow publishes the `frontend/` folder. GitHub Actions may need to be enabled in repository settings.

Expected site: `https://logicozone.github.io/hongguo-web/` (subject to Pages activation).

## API contract

| Method / path | Description |
| --- | --- |
| `GET /health` | Worker readiness, clearly labels demo mode |
| `GET /api/source` | Reports demo or configured catalog mode |
| `GET /api/official?q=...` | Curated official player links; optional local keyword filter |
| `GET /api/dramas` | Demo or configured catalog list |
| `GET /api/search?q=...` | Demo search |
| `GET /api/dramas/:id` | Demo details and episodes |
| `GET /api/dramas/:id/episodes/:episode` | Demo sample MP4 or explicitly authorized public MP4 |

`CORS` uses `*` solely for this read-only demo with no credentials. Restrict allowed origin and add suitable auth/rate limits before integrating sensitive APIs. The Worker does not proxy or cache video data.

## Official link directory

The landing page calls `/api/official`, a small, hand-maintained directory of official Hongguo player links. It does not scrape or synchronize a live catalog. The viewer navigates to the actual official website in a new tab, where episode selection, sign-in, and restrictions remain under Hongguo's control. Favorites and link-opening history are stored separately from the demo or authorized catalog. The latter remains available under 資料目錄. No claims are made that every episode is free or unlocked.

The **選集／播放** button shows manually checked web availability where known and leaves all other episodes marked unknown. Open and unknown episodes link to the official series player (select the episode there); confirmed web-locked episodes link to the official app download page. The snapshot is not a live lock check. If an independently authorized public catalog is explicitly configured, and it identifies the same series ID and explicitly marks the same episode publicly playable, an open or unknown row presents an inline playback button first; confirmed locked rows remain official-app links. It uses the existing allowlisted MP4 contract, never a private or DRM-protected stream. No such provider is currently configured; official links remain the default. The browser FFmpeg lab is a separate synthetic compatibility test, not a licensed content integration.

## Optional authorized JSON catalog

The existing metadata adapter supports a provider you have permission to use. Configure `CATALOG_API_BASE_URL` (HTTPS) and optionally `CATALOG_API_TOKEN` as a Worker secret. See `docs/catalog-integration.md` for the expected JSON schema. No provider is enabled by default; catalog playback remains disabled unless explicitly configured. Optional anonymous public MP4 playback uses `CATALOG_PUBLIC_PLAYBACK_ENABLED=true` and exact HTTPS origins in `CATALOG_PLAYBACK_ORIGINS`. No proxy, credential forwarding, private streams, or DRM bypass. A configured provider that fails returns 502 rather than silently substituting the demo.

Run the network-free contract tests with `node --test worker/test/catalog.test.js`.

## Next validation gates

1. Confirm a **permitted, documented content API** and its access terms. Configure the existing adapter and validate the live contract.
2. Test request signatures and Cloudflare runtime compatibility using legitimate credentials where provided.
3. Confirm whether embedding/direct playback of each source is authorized and browser-compatible. Do not treat technically accessible video as licensed.
4. Validate playback on Safari iPhone and desktop browsers. Keep unsupported/DRM-only playback disabled until licensed playback exists.

No Cloudflare credentials or secrets are committed to the repo. The existing Cloudflare Worker uses Cloudflare's native GitHub integration for automatic deployment from main. GitHub Actions only validates the deployed API; it does not need Cloudflare credentials. To run the read-only smoke check locally, use `node scripts/check-live-worker.mjs`. It avoids invoking a potentially metered configured catalog.

## Client-side clear-media compatibility mode

For an explicitly authorized public MP4, a configured provider must declare `protected: false` for playback and can additionally declare `allowTranscode: true` in the episode response. The frontend first tries native playback, then offers an optional device-side compatibility conversion to H.264/AAC using the pinned FFmpeg.wasm core. The source must support anonymous HTTPS and CORS, and input and output are capped at 32 MiB. No protected or private media, raw keys, or server-side video conversion are supported. This requires no extra Worker resources; the provider remains unconfigured by default.
