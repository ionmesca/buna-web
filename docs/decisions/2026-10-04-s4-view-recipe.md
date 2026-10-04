# A By recipe section offers View recipe whenever the section is a recipe

- Date: 2026-10-04 (S4)
- Context: Native's section drawer shows View recipe only for a recipe that is a single planned
  meal, which it knows from the plan. Shopping's data on the web carries each line's recipe
  sources, not the plan.
- Decision: View recipe shows for any By recipe section whose id is a recipe id from the lines'
  own sources, and runs `open_recipe`. "Added by you" and aisle sections never show it.
- Consequence: A recipe planned twice still offers View recipe, where native would not. Revisit
  when S3 exposes planned meals to other domains.
