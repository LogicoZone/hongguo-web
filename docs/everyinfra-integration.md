# Optional EveryInfra Hongguo metadata adapter

Status: **implemented in source, not activated or live-tested** (2026-12-18).
EveryInfra is a third-party, metered data service, **not** a free official Hongguo API. Cloudflare/GitHub hosting can remain free, but API calls cost money. Do not activate on a publicly accessible Worker without mitigating abuse, protecting credentials, and agreeing to the provider's terms.

Sources:
- https://everyinfra.com/hongguo-api
- https://everyinfra.com/hongguo-api/search
- https://everyinfra.com/hongguo-api/toplist
- https://everyinfra.com/hongguo-api/series_detail

## API mapping (source code implemented)

| Your Worker route | EveryInfra action | Provider cost at time of research |
|---|---|---|
| GET /api/dramas | toplist (hot) | approximately $0.008 per call |
| GET /api/search?q=term | search (keyword) | approximately $0.016 per call |
| GET /api/dramas/{numeric-id} | series_detail (url=id) | approximately $0.0016 per call |
| GET /api/dramas/{numeric-id}/episodes/{n} | disabled | no playback integration |

Provider requests use POST https://api.everyinfra.com/api/v1/social with JSON `{platform:"hongguo",action,params}`. The response data is in `results`. The Worker converts its fields into the existing frontend contract.

**No account, API key, billable calls, or live integration were created/tested.** Provider docs are the source of the response model. Some metadata may require rights/terms review for redistribution, and this provider does not supply video streaming rights.

## Configuration (DO NOT enable until you've reviewed costs)

In Cloudflare Workers dashboard for `hongguo-web-api` -> Settings -> Variables and Secrets:

- Secret `EVERYINFRA_API_KEY` = your own key
- Variable `HONGGUO_PROVIDER` = `everyinfra`

Both must be set to enable. Without them, existing **three demo dramas and sample-video playback continue working**.

**Security caveat:** enabling this in its current form exposes a public billable API through the Worker's unauthenticated endpoints, which can incur unbounded charges. Implement request authentication, provider spend cap/budget controls, and/or rate limiting **before activation**. Merely setting both variables on a public Worker is **not recommended**.

After enablement, /api/source reports `everyinfraConfigured:true`; /api/dramas returns real metadata if the provider is available and returns the documented schema. Playback stays intentionally unavailable. Avoid logging or exposing secrets.

## Independent deployment checks

Run `GET /api/source` after the GitHub-connected deployment. Expected until configured: `everyinfraConfigured:false` and `mode:"demo"`.

Tests still needed: authenticated provider response, top list and search structure, numeric drama ID detail, browser CORS, quotas, caching, provider terms, and video rights. Do not claim real content works until the tests are successful.
