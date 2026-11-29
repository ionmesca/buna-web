# Reconnecting after a return: no pill for the socket the phone closed while the app slept

- Date: 2026-11-29 (Speed)
- Context: "Reconnecting…" showed on most returns to the installed app on a phone. A phone closes
  the socket of an app it puts to sleep. On return, the Convex client (1.46) waits out a backoff of
  0.5 to 1.5 s before it dials again, then needs the handshake. If the sign-in token ran out while
  the app slept, the backend rejects it, and the client hangs up again, fetches a fresh token and
  dials a third time. Each of those outlasts the 1.2 s grace the pill borrowed from native, so the
  pill flashed once or twice over a screen that was about to refresh anyway. The connection itself
  was healthy: an anonymous socket to production held for 40 s without a drop.
- Decision: `observeConnection` (src/backend/connection.ts) watches the page's visibility. A drop
  while the page is hidden is not shown: nobody is looking. After the page comes back into view,
  the socket has `RETURN_GRACE_MS` (5 s) to come back before the pill shows, the way a cold open
  gets its first connect without one. Any other drop keeps the 1.2 s grace. Screens keep their
  content through all of it, as before.
- Not done: dialling again at once on return. The Convex client has no public call for it (only
  its own `online` listener does that), and faking an `online` event would be a hack.
- Departures from native: native's `ConnectionMonitor` has the single 1.2 s grace. iOS also closes
  the socket of a suspended app, so the iPhone app may flash its banner on return too. Native
  should get the same return window if it does.
- Consequence: returning to the app shows the last screen and refreshes it in place, with no pill
  unless the socket is still down 5 s after the return. Tests: `src/backend/connection.test.ts`.
