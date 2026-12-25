# UI SDK under Buna's own design system

Status: accepted, 2026-12-25 (owner). Supersedes ADR 0007.

The headless library under `src/design-system/primitives` is UI SDK (`@ui-sdk/react`), not Base UI. The
look does not change: Buna's tokens, Figtree, Phosphor and shapes stay, and the iPhone app leads them.
Primitives keep shadcn/ui's shape (one file per part, `data-slot`, variants with cva), but are written by
hand from the docs that ship in the package (`node_modules/@ui-sdk/react/docs`), so there is no
`components.json` for the shadcn CLI to write from.

Why: its phone sheet is the browser's own scrolling, so the finger never waits for script; popups live in
the browser's top layer, so no z-index decides what is over what; toasts, menus, long press and sheets
come from one library with one way of saying their state (`data-open`, `data-ending-style`).

One headless library only: no Base UI, Radix, Sonner or vaul (cmdk still brings its own Radix dialog,
which nothing here renders). Phosphor is imported only in `src/design-system/icons`; primitives use
`<Icon>`. The design system is a leaf module and has a story per component, run as a test with axe.

Consequences:

- UI SDK is in beta, so its version is pinned exactly and an update is its own commit, with
  `bun run check:ds`.
- Popups are drawn beside the app (`primitives/over-page.ts`), not inside the row that opened them, so a
  row's CSS never reaches them.
- A part owns its `role` and `data-slot`; a wrapper that needs another one sets it through `render`.
- It announces toasts through its own live regions (`[data-ui-sdk-announcer]`), which exist before the
  first toast. A test that looks for an `alert` says which one.
