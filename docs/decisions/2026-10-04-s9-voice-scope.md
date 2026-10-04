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
  the session knows them, so another person ends a call even while the household loads. A
  household still loading, or none answered before the backend names the person (the moment after
  sign-in), keeps the one known before; a none the backend confirms is a change and ends the
  call, which matters where the gate keeps the frame for a person with none (/settings/account).
  "Confirmed" is the session gate's own rule, `membershipFrom` (exported from
  `@/domains/session` for this, in its own commit), read in voice's `data.ts`, as Chat reads it. Consent stays as it is: stored per
  device (plan 1.9), and an unanswered consent question is withdrawn when the scope changes or
  the host unmounts.
- Also: every hang-up now stops the mic track before waiting for the server's close
  (`VoiceTransport.releaseMic`), so the browser's mic indicator goes off at once.
- Review (gpt-6-astra, one pass at 267efa3): two P1s and a P2. Fixed: the person is tracked while
  the household loads (P1); the tests now hold an admitted request across the switch, start a
  new call in the new household and deliver the old result to it, and unmount the host on
  sign-out as the app does (P2). Declined for the preview, P1 "the final bill uses the changed
  scope": the report goes as the caller's current household, so after a switch the old row
  refuses it. A person who switched household could still report on the old one (the contract
  takes a householdId, and the backend lets the same person name another household they still
  belong to, convex/householdAuth.ts); after a sign-out or a person change nothing on the page
  can. The call itself does end at OpenAI (`session.close` on the channel, then the peer
  closes). The phone's report is telemetry, not the meter: the server meters wall clock and
  closes rows a phone abandoned (agent/live.ts, metering section). The refused report fails
  quietly.
- Second review (gpt-6-astra on ecbc57a): P1, a confirmed "no household" read as loading, so a
  call on /settings/account outlived the person's last membership. Fixed as above, with a browser
  test that keeps the host mounted while the household goes from one to a confirmed none. Third
  review (on the fix): no P0 to P2, MERGE; its P3 (the reads belong in voice's data.ts) is done.
- Whole-release review (P2): a Talk pressed in one household while its code still loads must not
  start in the next. The action notes the scope when it is pressed (when the runner asks for its
  code, `actions/scope-changes.ts`, up front with the metadata) and the handler ends the run as
  the runner's own cancelled run does (`cancelled`, nothing sent, no acknowledgement) if the
  scope has changed since. The runner's abort-after-load check needs a signal from the caller,
  and Talk's callers outside voice (the + long-press, Chat's Ask field, the palette) pass none,
  so the check sits in the action's own load instead. A press made before voice knew whose page
  it was (its host still loading) cannot see a switch made before the host mounts, so it is
  answered as voice still loading ("Voice is still loading. Try again in a moment."), as a press
  before the room binds already was (review of the fix, P2). The same holds whenever the page
  knows the person but their household is not answering: before its first answer, or a known one
  gone quiet. A switch can land unseen then, and the backend picks the household when a call
  starts (a rebuild of a dropped call included), so: `startVoice` (every new start, the consent
  sheet's Start included) answers "still loading"; an open consent question closes; and a start
  request already on its way (a first start past the microphone, or a rebuild) waits for the
  household, up to the start timeout per attempt. If another household or person answers, the
  call ends quietly as any scope change does; if the same one answers, it goes ahead. More
  states hold starts back the same way (an open consent sheet stays open offline; its Start is a
  known limit below). Offline, read from the socket itself rather than the "reconnecting" flag, which
  waits out a grace period: the start request travels over the backend connection, and one sent
  offline would wait in the client's queue and land in whichever household is current when the
  connection returns. A write from this tab still on its way, at the moment the request leaves:
  joining, leaving or switching a household moves it on the backend, and a start sent behind such
  a write lands after it; the client counts a mutation until its effects are in the reads, so
  once none is on its way, the household it moved is there to compare (the cached household is
  read directly, a render ahead of the screen). And, for Talk itself, Settings' Make default:
  it moves the Default flag at once (its optimistic update), so a single Default flag naming
  another household than voice's answers "still loading" before the microphone is asked for
  (the backend flags only a stored default, which is the household it serves). Leaving the page stops a waiting start, or a rebuild between attempts,
  for good and lets go of its microphone (neither has a session row to bill). A live call carries
  on. A press from before the quiet ends quietly if its code arrives during it, and proceeds if
  the same household answers again first (second to ninth reviews of the fix, P2). The household
  known before still decides whether the scope changed; it no longer makes Talk ready. A person
  change still counts at once.
- Known limits (Lead ruling 2026-10-04: the review loop stops at round 10, which said MERGE;
  these are not fixed now). The backend picks the household itself at start (the default
  membership, else the first, read when the start lands; no household comes from the client),
  so a call never starts in a household the person no longer belongs to, but it can start in
  another of theirs:
  - Another device or tab switches household while a start request is on its way, or in the
    moment after a reconnect before this tab's household read refreshes: the call starts there
    and ends as soon as this tab hears of the new household.
  - Talk starts cleanly, then a household write from this tab lands on the backend before the
    start action reads the memberships: same outcome, same end.
  - Consent sheet open, the connection drops, Start talking: consent is saved and the sheet
    closes, but nothing starts and nothing says why. (A quiet household closes the sheet itself.)
  - A start waits up to the start timeout (8 s per attempt) for this tab's writes to land, the
    connection to return or the household to answer; past that, a first start shows the generic
    error and a dropped call's rebuild counts as a failed attempt.
  Closing the first two needs the start request to name its household and the backend to refuse
  a mismatch.
- Consequence: lift-later. Voice and Chat each keep a listener on the same signal; one shared scope
  helper should replace both, now that S8's ChatScope is on release (2eb1df3).
