# Your own agent connects to a self-hosted Buna with a key

2026-12-27.

**Context.** A Buna without the assistant leaves planning and importing to the person's own agent, but that
agent could only get in with the deployment's admin access, from a copy of the repo. Plan ahead copied a
prompt full of function names. The hosted Buna's agents sign in (OAuth); the iPhone app always has the
assistant.

**Decision.**

- **An agent address with a key.** `<this Buna>/mcp` takes a key made in Settings › Connected apps, shown
  once inside the agent's own setup. It has the hosted Buna's tool names where the job is the same. It opens
  the plan, recipes, list and pantry, never accounts, invites or keys.
- **Keys don't expire** and are removed by hand; the hosted app's manual tokens do expire. A home install has
  nobody to renew them, and a dead key looks like a broken agent.
- **Connected apps shows without the assistant**, with keys in place of the sign-in cards.
- **Plan ahead opens a sheet.** With an agent connected: a plain request to copy, carrying the household's
  servings and time limits. Without one: Connect your own agent, and Add a meal. "Connected" means a key with
  full access has been used.
- **What an agent plans is Suggested**, unless the person asked for that very meal, and it never replaces a
  meal unless told to.
- **Activity shows every agent change**, on the plan and list too, with Undo for a month. It is
  refused, whole, when something the agent changed is different by then: unlike the Undo on a toast it
  may come weeks later, and what people did since is theirs. The paid app's Activity keeps to the Library, where Chat's receipts carry Undo.
- **Default servings stay a hint for the agent.** A planned meal has no servings of its own, and the recipe
  page opens at the recipe's own, so scaling only the groceries would make the two disagree.

**Consequence.** ChatGPT and the Claude apps, which connect only by sign-in, still can't reach a self-hosted
Buna. The setup card gets an optional step, Connect your own agent.
