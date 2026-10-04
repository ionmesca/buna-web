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
  (`ui/use-voice-scope.ts`). Learning whose page it is ends nothing, and a moment with no
  household answered changes nothing. Consent stays as it is: stored per device (plan 1.9).
- Also: every hang-up now stops the mic track before waiting for the server's close
  (`VoiceTransport.releaseMic`), so the browser's mic indicator goes off at once.
- Consequence: lift-later. Voice and Chat each keep a listener on the same signal; one shared scope
  helper should replace both once S8's ChatScope lands on release.
