# A self-hosted backend built from the demo rules

Status: accepted, 2026-12-25 (owner). Amends the consequence in ADR 0015.

ADR 0015 keeps Buna's backend private, so nobody can run their own Buna today. Open-source users expect
to, and an app that only talks to one company's backend is open in name only. Opening the real backend
is not wanted: it holds the importer, Buna's most valuable part, and a stripped copy would mean
maintaining two backends.

Decision: offer a self-hosted backend (`self-host/`) that hosts the web app's own demo rules
(`src/backend/fake/handlers`) as Convex functions, with Better Auth email and password, accounts made
only by the owner's claim link and invites, and no assistant, voice or import. People's own agents add
recipes through admin-only functions (`self-host/AGENTS-RECIPES.md`). Buna's real backend stays private
and unchanged; app.heybuna.com is not affected.

The web app is served by the same Convex deployment (`@convex-dev/static-hosting`), so installing needs no
second host; a separate one stays possible with `--site-url`.

Consequences: the demo rules become production code for self-hosters, so they get the same care (input
checks, no guessable secrets). One Buna serves one household, and only
its members can read or change anything. The app hides the assistant and its setup screens (ADR 0011)
when the backend is self-hosted and says it has none. Rejected: a second, hand-written backend
(two sets of rules to keep in step), opening the real backend (publishes the importer), and a backend on
Supabase, Sheets or Notion (no live updates, a second adapter in the app).
