# Runtime config beats build-time env

Status: accepted, 2026-10-03

`index.html` loads `/config.js` before the bundle; it sets `window.BUNA_CONFIG` (empty by default). The
app reads it first, then build-time `VITE_*` env. A self-hoster builds once and overwrites `config.js`
with `{ convexUrl, convexSiteUrl }`, so one `dist/` serves any backend without a rebuild. Missing config
opens a calm Setup screen with the two values to set, never a crash. `vercel.json` serves `config.js`
with `Cache-Control: no-cache` so a changed value takes effect on the next load.
