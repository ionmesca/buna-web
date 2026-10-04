# Backend switches the web needs, all additive

- Date: 2026-10-03 (B1)
- Context: The web app talks to the same Convex backend as the native app. The 101 native function
  names and shapes must not change.
- Decision: Four env switches, each off or unchanged when unset. `BUNA_WEB_ORIGINS` (comma list)
  adds browser origins to Better Auth's trusted origins and to CORS on the chat stream, voice and
  attachment routes; other origins get no CORS headers. `BUNA_SCHEDULED_AGENT_WORK=off` stops the
  scheduled planning and nightly reflection crons (local lanes and the preview). `BUNA_APP_URL` sets
  the origin of links the backend writes (otherwise heybuna.com). `BUNA_EDITION=self_host` turns on
  password invites. The live voice call gets a server watchdog: a call with no usage report for 45
  seconds is ended as `connection_lost` at its last report, so a closed tab is never billed.
- Consequence: The preview Convex project lives in team `buna` (the team was renamed; older comments
  in the backend still carry the previous slug), project `buna-web-preview`.
