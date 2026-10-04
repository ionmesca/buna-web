# Session reads instance status itself

- Date: 2026-10-04 (S1)
- Context: `useInstanceStatus()` belongs to the household domain (S10) and is a loading stub until
  S10 lands; the claim and sign-in pages need `selfHost:instanceStatus` now (claimed already?
  self-host or cloud?).
- Decision: Session reads `selfHost:instanceStatus` in its own `data.ts` and does not export it.
  Both reads share one Convex subscription.
- Consequence: When S10's hook is real, session can switch to it in one line.
