# A fresh instance is claimed once, through a one-time token

- Date: 2026-10-03 (B1)
- Context: A self-hosted Buna (and the web preview) starts with no accounts and public sign-up closed.
  Someone has to become its first account without opening sign-up to everyone.
- Decision: The operator mints a token from the CLI (`bunx convex run selfHost:mintOwnerClaim '{}'`),
  opens `/claim?token=…`, and `selfHost:claimOwner` makes the first password account. The claim is a
  singleton state machine (`open`, `reserved` with a 2-minute lease per attempt, `claimed`). The
  claimer becomes the INSTANCE owner (`instanceClaim.claimedByUserId`), which is not the same thing
  as any household's owner; instance-only reads (`selfHost:setupStatus`) check it. Only the token's
  sha256 is stored. After the claim the hash stays on the row so a resent submit (lost response) gets
  the same success; minting is refused from then on, so no later token can exist. A crashed attempt
  resumes with its own attempt id. A stale lease is taken over with no guessing about whose account
  is whose: an attempt that lost its lease keeps a plain, non-owner account it can sign in to.
  Nothing deletes an account anyone could use; only a half-made one (user written, no credential,
  so no session was ever issued) is discarded, a minute later.
- Consequence: `selfHost:instanceStatus` (public) answers `claimed`, `isInstanceOwner` and the
  edition. Until the claim page exists (S1), e2e global setup claims through the API. Every result is
  a code plus a sentence-case message; nothing throws, so rate-limit spends commit.
