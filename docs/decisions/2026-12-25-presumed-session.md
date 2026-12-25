# Remembered screens draw before the session answers

**Status:** proposed, 25 Dec 2026, waiting for Ion's look.

## Context

On a repeat open the web app waited for the session check (about 0.2 to 0.5 s on a phone) before
it drew anything, though the device already held the screens it showed last time
(`backend/memory.ts`). The iPhone app draws its kept screens at once.

## Decision

When this device kept an account's screens and that account has not signed out here since, the
open is **presumed** signed in (`Session` loading with `presumed`, `auth-session.ts`), until the
session first answers:

- The route guard and the gate admit the room at once (`sessionState` in `session/rules.ts`).
- Remembered reads draw that account's answers (`memory.ts`); nothing new is kept until the
  session has answered.
- Convex holds every request until the first token (`expectAuth`, `runtime.ts`), so no read goes
  out unauthenticated and replaces what is drawn with an empty answer. Writes wait the same way.
- If the session had ended (signed out elsewhere, expired), the gate sends the person to sign-in,
  the kept screens are wiped (as at any sign-out), and Convex is let go with no token.

A return from Google or Apple and a stored-session handover still wait, as before.

## Consequences

- Opens are 0.1 to 0.3 s sooner on the phone profile, more on a slow network
  (numbers in the web-performance notes of 25 Dec).
- The avatar letter appears when the session answers, a moment after the screen.
- A session that ended elsewhere shows the last screens for a moment before sign-in.
