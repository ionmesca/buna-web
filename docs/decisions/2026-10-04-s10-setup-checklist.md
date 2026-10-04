# The self-host setup checklist: five rows, status only, email skip per device

- Date: 2026-10-04 (S10)
- Context: The web prototype's "Set up this Buna" has five rows (you own it; Ask Buna and planning;
  voice; email, optional with Skip; invite your household) and key forms that save and test keys
  in the browser. ADR 0011 makes keys status-only: the browser sees whether a key is set on the
  server, never a key, prefix or masked value, and Convex env cannot be written from a function.
- Decision: The checklist keeps the five rows, from `selfHost:setupStatus` booleans: the agent key
  (`OPENROUTER_API_KEY` or `OPENAI_API_KEY` on the backend), voice (`OPENAI_API_KEY`), email
  (`RESEND_API_KEY`, or skipped), invites (any invite the instance owner made). Web search
  (`TAVILY_API_KEY`) is an optional key card, not a row. Each key card shows "Set on the server" or
  "Not set" with a copyable `npx convex env set NAME <your key>` command, never a key field.
  "Skip" on the email row and hiding the card on Plan are remembered per device (localStorage);
  there is no backend field for them tonight.
- Consequence: A second device of the same owner shows the email row and the Plan card again until
  skipped or hidden there. "Save and test" and "Replace/Remove" from the prototype are not built.

## Email needs three server settings, and the backend reports one

- Date: 2026-10-04 (S10)
- Context: The backend sends mail only with `RESEND_API_KEY`, `RESEND_FROM` (the verified sender)
  and `RESEND_LIVE=true` (test mode otherwise accepts only Resend's test addresses).
  `selfHost:setupStatus` reports `emailKeySet` from the key alone.
- Decision: The Email card shows all three commands in order, each with why. Its status pill, and
  the checklist's email row, still follow the key only.
- Consequence: An owner who sets only the key sees "Set on the server" while mail still fails.
  Backend follow-up (not S10's): report the sender and live switch in `setupStatus`, then the card
  can say which step is missing.

## In Settings, a finished checklist stays a checklist

- Date: 2026-10-04 (S10)
- Context: On Plan the card disappears once every row is done. In Settings › Setup a one-line
  "all set" told the owner to look in Settings, where they already were.
- Decision: Settings › Setup keeps the card when everything is done, titled "This Buna is set up",
  every row showing what was done. Plan still drops it.
- Consequence: `SetupCard placement="settings"` never returns a one-line state.
