# One verb per act, even where native has two

- Date: 2026-12-24 (ticket #38)
- Context: The same act had several names. Recording a cook was "I cooked it already", "Mark as made",
  "Mark cooked" or "Mark as cooked" depending on the door, and importing was "Import a recipe", "From a
  link" or "Bring a recipe". Native has the same drifts, and separates "cooked" (a planned meal) from
  "made" (off the plan), which nothing on screen explains.
- Decision: One label and one receipt per act, listed in `CONTEXT.md` › Words for acts. The past-meal
  sheet keeps native's "I made it" and "Skipped", because there they answer "Did you make this?".
  Helper lines that repeat the control beside them are gone; what a destructive step does, and an
  error's cause, stay.
- Consequence: `scripts/check-copy.ts` refuses the retired words. The web differs from native in these
  labels until native takes them.
