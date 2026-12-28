# EmptyState

**Purpose**: the one empty-state composition: a still life or glyph, a title, an optional
teaching line, an optional action. Empties name the agent's role, never a dead "Nothing here".

**Props/data**: `<EmptyState art? photo? picture? icon? heading? title message? action? reveal? className? />`.
`art` is a still life ([still-life.md](still-life.md)). `photo` is a
whole photo as wide as the block ([photo-band.md](photo-band.md)), with `art` standing in if it can't
load. `picture` is the caller's own, one thing on the light b ([on-the-b.md](on-the-b.md)): the Plan's set table and
History's empty pan. `icon`
is a glyph at native's 32 px instead, for settings and gates. A picture whose photos can't load
leaves its own glyph in the same space. `heading` makes the title the page's `h1`, for a page with
no other. Copy comes from the caller. 80 px of air above by default (native
`topInset`); override with `className`.

**Which picture**: one per meaning, on every screen that says it.

| `art` | Says | Where |
|---|---|---|
| `peaPod` | Nothing to cook: the peas have rolled out | A recipe with no steps |
| `bag` | Nothing to buy | Shopping, a shared list |
| `canisters` | The pantry is empty | Pantry |
| `pancakes` | What could be on your plate | Library first run |
| `cookbook` | Your recipes live here | An empty collection, the recipe picker |
| `avocado` | Nothing matches: the one you want rolled away | Library search |
| `egg` | Nothing cooked yet | Cooked |
| `jarShelf` | Put away for later | Archived, an archived recipe opened to edit |
| `coldKernel` | Nothing is coming in | Imports, a stopped import |
| `heatingKernel` | Buna is working on it | An import still being read, its tile and its page |
| `dudKernel` | It never popped | A failed import, its tile and its page |
| `bread` | What goes by leaves crumbs | Activity |
| `fortuneCookie` | Nothing written yet | Past chats |
| `gingerbread` | It isn't here: he ran away | A recipe, meal, collection, shared link or page that is gone |
| `toast` | It didn't load | Every "Couldn't load" with Retry |

A line inside a page that has other content (no cook log, nothing planned on a day) stays plain text.
More pictures stand on screens that are not empty: `dryingRack` on
Done, `clementine` on an invite (its last segment slides in) and `peel` on one that can't be used.

**States**: the words are there at once on route entry (a fade after an instant room switch reads
as lag); only the picture moves, once. `reveal`: the list just emptied in place: words and
picture rise in together, opacity + `translateY(var(--rise))` over 200 ms `ease-out`; reduced
motion makes it a plain fade.

**Actions**: none of its own; `action` sits below the words with 20 px above it and keeps its
own focus stop.

**Accessibility**: the picture or glyph is hidden; the title and line are plain text.

**Paths**: `src/design-system/components/EmptyState.tsx`; native `EmptyState.swift`.
