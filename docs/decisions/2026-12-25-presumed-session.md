# Remembered screens draw before the session answers

**Status:** proposed, 25 Dec 2026, waiting for review.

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

A return from Google or Apple, a stored-session handover and onboarding still wait, as before. A
session read the network keeps failing stays presumed and keeps asking, instead of signing the person
out and wiping their screens.

## Consequences

- Opens are 0.1 to 0.3 s sooner on the phone profile, more on a slow network
  (numbers in the web-performance notes of 25 Dec).
- The avatar letter and the sidebar name come from the person this device last showed (since 26 Dec
  2026; before, they appeared when the session answered).
- While presumed, Convex waits for the token: a public page opened on such a device (a shared
  Shopping list) waits for the session too, and a change asked for waits with it.
- A session that ended elsewhere shows the last screens for a moment before sign-in.
