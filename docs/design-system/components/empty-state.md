# EmptyState

**Purpose**: the one empty-state composition: a still life or glyph, a title, an optional
teaching line, an optional action. Empties name the agent's role, never a dead "Nothing here".

**Props/data**: `<EmptyState art? photo? icon? heading? large? title message? action? reveal? className? />`.
`art` is a still life ([still-life.md](still-life.md)) at 160 px, or 200 px with `large`. `photo` is a
whole photo as wide as the block ([photo-band.md](photo-band.md)), with `art` standing in if it can't
load. `icon`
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
| `seedling` | The first recipe is still to come | Library first run (large) |
| `cookbook` | Your recipes live here | An empty collection, the recipe picker |
| `colander` | Nothing matches | Library search, Plan filters |
| `skillet` | Nothing cooked yet | Cooked, Plan's History |
| `jarShelf` | Put away for later | Archived, an archived recipe opened to edit |
| `kettle` | Buna is working on it | An import still being read, its tile and its page |
| `notepad` | Nothing noted yet | Activity, past chats, Imports, a stopped import |
| `eggshell` | It isn't here | A recipe, meal, collection, shared link or page that is gone |
| `toast` | It didn't load | Every "Couldn't load" with Retry, a failed import |

A line inside a page that has other content (no cook log, nothing planned on a day) stays plain text.
More pictures stand on screens that are not empty: `tastingSpoon` on the import note, `dryingRack` on
Done, `wiltedBasil` on an invite that can't be used. The basil plant is only ever the seedling, the
wilted one and the one in full leaf on a saved import: one pot, three ways it can go.

**States**: the words are there at once on route entry (a fade after an instant room switch reads
as lag); only the picture settles, once. `reveal`: the list just emptied in place: words and
picture rise in together, opacity + `translateY(var(--rise))` over 200 ms `ease-out`; reduced
motion makes it a plain fade.

**Actions**: none of its own; `action` sits below the words with 20 px above it and keeps its
own focus stop.

**Accessibility**: the picture or glyph is hidden; the title and line are plain text.

**Paths**: `src/design-system/components/EmptyState.tsx`; native `EmptyState.swift`.
