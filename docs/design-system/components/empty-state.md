# EmptyState

**Purpose**: the one empty-state composition: a still life or glyph, a title, an optional
teaching line, an optional action. Empties name the agent's role, never a dead "Nothing here".

**Props/data**: `<EmptyState art? icon? heading? large? title message? action? reveal? className? />`.
`art` is a still life ([still-life.md](still-life.md)) at 160 px, or 200 px with `large`. `icon`
is a glyph at native's 32 px instead, for settings and gates. A picture whose photos can't load
leaves its own glyph in the same space. `heading` makes the title the page's `h1`, for a page with
no other. Copy comes from the caller. 80 px of air above by default (native
`topInset`); override with `className`.

**Which picture**: one per meaning, on every screen that says it.

| `art` | Says | Where |
|---|---|---|
| `bag` | Nothing to buy | Shopping, a shared list |
| `pot` | Nothing to cook | Plan, a recipe with no steps |
| `canisters` | The pantry is empty | Pantry |
| `cookbook` | No recipes yet | Library first run (large), an empty collection, the recipe picker |
| `colander` | Nothing matches | Library search, Plan filters |
| `pan` | Nothing cooked yet | Cooked, Plan's History |
| `recipeBox` | Recipes land here | Imports, Archived |
| `notepad` | Nothing noted yet | Activity, past chats |
| `eggshell` | It isn't here | A recipe, meal, collection, shared link or page that is gone |
| `toast` | It didn't load | Every "Couldn't load" with Retry |

A line inside a page that has other content (no cook log, nothing planned on a day) stays plain text.

**States**: the words are there at once on route entry (a fade after an instant room switch reads
as lag); only the picture settles, once. `reveal`: the list just emptied in place: words and
picture rise in together, opacity + `translateY(var(--rise))` over 200 ms `ease-out`; reduced
motion makes it a plain fade.

**Actions**: none of its own; `action` sits below the words with 20 px above it and keeps its
own focus stop.

**Accessibility**: the picture or glyph is hidden; the title and line are plain text.

**Paths**: `src/design-system/components/EmptyState.tsx`; native `EmptyState.swift`.
