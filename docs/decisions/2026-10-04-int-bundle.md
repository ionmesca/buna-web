# The first load has a 220 KB budget, and how domains stay out of it

- Date: 2026-10-04 (INT bundle, for the Lead and every screen package)
- Context: PLAN INT asks for a first load (index.html's entry script plus every modulepreload,
  gzip -9) of at most 220 KB, with Cook, Voice, Chat, Settings and Onboarding lazy. On
  `release/web-v1` at d8c9328 it was 427.6 KB in 40 files: the catalogue imports every domain's
  index for its action metadata, and each index re-exported its screens, so every screen, the
  whole icon catalogue, the doodles, Base UI's overlays, motion and cmdk loaded before the app
  could start. S4 had found the cause (`2026-10-04-s4-entry-bundle.md`).
- Decision: seven changes, each measured, plus a rule that keeps the result.

  | Change | First load (gzip -9, Bun) |
  |---|---|
  | Before (d8c9328) | 427.6 KB, 40 files |
  | `"sideEffects": ["*.css", "./src/main.tsx"]` in package.json: an index's unused re-exports drop | 346.6 KB |
  | Shell parts closed at first paint load after it (`src/shell/deferred.tsx`): palette (cmdk), Shortcuts sheet, phone Ask sheet and + sheet, desktop + popover, confirm dialog, toast host (with AckBar's motion) | 239.1 KB |
  | The first chunk carries only the nine icons the frame draws (`first-paint.gen.ts`); `<Icon>` loads the catalogue as soon as it runs | 223.8 KB |
  | One `framework` chunk for the packages the app cannot start without (same modules, fewer files compressing on their own) | 220.9 KB |
  | The no-household recovery screen loads when the gate needs it (it pulled the form primitives in) | 211.1 KB |
  | After S5 and S8 merged | 336.6 KB |
  | `libraryScreens` became a namespace of re-exports (`export * as`), not an object built in the index | 218.1 KB, 33 files |
  | Review fixes: the sidebar collections icon at first paint, retries, the early palette field | 218.6 KB |
  | After the INT lead and PWA merges (the boot failure page's Button) | 224.3 KB, over |
  | Setup and the boot failure page load when boot needs them (plain words if even that fails) | 218.8 KB |
  | After INT wiring (79f4d7e), plus the root error page's small eager part | 219.8 KB |
  | The sidebar's Shopping count reads its number without the list's mapping (rules.ts) | 217.3 KB |
  | After the whole release merged (2eb1df3) | 218.7 KB |
  | Release review 2: the could-not-open line and retries; no dynamic import preloads its own chunk, so each import's preload list is one entry shorter (-1.4) | 218.1 KB |

  `check-dist` gained `initial-js-budget`: the sum must stay at or under `INITIAL_JS_BUDGET`
  (220 KB, one constant in `scripts/check-dist.ts`), and a failure names the largest chunks and
  the packages or app folders inside them (shared out by source map). It prints the size on success.

  What the first load holds now: React DOM about 60 KB, zod 26, cn 21 (both attributions inflated
  by sharing one chunk), Convex 19, the router 21, better-auth 8, then the shell, the backend glue,
  the session gate, every domain's action metadata and the sidebar slots (about 57 KB together).

- The pattern every package follows (S5, S8 and later work):
  1. A domain's `index.ts` is in the first load, because the catalogue imports it. It only
     re-exports: `export { X } from "./ui/X"`, or `export * as xScreens from "./screens"` where
     `screens.ts` holds nothing but re-exports. An object, wrapper or HOC built in the index makes
     everything it names part of the first load (`libraryScreens` cost 118 KB this way).
  2. Route files import the screen through the index as before; TanStack's `autoCodeSplitting`
     puts each route in its own chunk, and the screen follows it there.
  3. A slot drawn at first paint (`ShoppingCount`, `SidebarCollections`, `SetupPill`) stays small
     and imports no screen. A slot that is not (`AskContent`, `PlusAskField`, Voice's host) is a
     `lazy()` component exported by the index (Chat and Voice do this).
  4. A shell part closed at first paint goes through `deferred()` and is listed in
     `src/shell/after-paint.ts`, so the idle preload covers it. A part with a visible trigger takes
     a placeholder that draws the same trigger with the same press, held until the part is first
     wanted (`holdUntilWanted`, the sidebar +). `deferred(load, pick)` takes the module and the
     part from it separately, so a retry can ask for the module afresh. Whoever opens a part
     passes `onLoadError={couldNotOpen(close)}` (`src/shell/LoadTrouble.tsx`): a part a person
     is waiting for that cannot load closes and says so with Reload (a confirm also answers no).
  5. An icon the frame names (`src/shell`, and the slots `src/app/slots.ts` fills eagerly) is added
     to `FIRST_PAINT_ICONS` in `scripts/tokens/icons.generator.ts`; `icons.test.ts` fails until it is.
  6. When `check-dist` fails the budget, read its contributor list first: a screen-sized package
     or folder in it is a leak through an index, not a reason to raise the budget.

- Consequence:
  - Every public page (sign-in, claim, join, a shared list) starts on 218 KB instead of 428. In a
    throttled run (about 200 KB/s, 150 ms RTT, 4x CPU, fake backend) the sign-in page drew at
    2.6 s instead of 3.5 s.
  - Landing on Plan downloads the first load, then Plan's route chunks (about 154 KB) and the
    icon catalogue (17 KB) in a second wave as the router resolves the route, a little less in
    total than before (about 381 KB against 426). In the same throttled run the frame drew at
    3.59 s against 3.53 s, and the full list at 4.15 s against 4.14 s: even, within noise. Nothing
    flashes: the timeline is blank, then the frame with the title and its loading line, then the
    rows, as before, and no icon is ever drawn as an empty box.
  - A closed overlay opened before the page went idle waits for its chunk on that first open
    (milliseconds on a local network). Meanwhile the phone bar stays put until the + sheet can
    draw, and ⌘K's typing waits in a hidden field named like the palette (Escape still closes, and
    the focus goes back where it was). The sidebar + is the placeholder's button until the popover
    is first opened, so the focus on it survives the idle load; the popover mounts closed and opens
    a frame later, so its first open keeps the enter motion. Measured against `release/web-v1` in
    the same build mode: the + popover, the phone + and Ask sheets, the Shortcuts sheet, the
    palette and a toast open on the same curves, early and after idle.
  - A screen draws its icons from the catalogue, so the root route's loader waits for it
    (`src/routes/__root.tsx`): no route renders an icon-only control empty. The catalogue is asked
    for before any route chunk and is far smaller, so in the throttled run the frame still drew at
    3.8 s against the release's 3.9 s; only a catalogue artificially slower than the route chunks
    holds the page. A failed catalogue never holds it (the loader swallows the failure; icons fill
    in on the retry).
  - A part someone opened that cannot load (offline, a flaky network, a tab left open across a
    deploy) closes rather than leaving nothing on screen; the focus stays with or goes back to
    its trigger (the early palette field gives it back on any close), and one calm line stands
    where acknowledgements do: "Buna has been updated" (a chunk that will not load while online)
    or "Couldn't open this", with Reload and a dismiss, one row above where toasts stand. It is
    in the first load, plain, without AckBar's motion. Anything opening again (or a new question)
    takes it down; it returns, announced afresh, if that fails too. A
    confirmation whose dialog cannot load is a no (nothing is sent), and says so the same way.
  - Asking again works in both engines. Chromium remembers a failed module fetch until reload, so
    a retry asks for the URL its failure named with a query added (`deferred()`, the icon
    catalogue). Safari's failure names no URL; it fetches again only because no dynamic import
    preloads its own chunk (`build.modulePreload.resolveDependencies` in vite.config.ts; a fetch
    that failed through a preload link stays failed), which `check-dist` holds as
    `dynamic-import-preloads-itself`. Chromium's fresh copy counts only when it holds the part
    under its own name, as a part's own chunk does (the palette, the sheets, the + popover). The
    toast host and the confirm dialog live in chunks shared with the screens, exported under build
    names; a second copy would split shared code, so there only a reload mends it, and the part
    says so with Reload. A part whose own shared dependency failed also needs the Reload (the
    module graph keeps that failure).
  - An acknowledgement that arrives before the toast host has loaded waits for it; a newer one,
    or its run's dismiss, drops the older one (one at a time, as before). While one waits, a host
    that failed is asked for again on each new acknowledgement, on a backoff, and when the
    connection returns; the newest waiting one then shows, its Undo bound as before. One dropped
    meanwhile (a newer one, its run's dismiss) stops the asking when nothing else waits.
  - A route that cannot draw shows the root route's error page (`src/shell/RouteError.tsx`): "Buna
    has been updated" with Reload when a chunk will not load (a tab left open across a deploy),
    "Something went wrong" with Reload otherwise. Its full page shares the boot pages' chunk; after
    a deploy that chunk is usually gone too, so the same words, mark and Reload are in the first
    load in plain parts (about 0.4 KB).
  - Headroom then was 1.9 KB. Next levers, largest first, not taken then: `cn build` (the same package's
    build-time tables instead of compiling the merge config in the browser; an estimated 5 to 8 KB
    and a faster start, but class names built at runtime must be safelisted); a landing route
    preload (a small inline script in index.html that adds modulepreload links for the current
    URL's route chunks, so Plan's second wave starts with the first; it removes the waterfall, not
    bytes); the chat transport created on first use (about 1 KB). `LazyMotion` is no longer needed
    for the budget (motion is not in the first load) but would shrink Plan's and Cook's chunks.

## Headroom (fix/first-load, from 964f574)

- First load: **219.1 KB → 214.1 KB** gzip -9 (224,353 → 219,250 bytes), a **5.0 KB** saving.
  The budget stays 220.0 KB; headroom is now **5.9 KB**.
- The existing token generator compiles the full `cn` configuration, including every class group
  and Buna's theme names, into `cn-tables.gen.ts`. The browser imports `cn/engine` and these tables;
  the default configuration and compiler run only during generation. No subset or safelist is
  involved, so runtime-built classes keep their rules. No UI, copy or interaction changes.
- Existing token merge tests plus variant, arbitrary-value, important and conditional-input cases
  pin the behavior. Generated drift checks keep the tables synchronized with the token inputs;
  `check-dist` rejects `cn` config/compiler code in any shipped chunk.

## One first-load chunk and zod/mini (claude/first-load-optimization, from b2607b6)

- First load: **218.8 KB → 196.0 KB** gzip -9, a **22.8 KB** saving, with the budget kept at
  220.0 KB; headroom is now **24.0 KB**. Every page's static load is about 23 KB lighter (landing on
  Plan: 417.7 → 394.6 KB), and the whole build's JS is 663.6 → 636.8 KB gzip in 197 files, not 229.

  | Change | First load (gzip -9, Bun) |
  |---|---|
  | Before (b2607b6) | 218.8 KB, 35 files |
  | One `app` chunk for the first load's own code (`vite.config.ts`) | 210.3 KB, 3 files |
  | The 28 first-load modules that build schemas (action inputs, route search, first-paint backend reads) use `zod/mini` | 203.5 KB |
  | The last 9 backend schemas too, so full zod never ships, and `framework` takes only the zod core that mini uses | 196.0 KB |

- One chunk: Rolldown gave each module that the first load shares with a lazy room a chunk of its
  own, about 30 under 1 KB each (session rules, library reads, chat status, backend schemas), each
  compressed alone and carrying its own import and export lists. A `codeSplitting` group with the
  built-in `$initial` tag puts every module the entry reaches statically, other than `framework`'s,
  in the entry chunk. `includeDependenciesRecursively: false` keeps it from following them into lazy
  rooms (on, it pulled the rooms up front), so nothing lazy moves; `check-dist` still holds the
  lazy-room rule. Lazy chunks import the shared code from the entry chunk, which is always loaded.
- zod/mini: full zod hangs every method (and a JSON Schema converter and English messages) on every
  schema, so none of it tree-shakes: about 27 KB gzip whether a module uses one method or forty.
  `zod/mini` is the same library (same `zod/v4/core` checks and parsing) with functions in place of
  methods: `z.optional(s)` for `s.optional()`, `.check(z.minLength(1), z.describe("…"))` for
  `.min(1).describe("…")`, `z.strictObject({…})` for `z.object({…}).strict()`, `z.catch(s, v)`,
  `z._default(s, v)`, `z.pipe(s, z.transform(f))`. The rewrite was mechanical and type-aware
  (`.min` became `minLength` on strings and arrays, `gte` on numbers). Before and after, every
  catalogue action's agent-facing JSON Schema, and every exported schema's input and output JSON
  Schema and its parse result (data or issue codes, paths and messages) over a fixed set of inputs,
  were identical (214 schemas). `.finite()` was already a no-op in zod 4 and is gone.
- The runner (`src/actions/runner.ts`) sets zod's English messages itself (`config(locales.en())`),
  since mini sets none and full zod no longer loads to set them: a refusal reads as before.
  `ActionInput` is zod core's strict object type, so tests and fixtures may still build inputs with
  full zod; the runner and palette call `safeParse(def.input, …)`. `inputSchemaOf` calls
  `toJSONSchema` (zod's converter); nothing in the first load calls it, so it stays out.
- `check-dist` gained `zod-classic-shipped`: app code imports `zod/mini` (a type-only
  `import type { z } from "zod"` is erased and fine); tests, fixtures and scripts may use full zod.
- Not taken, largest first: the second wave after landing on Plan (about 200 KB of route chunks,
  Base UI, motion and the icon catalogue) would start with the first load if `index.html` added
  modulepreload links for the current URL's route (no bytes saved, one round trip fewer); `LazyMotion`
  would shrink Plan's and Cook's chunks. React DOM (63 KB), Convex (20) and the router (20) are what
  the app needs to start.
