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
  two people presenting one link cannot both make accounts. If the invite dies while the account is
  being made (revoked, used, lease lost), the account is kept and nothing joins: the answer is
  `account_made_invite_unavailable` ("Your account is ready, but this invite can no longer be used").
  Only a half-made password account with no way to sign in is ever discarded; the next try clears
  it. An address an owner claim has reserved cannot be taken through an invite meanwhile.
- Consequence: The web `/join` page sends one `attemptId` per submit and reuses it on retry, and
  shows `account_made_invite_unavailable` with a sign-in link. A stale lease is taken over without
  touching the earlier attempt's account; that person simply did not join.
