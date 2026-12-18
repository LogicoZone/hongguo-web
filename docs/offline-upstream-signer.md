# Offline Hongguo signer compatibility experiment

The GitHub Actions workflow **Offline Upstream Signer Compatibility** downloads a pinned upstream signer into a temporary CI directory and tests it with synthetic inputs. This is a development test, not part of the production Worker or GitHub Pages site.

- Upstream source: https://github.com/sunnysky123/hongguo-web/blob/35dd1efdeca15aeb898e392d275bb17528844ee4/server/src/core/thl-sign.js
- Pinned upstream revision: `35dd1efdeca15aeb898e392d275bb17528844ee4`
- Upstream file marks the portable signing implementation **GPL-3.0-only**. Copying or distributing that module in production will require license compliance, legal review as appropriate, and preservation of notices.
- The workflow makes **no Hongguo API requests** and uses a fictional `example.invalid` URL and synthetic device ID.
- It checks whether six nonempty header values are generated on GET and POST fixtures. These are *smoke tests*, **not verified golden vectors** against an authorized server.
- It performs a Wrangler **dry run** with `nodejs_compat` to evaluate bundling, and does **not deploy** the signer to Cloudflare.
- No signatures, session keys, or credentials are written to the repository.

## Run

Go to GitHub Actions → **Offline Upstream Signer Compatibility** → **Run workflow** → main. Inspect the steps and failure messages. Automatic runs may also occur for workflow/test changes.

## Pass/fail interpretation

- If the Node offline signer smoke test fails, inspect the thrown error. The bundled file may require additional Node-specific shims or have assumptions not satisfied by synthetic fixtures.
- If Wrangler dry run fails, review unsupported imports / dynamic requires, and whether isolated adapters can resolve them.
- If both pass, this proves only local execution and bundling. It does not establish licensing rights or permission to call Hongguo's internal APIs.
- In all cases the demo website should continue working. Do not enable third-party signing in production without permission and tested safeguards.
