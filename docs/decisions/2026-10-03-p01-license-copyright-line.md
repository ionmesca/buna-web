# The licence names the same copyright holder as the backend

- Date: 2026-10-03 (P0.1)
- Context: The repo is Apache-2.0, like the backend. The backend's `LICENSE` names its owner in the
  copyright line; this repo's leak-scan refuses the owner's family names anywhere.
- Decision: `LICENSE` is a copy of the backend's file, so both repos name one copyright holder.
  leak-scan exempts `LICENSE` (and `bun.lock`, whose base64 hashes spell short words by chance) from the
  name rule only; every other rule still applies to them.
- Consequence: No other file may carry the owner's name. If the owner prefers another copyright line,
  change both repos together.
