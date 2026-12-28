# Your own agent sets a new household up

2026-12-28.

**Context.** On a self-hosted Buna nothing, screen or tool, could save who eats and what they can't, and an
agent couldn't reach the 259 recipes that come with it. A new household met an empty plan and an agent
with a lot to ask.

**Decision.**

- One tool, `set_up_kitchen`. The agent sends what it has, each
  thing marked told or guess, and asks at most two questions: allergies first.
- An allergy that is only assumed is asked about, never written down. Nothing is planned before somebody has
  answered. Dishes that contain it, or may, are left out from the start.
- What somebody can't eat is kept in their words. Reading it may leave out a dish too many, never one too few
  without saying so: a word that no recipe or allergen goes by is told to the agent, and then Buna doesn't
  choose dishes by itself.
- People and allergies are plain lines in the household's notes, where every agent reads them. One `kitchen`
  row keeps the rest.
- The calls of one set-up share one line in Activity, and one Undo takes them all back, until somebody
  changes something in between.
- `find_buna_recipes` and `save_buna_recipes` open the recipes that come with this Buna. What the public
  catalog says of them is in `self-host/catalog/about.json`.

**Consequence.** This Buna doesn't check a planned meal against an allergy. The tool says so each time there is one, and hands over the ingredients to read. Meals already on the plan
don't count as set up here; notes do.
