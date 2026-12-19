# Browser Go WASM metadata research

This compatibility lab pins the upstream openhongguo Go model package at commit
`cac5dbc0e1150c0f93e309d8de68bb483f50f499` (Apache-2.0 upstream).
It tests model normalization in Chromium using synthetic data, with no Node
server or Cloudflare Worker. It does not run the upstream client, register a
device, sign private API requests, obtain protected media, or enable playback.

The GitHub Actions workflow builds the bridge with Go 1.23.12 and uses the matching
`wasm_exec.js` runtime, checking both Go runtime file layouts. It tests the
browser result and uploads the static lab as an artifact. This is not a live
catalog or a production deployment.

A successful result establishes that upstream metadata types can be reused
client-side. Any actual data integration still requires an authorized source
that allows browser access and CORS; secret-bearing requests belong in the
Worker. No secret should be embedded in static assets.

## Authorized protected playback boundary

`playback/license_provider.go` contains a Go interface for authorized DRM license acquisition. The dispatcher returns native playback for clear media, browser DRM/license-required for protected authorized media, and unavailable for denied or unknown protection. The placeholder returns an explicit configuration error. Implement the provider only against a service approved for licensing the media, using the browser-generated opaque challenge and opaque license response. No raw key hook, private upstream resolver or production playback integration is included. Run `go test ./playback` for the synthetic unit tests.

The routing and license request boundary now accept the original upstream `*model.Playback` type from `github.com/beilunyang/openhongguo/sdk/model`; no duplicate playback model is defined. Authorization is a separate prerequisite. For the browser license adapter, only the episode identifier, negotiated key system, and opaque CDM challenge are forwarded. The full private model and raw content keys are not passed to the provider. The SDK client is not integrated.
