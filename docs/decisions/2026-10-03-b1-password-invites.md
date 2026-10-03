# Password invites are self-host only and accept exactly the presented invite

- Date: 2026-10-03 (B1)
- Context: A self-hosted instance has no Apple or Google sign-in by default, so invited people need a
  password account. Typing an address proves nothing about owning it.
- Decision: `selfHost:acceptInviteWithPassword` works only when `BUNA_EDITION=self_host`; the cloud
  edition answers `password_invites_disabled`. It joins the household of the presented token only.
  Password accounts carry `users.emailUnverified`, and such accounts never auto-join other invites
  addressed to that email and are never offered them. An existing address answers `email_in_use`
  (sign in, then open the invite), checked before sign-up because Better Auth answers a duplicate
  sign-up with a decoy success. Each invite holds a 2-minute lease per attempt (`inviteSignups`), so
  two people presenting one link cannot both make accounts. An account is discarded only when it is
  this same call's own fresh account (the invite was revoked or the lease lost meanwhile) or has no
  way to sign in at all; never the instance owner, never one in any household but its own, never one
  older than ten minutes, checked in the same transaction that starts the deletion.
- Consequence: The web `/join` page sends one `attemptId` per submit and reuses it on retry. A stale
  lease is taken over without touching the earlier attempt's usable account; that person simply did
  not join and can sign in and accept from the signed-in path.
