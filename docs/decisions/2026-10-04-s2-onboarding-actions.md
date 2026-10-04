# Onboarding's four actions and what they write

- Date: 2026-10-04 (S2)
- Context: Onboarding writes the table (headcount, people notes, Keep off) and the first plan.
  The backend MCP names nearby (`update_household`, `update_context`, `accept_recommendation`)
  belong to Settings and Chat, with wider inputs than onboarding needs.
- Decision: Four web-only verbs, so no name collides with another package's action:
  - `set_up_household` (benign, idempotent natural): `households:upsertHousehold`
    `defaultServings` = people at the table, then the people document gains a `## Name` section
    per new person (with a note such as "Late on Thursdays"), then the safety document gains one
    line per Keep off pick that is not already there (`- Household: no peanuts`,
    `- Mia: no sesame`). The word "no" arms the backend's allergen floor. It only appends: a pick
    removed later stays in the safety document until Settings edits it (conservative on purpose).
    The people go to the people document, not `households.members` (that list is account seats).
  - `suggest_first_meals` (benign, not idempotent): `agent/onboarding:submitStructuredTurn` with
    the headcount, the BIG_9 enum values and the ingredient words of every pick, from today
    (local date) for 3 days. Safety lines are written first, so `acceptRecommendation`'s safety
    freshness check passes.
  - `plan_my_meals` (consequential, Undo, idempotent natural): accepts the kept cards one by one,
    each awaited; a card that fails is reported and stays offered; an accepted card is never
    accepted twice (the backend answers accepted cards idempotently).
  - `skip_onboarding` (benign): a structured turn with `skipped: true`, so S1's gate
    (`isFirstSession && !answered`) lets the person go and Plan shows its honest empty state.
  - "You" at the table becomes the signed-in person's first name ("Me" when unknown); typing
    your own name again does not add a second you.
- Consequence: Chat's `accept_recommendation` (S8) and onboarding's `plan_my_meals` both call
  `agent/proposals:acceptRecommendation`; they never race because onboarding's cards are only on
  the onboarding step. Per-card Swap is not offered tonight: the backend has no swap for a
  recommendation, so each card is Keep or Leave out.
