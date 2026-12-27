# Let your agent add recipes

A self-hosted Buna has no built-in import. Your own agent does that job: it reads a recipe from a web
page, a photo or a video you show it, writes it in the format below, and adds it to your Buna. It can
also plan meals and add to the shopping list. Everything runs as the Buna's owner.

There are two ways for an agent to reach your Buna. Both use the deployment's admin access, which only
someone with this repo set up (`.env.local`, or `npx convex login`) has. Nothing here is reachable from
the web.

- **A terminal:** `npx convex run tools:<name> '<json>'` in this repo (add `--prod` on Convex cloud).
- **MCP:** Convex's own MCP server, started in this repo: `npx -y convex@latest mcp start`. Its `run`
  tool calls the same functions. On a production deployment it needs
  `--dangerously-enable-production-deployments`; read Convex's MCP docs before you turn that on.

## The tools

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
