# Free Hongguo data integration: source-code feasibility audit
Date: 2026-12-18

Goal: GitHub Pages + Cloudflare Workers free tier, no Docker, no NAS, no VPS, **no paid API**.

## Source code inspected

- [sunnysky123/hongguo-web](https://github.com/sunnysky123/hongguo-web): `server/src/service/client.js`, `server/src/core/pure-sign.js`, `server/src/core/thl-sign.js`, `server/src/core/device.js`, `server/src/util/http.js`, `server/src/service/app-source.js`, and `server/config/config.json`.
- [beilunyang/openhongguo](https://github.com/beilunyang/openhongguo): repository and SDK descriptions.
- Public third-party commercial API descriptions (excluded due to the no-charge requirement).

## Verified from upstream code

1. **No simple public unauthenticated REST metadata URL to paste into a Worker was found.** In `client.js`, the author documents that search and episode details use signed app requests. It reports that unsigned list requests can return HTTP 200 with an empty body, and says the original website data source is no longer a reliable fallback.
2. **Request signing is the major blocker, not merely fetching over HTTPS.** `pure-sign.js` depends on `thl-sign.js`, a generated ~306 KB JS bundle producing six app signature headers. The latter explicitly identifies its portable signing code as GPL-3.0-only despite the outer repository being MIT licensed. Reusing that file would require separate license analysis and obligations.
3. **The original server is Node-specific.** `client.js` uses Node `crypto` and `Buffer`; `pure-sign.js` requires the Node/OpenSSL `sm3` digest; `util/http.js` uses `http` and `https` request clients; `device.js` persists device identities in a local keystore. These behaviors require adaptation for Workers (Web Crypto/fetch, supported digests, durable state).
4. **Playback adds much more complexity.** `app-source.js` includes signed device registration, multiple upstream fallbacks and media encryption handling. This is not a browser-compatible MP4 URL supplied by an authorized streaming API. No right to redistribute or decrypt protected video has been established.
5. **The Go-based alternative is not a drop-in Worker module.** The openhongguo repository describes Go at its core with bindings generated from it; it also says the code is intended for learning/reference and restricts commercial use.

## What the free architecture can do today

| Feature | Free technical path | State |
|---|---|---|
| Worker and static website | Current project | Working (user-tested) |
| Demo metadata and public sample video | Current project | Working (user-tested) |
| Real metadata from official licensed JSON API | Generic `CATALOG_API_BASE_URL` adapter | Built but no verified free provider |
| Automatically query Hongguo's app endpoints | Requires permission, signing/runtime/licensing review | Not validated |
| Real playback on third-party website | Requires right to embed and a supported authorized player/source | Not validated |
| Link to publicly available official detail/player pages | Ordinary outbound links, subject to provider terms | Possible without copying streams |

## Decision

**Do not integrate the upstream app-signing bundle into this public Cloudflare Worker yet.** It would be premature to assert a free and permitted live service. An upstream repo's license grants code rights, not the right to access/redistribute protected platform media.

The remaining research question is whether Hongguo offers public, permitted webpage metadata or an officially documented no-charge API or embed mechanism. If none is available, a free third-party application can at most index metadata obtained with permission and link users to the official player.

No upstream content API was called, and no real Hongguo video was retrieved during this audit.
