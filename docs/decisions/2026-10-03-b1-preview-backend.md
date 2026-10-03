# The preview backend: its own project, no shared keys copied by an agent

- Date: 2026-10-03 (B1)
- Context: The web preview needs a backend that is neither production nor the shared dev deployment,
  and model keys are secrets an overnight agent session must not handle on its own say-so.
- Decision: The preview is the dev deployment of the separate `buna-web-preview` project, touched only
  through `scripts/backend-preview.sh` (the guard). Its env: `BUNA_EDITION=self_host`,
  `BUNA_INAPP_AGENT=1`, `BUNA_AGENT_UNMETERED=1`, `BUNA_VOICE_ENGINE=live`, `BUNA_VOICE_S2S=1`,
  `BUNA_SCHEDULED_AGENT_WORK=off`, a generated `BETTER_AUTH_SECRET`, and `SITE_URL`, `BUNA_APP_URL`
  and `BUNA_WEB_ORIGINS` on `http://localhost:5173` until the stable preview origin is known.
  `scripts/preview-keys.sh` copies the shared OpenRouter and OpenAI keys (and Tavily with
  `--web-search`) from the dev deployment without printing them. It was written, not run.
- Consequence: Until the owner runs `scripts/preview-keys.sh`, Chat and voice on the preview show
  their "not set up" states. Before the hosted preview is used, set `SITE_URL`, `BUNA_APP_URL` and
  `BUNA_WEB_ORIGINS` to its origin with `backend-preview.sh env-set`.
