# Connect your own agent

A self-hosted Buna has no assistant or import of its own. Your agent does that job: it plans meals,
keeps the shopping list and pantry, and adds recipes it reads from a web page, a photo or a video you
show it.

## With a key

Every Buna has an agent address, `<your Buna>/mcp`, which speaks MCP. In the app, open Settings ›
Agents, press **Connect an agent**, pick yours and press **Create key**. Buna shows the setup to copy, with the key in
it, once:

| Agent | Where the setup goes |
| --- | --- |
| Claude Code | run the command in a terminal |
| Codex | `~/.codex/config.toml` |
| Cursor | `~/.cursor/mcp.json` |
| Another one that takes an MCP address and a header | `<your Buna>/mcp`, with `Authorization: Bearer <key>` |

- The app's address and the agent address are the same, unless you serve the app from a web host of your
  own. Then the agent address is the backend's; the setup you copy has the right one.
- An agent on another computer needs to reach that address, over HTTPS. A Buna on `localhost` serves only
  agents on the same computer.
- A key acts as the person who made it: the plan, recipes, list and pantry, never accounts, invites or
  other keys. A **Read-only** key changes nothing.
- Keys don't expire. Remove one in the same place and it stops at once; so do all of a person's keys when
  they leave the household.
- Meals an agent plans arrive as **Suggested**, for you to confirm. Everything it changes is a line in
  Library › Activity under the key's name, with **Undo** for a month (cooking has none: mark the meal as
  not cooked). Undo never writes over what you changed since.

The agent finds the tools by itself: `orient`, `plan`, `search_recipes`, `get_recipe`, `shop`, `pantry`,
`recent_changes`, `find_buna_recipes` and `read_context` read; `set_up_kitchen`, `save_buna_recipes`,
`update_context`, `update_household`, `plan_meals`, `set_slot_status`, `move_meals`, `remove_meals`,
`create_recipe`, `update_recipe`, `delete_recipe`, `add_shopping_items`, `check_shopping_items`,
`remove_shopping_items`, `add_pantry_items`, `remove_pantry_items` and `undo_run` change things. Recipes go in
the format below.

**A new household.** Ask your agent to set up your kitchen. It sends what it knows of you
(`set_up_kitchen`): who eats, what somebody can't eat, what you like, how long a weeknight may take, and
dinners you planned with it already. What it only assumes is marked as a guess. An allergy it only assumes is
asked about and never written down, and nothing is planned before you have said what nobody can eat. Then it
shows two of Buna's own dishes for each evening and plans what you pick. One Undo takes the whole set-up back.

**Allergies.** Buna leaves out its own recipes that name a food somebody can't eat, but it doesn't check what
is planned, and a recipe can miss one. Read the ingredients yourself.

ChatGPT and the Claude apps connect by signing in, which a self-hosted Buna doesn't offer yet.

## From the command line

An agent working in this repo can also use the deployment's admin access, which only someone with the repo
set up (`.env.local`, or `npx convex login`) has. It runs as the Buna's owner, and leaves nothing in
Activity.

- **A terminal:** `npx convex run tools:<name> '<json>'` in this repo (add `--prod` on Convex cloud).
- **MCP:** Convex's own MCP server, started in this repo: `npx -y convex@latest mcp start`. Its `run`
  tool calls the same functions. On a production deployment it needs
  `--dangerously-enable-production-deployments`; read Convex's MCP docs before you turn that on.

| Tool | Arguments | Answers |
| --- | --- | --- |
| `tools:addRecipe` | a recipe (below) | `{ id, slug }`; the page is `<app>/recipes/<id>` |
| `tools:findRecipes` | `{ query, limit? }` | recipes whose title, cuisine, tags or ingredients hold every word |
| `tools:listRecipes` | `{ limit?, cursor? }` | the library, newest first |
| `tools:getRecipe` | `{ id }` | one recipe, whole |
| `tools:updateRecipe` | `{ id, title?, servings?, ingredients?, steps?, tips? }`, in the format below | changes those fields; the rest stay. Send steps along with new ingredients |
| `tools:upcomingPlan` | `{ days? }` | the plan from today (default 7 days) |
| `tools:planMeal` | `{ slot: { date, mealType, recipeId } }` | puts a recipe on a day, and its groceries on the shopping list. Add `status: "proposed"` to only suggest it; `mealType` is `breakfast`, `lunch`, `dinner` or `snack` |
| `tools:shoppingList` | `{}` | the open list and its items |
| `tools:addToShoppingList` | `{ items: ["2 limes", "Oat milk"] }` | adds lines; one already there is kept once |

Search before you add, so the library doesn't fill with copies.

## The recipe format

```json
{
  "title": "Red lentil dal",
  "description": "A weeknight dal that keeps well.",
  "servings": 4,
  "times": { "prep": 10, "cook": 30 },
  "cuisine": "Indian",
  "tags": ["vegetarian", "one pot"],
  "ingredients": [
    "250 g red lentils, rinsed",
    "1 onion, chopped",
    "~1 tsp salt",
    "Fresh coriander, to serve"
  ],
  "steps": [
    { "text": "Soften the onion in oil.", "uses": ["onion"], "minutes": 8 },
    { "text": "Add the lentils and 1 l water; simmer until soft.", "uses": ["red lentils"], "minutes": 20 },
    "Season and serve with coriander."
  ],
  "tips": ["Thickens as it stands; loosen with water."],
  "source": { "url": "https://example.com/dal", "label": "Example Kitchen" },
  "imageUrl": "https://example.com/dal.jpg",
  "nutrition": { "calories": 320, "proteinG": 18, "carbsG": 48, "fatG": 6 }
}
```

- Only `title`, `ingredients` and `steps` are required.
- An ingredient is one line: amount, unit, name, then notes after a comma. Buna reads the common units
  (g, kg, ml, l, tsp, tbsp, cup, oz, lb, tin, can, jar, packet, bunch, clove, slice, sprig, pinch,
  handful and their plurals), fractions (`1 1/2 cups`, `1½ cups`), ranges (`2–3 tbsp`, scaled from the
  lower end) and packs (`2 x 400 g tins chickpeas`). Put `~` in front of an amount you estimated; the
  app shows it as "about".
- When a line doesn't read that way ("Juice of half a lemon"), say what it means beside it:
  `{ "line": "Juice of half a lemon", "name": "lemon juice", "amount": 1.5, "unit": "tbsp" }`, with
  `notes` too if you like.
- The aisle on the shopping list comes from the ingredient's name.
- A step is text, or an object: `uses` names the ingredients it needs (as written in their lines, a part
  is enough, or by their place in the list from 0), `minutes` gives the step a timer, `tip` adds a note.
  For more than one timer: `"timers": [{ "label": "Covered", "minutes": 20 }, …]`. Give a timer only when
  the recipe states the time.
- `times` are minutes. Without `total`, Buna adds prep and cook.
- Credit the source. Write the steps in your own words rather than copying a page whole.

Example, from a terminal:

```sh
npx convex run tools:addRecipe "$(cat dal.json)"
```
