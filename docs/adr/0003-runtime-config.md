# Runtime config beats build-time env

Status: accepted, 2026-10-03

`index.html` loads `/config.js` before the bundle; it sets `window.BUNA_CONFIG` with `appUrl`
defaulting to the page origin. It preserves any values already set on that object, including an
explicit `appUrl` override. Backend URLs have no shipped runtime defaults. The app reads runtime
config first, then build-time `VITE_*` env. A self-hoster builds once and overwrites `config.js`
with `{ convexUrl, convexSiteUrl }`, so one `dist/` serves any backend without a rebuild. Missing config
opens a calm Setup screen with the two values to set, never a crash. `vercel.json` serves `config.js`
with `Cache-Control: no-cache` so a changed value takes effect on the next load.

Updated 2026-10-04 for the hosted app migration: agent links trust the current page origin as well as
configured `appUrl` origins, so an install does not need a hard-coded app host to keep its links inside
the app. Runtime configuration still selects the backend independently of the app origin.
