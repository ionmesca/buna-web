# The preview backend: its own project; model keys arrive on stdin

- Date: 2026-10-03 (B1; key copying revised after the B1 review the same night)
- Context: The web preview needs a backend that is neither production nor the shared dev deployment,
  and model keys are secrets this repo must never read from a deployment its guard refuses.
- Decision: The preview is the dev deployment of the separate `buna-web-preview` project, touched only
  through `scripts/backend-preview.sh` (the guard). Its env: `BUNA_EDITION=self_host`,
  `BUNA_INAPP_AGENT=1`, `BUNA_AGENT_UNMETERED=1`, `BUNA_VOICE_ENGINE=live`, `BUNA_VOICE_S2S=1`,
  `BUNA_SCHEDULED_AGENT_WORK=off`, a generated `BETTER_AUTH_SECRET`, and `SITE_URL`, `BUNA_APP_URL`
  and `BUNA_WEB_ORIGINS` on `http://localhost:5173` until the stable preview origin is known.
- Model keys: `scripts/preview-keys.sh NAME` takes one key (`OPENROUTER_API_KEY`, `OPENAI_API_KEY`
  or `TAVILY_API_KEY`) on stdin and writes it through `backend-preview.sh env-set-secret`, which
  hands it to the Convex CLI on stdin too, so it is never printed and never in an argument list. The
  script reads no deployment. To copy a key without seeing it:
  - from the clipboard: `pbpaste | scripts/preview-keys.sh OPENROUTER_API_KEY`
  - from a password manager: `op read 'op://<vault>/<item>/credential' | scripts/preview-keys.sh OPENAI_API_KEY`
  - from a deployment you run, in your own backend checkout:
    `(cd <backend checkout> && bunx convex env get OPENAI_API_KEY) | scripts/preview-keys.sh OPENAI_API_KEY`
  - typed: `scripts/preview-keys.sh TAVILY_API_KEY`, then paste (input hidden).
- History: the keys on the preview today were set on the night of 2026-10-03 by the Lead with the
  first version of the script, which read them from the shared dev deployment. The review flagged
  that read; it is gone.
- Consequence: A preview without keys shows Chat and voice in their "not set up" states. Before the
  hosted preview is used, set `SITE_URL`, `BUNA_APP_URL` and `BUNA_WEB_ORIGINS` to its origin with
  `backend-preview.sh env-set`.
