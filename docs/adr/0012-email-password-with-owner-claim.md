# Email and password, with a one-time owner claim

Status: accepted, 2026-10-03

Sign-in on the web is better-auth email and password; public sign-up stays off. The first person claims
the install with a single-use, hashed, expiring token minted from the CLI. The claim is a singleton state
machine (reserve, sign up, finalize), idempotent per attempt, because signing up cannot share a
transaction with the writes around it; minting a new token kills every earlier one. The claimer becomes
the instance owner, which is separate from any household's owner. Everyone else joins by an invite link,
and a password sign-up joins only the household whose invite token it presented: an unverified email
never auto-accepts other invites addressed to it.
