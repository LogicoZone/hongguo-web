# Cloudflare signing compatibility smoke test

Date: 2026-12-18

The `/api/signing-test` Worker endpoint executes **offline** RFC 4231 HMAC-SHA256 fixtures, SHA256, and SM3 standard test vectors. It does not send requests to Hongguo.

Deploy through your existing GitHub → Cloudflare connection, then inspect:

```text
https://hongguo-web-api.shuchen-liu.workers.dev/api/signing-test
```

Expected: `passed: true` and each test's `passed: true`.

**Important:** These are *general-purpose crypto* tests, not Hongguo request-signing validation. `proprietaryHongguoSigning: "not-implemented"` is expected. The original signing module additionally requires proprietary protocol framing, device-specific values, and separate GPL-3.0-only code; no permission to use the private upstream API is established.

Recommended next steps:
1. Confirm the complete native and pure JS crypto fixtures pass on Workers.
2. Obtain permission/terms for upstream Hongguo API use and assess the signing library's GPL license.
3. If authorized, adapt the signing module in isolation behind offline fixture tests, with no app credentials exposed to the browser.
4. Before any real upstream requests, confirm rate limits and authorization. If no permission or documented public API exists, stop at a metadata index with outbound official links.

Existing demo browsing and playback remain unchanged.
