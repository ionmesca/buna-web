# The self-hosted backend

A small Convex backend that lets anyone run their own Buna: plan, library, recipes, Cook, shopping,
pantry, household and invites, with no assistant. Installing it: [INSTALL.md](INSTALL.md). Letting your
own agent use it: [AGENTS-RECIPES.md](AGENTS-RECIPES.md). Buna's recipe catalog comes with it
(`catalog/recipes.json`, added from the Library or by `bun run self-host:catalog`). The decision behind it: ADR 0016.

## How it works

It hosts the web app's own demo rules. `src/backend/fake/handlers` already answers every function the
app calls, for tests and for `VITE_FAKE_BACKEND=1`. Here each of those rules becomes a Convex function
under the hosted backend's name, so the app talks to it exactly as it talks to Buna's own backend.

- `convex/<module>.ts` are generated (`scripts/generators/self-host.generator.ts`, `bun run gen`): one
  export per function the app calls, query, mutation or action as `inputs/function-spec.json` says.
- `convex/lib/host.ts` runs a call: it loads the rows the call uses into the demo's in-memory database
  (`lib/world.ts`), sets who is asking from the signed-in account, runs the rule and saves the rows it
  changed. A mutation is one transaction; queries are live, so every device updates at once.
- `convex/lib/policy.ts` says what strangers may call (the sign-in, claim and invite pages), refuses the
  assistant's work, makes every "is the assistant here?" read answer no, and keeps account, membership
  and instance rows out of reach of rules that would patch or delete any id they are given.
- `convex/lib/home.ts` keeps one household per install. Being in it is what gives access: someone who
  leaves or is removed keeps a sign-in and nothing else, until a new invite.
- `convex/lib/extra.ts` adds the few rules the demo doesn't have (adding and searching recipes, invite
  details) and makes invite links random.
- `convex/lib/ingredientLine.ts` reads a written ingredient line into its amount, unit, name and notes;
  `lib/aisle.ts` guesses its aisle from the name.
- `convex/custom/` holds what can't be a demo rule: making an account with a password (claim, invite),
  the data export file, and deleting the sign-in account with the rest.
- `convex/http.ts` serves the web app itself, which setup uploads to the same deployment (Convex's static
  hosting component), so a Buna is one address and one command.
- `convex/auth.ts`: Better Auth, email and password. Nobody can sign themselves up; accounts come only
  from the owner's claim link and invite links.
- `convex/admin.ts` (claim link, status, password reset) and `convex/tools.ts` (for agents) can only be
  run with the deployment's admin access, never from the web.

## What that means

- **One set of rules.** A fix or feature in the demo rules reaches self-hosters with the next
  `bun run gen`. Keeping it working is keeping the demo working, which the app's own tests already do.
- **One household per Buna.** The demo rules don't divide plans and lists by household, so everyone
  with an account here shares them. That suits a family. It is not a service for strangers to share.
- **Small data.** A call reads the tables its rule reaches for, and single rows it reads by id
  (`convex/lib/world.ts`), so the plan or the list doesn't read the library. That is fast for
  thousands of recipes and plans; it is not built for a library of a hundred thousand. Undo records and
  shopping lines taken off the list are dropped after 30 days, so the row count follows what the
  household keeps.
- **Planned meals fill the list.** The demo's list is written out by hand, so this rule lives here
  (`convex/lib/mealGroceries.ts`): any call that changes the plan puts a new meal's groceries on the list
  once, and takes back what is still unchecked when the meal goes. A line the household removed stays off.
- **Ids per call.** The demo numbers its run, undo and dish ids with module counters, which restart on
  every Convex call; the host gives each call a random prefix (`src/backend/fake/sequence.ts`).
- **No assistant.** Chat, voice, imports from links and photos, and model keys are Buna's hosted
  service. The app hides them, and Plan ahead has the words to send your own agent instead.
- **Your own agent connects with a key.** `/mcp` (`convex/agents.ts`, `convex/lib/mcp.ts`) speaks MCP, one
  JSON answer to each request and no sessions. A key is kept as a hash and acts as the person who made
  it, through the same rules the app calls (`convex/lib/agentTools.ts`). Each call is one query or one
  mutation, so a change happens whole or not at all, and each change is a line in Activity.
- **An agent sets a new household up.** `set_up_kitchen` (`convex/lib/agentKitchen.ts`) writes people and
  allergies as plain lines in the household's notes, keeps the rest in one `kitchen` row
  (`convex/lib/kitchen.ts`), and plans from Buna's own recipes (`convex/lib/kitchenDinners.ts`). Only
  `convex/custom/bunaTools.ts` loads those recipes for agents, so no other call pays for them.

## Working on it

```sh
npx convex dev                                            # a local backend; leave it running
bun run self-host:setup --site-url http://localhost:5173  # in a second terminal: secret, site, claim link
bun run dev
bun run test self-host                                    # its unit tests
```

Change a demo rule in `src/backend/fake`, not here. After adding a function to the demo, run
`bun run gen` and commit the generated file.
