# A call ends when its person or household changes

- Date: 2026-10-04 (S9, from the whole-app privacy review; Lead ruling)
- Context: a call still running across a sign-out, another person's sign-in or a household switch
  kept talking to the old household's agent. Chat drops words from a call begun elsewhere (S8),
  but the call itself is voice's.
- Decision: a call belongs to one person in their current household (`src/domains/voice/scope.ts`).
  The moment that changes, the call ends as hanging up does: the mic is released at once, the
  session is closed and billed (`user_stop`), and the feed watch and delegations are dropped. It
  ends quietly: no note, no error, nothing in the capsule. Nothing it heard goes into the next
  scope: no words handed back to the chat draft, no reply, no late result spoken, and an
  unanswered consent question is withdrawn. The signal is Chat's: a page-level auth listener (a
  sign-out may unmount the host first) plus the current household id, read in VoiceHost
  (`ui/use-voice-scope.ts`). Learning whose page it is ends nothing. The person counts as soon as
  the session knows them, so another person ends a call even while the household loads; a
  household not known yet (loading, or none answered for a moment after sign-in) keeps the one
  known before. Consent stays as it is: stored per device (plan 1.9), and an unanswered consent
  question is withdrawn when the scope changes or the host unmounts.
- Also: every hang-up now stops the mic track before waiting for the server's close
  (`VoiceTransport.releaseMic`), so the browser's mic indicator goes off at once.
- Review (gpt-6-astra, one pass at 267efa3): two P1s and a P2. Fixed: the person is tracked while
  the household loads (P1); the tests now hold an admitted request across the switch, start a
  new call in the new household and deliver the old result to it, and unmount the host on
  sign-out as the app does (P2). Declined, P1 "the final bill uses the changed scope": after a
  switch or a sign-out the page can no longer authorise a report on the old row (the backend's
  ownership check is the caller's current household), and no web change can, short of holding
  the old credentials, which this rule exists to stop. The call itself does end at OpenAI
  (`session.close` on the channel, then the peer closes). The phone's report is telemetry, not
  the meter: the server meters wall clock and closes rows a phone abandoned
  (buna-agent `agent/live.ts`, metering section). The refused report fails quietly.
- Consequence: lift-later. Voice and Chat each keep a listener on the same signal; one shared scope
  helper should replace both once S8's ChatScope lands on release.
