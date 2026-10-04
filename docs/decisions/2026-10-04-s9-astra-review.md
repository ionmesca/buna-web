# What the S9 code review found, and what changed

- Date: 2026-10-04 (S9)
- Context: gpt-6-astra reviewed `git diff release/web-v1...HEAD` read-only, pinned to 9ae41d4.
  It found one P1 and five P2s, each reproduced. None was declined.
- Decision:
  1. P1, a bill carried into the next call: `unload()` (pagehide) left usage seconds and
     delegations on the controller, so a page restored from the back/forward cache billed its
     next call with the old seconds. `unload()` now clears every per-call field and the
     conversation, as `end()` does.
  2. P2, a late microphone grant: a call ended while the permission prompt was open kept the
     granted track live. `openMic()` now stops a stream that arrives after `close()`.
  3. P2, StrictMode: mount, cleanup and mount left no controller. `bindVoice` takes an abort
     signal and always settles after a turn, so the cancelled first binding builds nothing.
  4. P2, stale facts: a fresh call flushed facts queued for the last one. `start()` now makes a
     new feed relay, as native does; only a reconnect keeps it.
  5. P2, Chat lost the background note: in Chat the capsule now shows the note (without the
     "Open chat" door), since the pill leaves with the call. Reply and failures stay with the pill.
  6. P2, unannounced failures: VoiceHost keeps one status line (`role="status"`) that carries a
     failure or the note. The reply is not announced: it plays aloud and the thread keeps it.
- Consequence: each fix has a test that fails without it (controller unit tests, a loopback
  transport test, VoiceHost browser tests under StrictMode and in Chat). S8: the capsule may now
  appear in Chat with the one-line note; it sits where it sits off Chat, above the bar on a phone.
