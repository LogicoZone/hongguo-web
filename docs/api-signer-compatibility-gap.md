# Real API feasibility: why the Go SDK succeeds but the Workers port does not

**Evidence (2026-12-18):** `openhongguo` v0.4.1 makes successful anonymous searches from GitHub Actions (5–6 results). The experimental Worker reaches the same host but obtains HTTP 200 with `Content-Type: application/json` and **zero response bytes**. This is not a JSON-decoder issue; the server has not delivered a usable response.

## Critical incompatibility discovered by source comparison

The successful Go SDK implementation and our JavaScript client are **not protocol-equivalent**. Relevant upstream files from `beilunyang/openhongguo`:

- `internal/protocol/request.go` — `DeviceQueryPairs` and `SignedSearchPairsFor` preserve order of ~30 device parameters and add `iid`, `cdid`, `openudid`, app-version fields, `tab_type=11`, `bookstore_tab=16`, `bookshelf_search_plan=4`, `user_is_login=0`, and more. Our `buildSearch` has only a small subset and a different ordering.
- `internal/protocol/app.go` — SDK app version `7.3.9.32` / `73932`; our client uses `7.2.2.32` / `72232`.
- `internal/protocol/sign/request.go` — SDK implements a **v5** signing scheme, appends `ts` and `_rticket` after ordered pairs, and creates its own `x-gorgon`, `x-helios`, `x-medusa`, etc. The vendored `thl-sign.cjs` is a **different upstream implementation**; passing its offline tests does not imply wire-level parity with Go v5.
- `sdk/client.go` — SDK registers and reuses an anonymous device profile, including `InstallID` and cookies; our Worker currently forwards only `DeviceID`, and so does **not** recreate the working HTTP client.
- `internal/protocol/sign/request.go` — Go includes additional signed-request headers (`x-ss-req-ticket`, `x-tt-request-tag`, `sdk-version`, `passport-sdk-version`, etc.) that our Workers client does not reproduce.

## Implication

Do **not** interpret HTTP 200 / empty body as proof of a correct signed request. Blindly changing JSON parsing, retry counts or HTML scraping will not resolve these upstream compatibility gaps.

**Go SDK success demonstrates only that the unofficial SDK can perform this anonymous search from GitHub Actions.** It is not an official developer API or permission to republish data or video. An empty response may also represent a service-side soft denial; do not automatically rotate devices, cycle signing variants or retry aggressively.

## Proposed decision gate

1. Obtain explicit permission for the intended automated access, republication, and any video streaming use. If unavailable, do not enable a public API relay.
2. For authorized testing, compare exact request components against SDK v5 (ordered query keys, device-install data, headers, and signing generation), using fixtures without logging secrets.
3. Only after one **authorized** single-shot metadata search succeeds from the actual Cloudflare Workers runtime should the frontend or persistent routes be enabled.
4. If direct Workers compatibility cannot be achieved without a separate runtime, consider an approved JSON provider/server-hosted SDK rather than pretending the Go SDK is drop-in compatible with Workers.

The one-shot live workflow should be manually initiated, not triggered automatically by experimental commits.
