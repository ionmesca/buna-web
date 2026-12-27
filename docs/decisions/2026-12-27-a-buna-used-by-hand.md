# A Buna without the assistant is complete by hand

2026-12-27.

**Context.** On a self-hosted Buna without the assistant, the ways in that Buna's own agent provides were
missing: no recipe could be added in the app, planned meals never reached the shopping list, and some
buttons and messages still spoke of an agent that wasn't there. The iPhone app always has the agent.

**Decision.**

- **Two ways to add recipes**, in the empty Library and under +: Write a recipe (the recipe editor, empty,
  at `/recipes/new`) and Add Buna's recipes (the 259 that ship with the repo). They show only without the
  assistant. A Save link from heybuna.com saves that one recipe, when it is one of the 259.
- **Planned meals fill the list once.** The self-hosted backend adds a meal's groceries when it is planned
  and takes back what is still unchecked when the meal is removed, skipped or swapped. After that the
  list is the household's: a line they removed doesn't return. Meals planned before a Buna got this rule
  add nothing, since they may be shopped for already.
- **+ is called Add** without the assistant, Add or ask with it.
- **An open recipe comes first under +**, on both kinds of Buna: its own actions, then the Library's.
- **Housekeeping actions stay out of search** (`palette: false`): what the app runs by itself is not
  something to pick from a list.

**Consequence.** A new way in that needs the assistant asks for its by-hand counterpart too
(`withAssistant` and `withoutAssistant` in `src/backend/assistant.ts`).
