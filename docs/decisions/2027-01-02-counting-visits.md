# Counting visits

2027-01-02.

**Context.** Nobody could say where people come from, or how far they get: to an account, the first
dinners, an agent, a plan. heybuna.com now counts visits with Google Analytics, and the way to most of
those goes through this app. The app shows a household's food, names and allergies, its first load is
full, and anyone can run their own copy.

**Decision.**

- **No analytics code in the app.** The host names a page of its own site at build time
  (`VITE_BUNA_VISITS`). The app holds it as a hidden frame and tells it two things: the screen's route
  pattern (`/recipes/$recipeId`, never the address) and the name of an action that worked, never its
  input. The one thing read from an input is which known agent was let in. The page decides what counts.
- **Off unless asked for.** Without that address the build has no such code, so a self-hosted Buna, a
  preview and the demo count nothing and ask nothing. With it, it runs only at an address under the page's
  own domain.
- **Nothing before a yes.** The page remembers the answer for the whole domain. Somebody who hasn't
  given one is asked on the sign-in page, never inside the app, and only where the page says to ask.
- **After the first load.** The code comes once the app has started, and its failure is nobody's problem.

**Consequence.** People who said no, or were never asked, aren't counted, and neither is what an agent does,
through the browser or over its own connection. A new action needs nothing here: the page's list names it.
