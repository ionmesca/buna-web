# A self-hosted backend built from the demo rules

Status: proposed, 2026-12-24. Waits for the owner. Would amend the consequence in ADR 0015.

ADR 0015 keeps Buna's backend private, so nobody can run their own Buna today. Open-source users expect
to, and an app that only talks to one company's backend is open in name only. Opening the real backend
is not wanted: it holds the importer, Buna's most valuable part, and a stripped copy would mean
maintaining two backends.

Decision: offer a self-hosted backend (`self-host/`) that hosts the web app's own demo rules
(`src/backend/fake/handlers`) as Convex functions, with Better Auth email and password, accounts made
only by the owner's claim link and invites, and no assistant, voice or import. People's own agents add
recipes through admin-only functions (`self-host/AGENTS-RECIPES.md`). Buna's real backend stays private
and unchanged; app.heybuna.com is not affected.

Consequences: the demo rules become production code for self-hosters, so they get the same care (input
checks, no guessable secrets). One Buna serves one household. The "This Buna" setup screens for model
keys (ADR 0011) don't apply to it and want a switch in the app. Rejected: a second, hand-written backend
(two sets of rules to keep in step), opening the real backend (publishes the importer), and a backend on
Supabase, Sheets or Notion (no live updates, a second adapter in the app).
