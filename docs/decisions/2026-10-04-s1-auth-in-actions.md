# Session actions reach the auth seam through a link, until actions carry it

- Date: 2026-10-04 (S1)
- Context: Plan 1.7 makes `sign_in`, `sign_out` and the claim's sign-in actions. The runner gives a
  handler a `BackendPort` (Convex) and no `AuthPort`, and signing in or out is better-auth's job.
  `src/actions/**` and `src/app/**` are not S1's to change.
- Decision: `src/domains/session/auth-link.ts` holds the runtime's `AuthPort` while a session screen
  or the `SessionGate` is mounted (`linkAuth(useBackend().auth)` in an effect; counted, so two holders
  of the same port do not unlink each other). Session handlers read it and, if nothing is linked,
  return `auth_unavailable` before anything is sent.
- Consequence: For the Lead or P0.3 to lift later: add `auth?: AuthPort` to `RunnerDeps` and
  `ActionContext` (`createAppRunner` passes `runtime.auth`), then the session handlers read
  `ctx.auth` and `auth-link.ts` goes. Tests link a fake auth (`fixtures/household/session.ts`).
