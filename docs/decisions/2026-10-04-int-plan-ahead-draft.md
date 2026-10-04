# The Plan's asks open Ask with "Plan the next few days" typed in

- Date: 2026-10-04 (INT wiring)
- Context: Native's plus menu "Plan ahead" opens Chat with "Plan the next few days" typed in
  (AppTabView `askBuna(draft:)`), while its empty-state link "Let's plan your week" opens Chat
  empty. The web had no way to prefill Ask: the draft stays inside the Chat chunk
  (2026-10-04-s8-draft-out-of-interface.md), and S3 left "Let's plan your week" opening Ask empty.
- Decision: The shell's `open_ask` takes an optional `draft` (at most 2,000 characters). It replaces
  what was typed in the shared Ask draft, opens Ask, and never sends; `draft` with `open: false` is
  refused. Chat's interface gains `seedAskDraft(text)` for it. Every Plan door that asks the agent
  to plan (the empty-state "Let's plan your week", the grid's "Plan ahead" and its "Ask your agent")
  runs `open_ask { open: true, draft: "Plan the next few days" }` through the runner. Departure from
  native: the empty-state link prefills too, because an empty field after "Let's plan your week"
  asks the person to say again what they just said.
- Consequence: Supersedes the "Let's plan your week runs open_ask (Ask opens, no draft)" line of
  2026-10-04-s3-plan-screen-shape.md. `PlanScreenProps.askAgent` is no longer read; the route
  (src/routes/plan.tsx) can drop it. Still open: native's "+" tile "Plan ahead" (sparkles) is not
  on the web's Plan "+" sheet; it needs a Plan action whose handler opens Ask with the draft (a
  `ctx.run` seam in src/actions would let it call `open_ask` by name).
