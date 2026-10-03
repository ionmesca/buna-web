# Primitives

**Purpose.** The shadcn Base UI copies every screen builds on, restyled so nothing of the stock look
survives. Added with `bunx --bun shadcn@latest add …` (style `base-nova`), then rewritten in Buna tokens.
Import by path: `@/design-system/primitives/<file>`.

## Restyle rules applied

- Colours, type, radii, shadows and motion come only from Buna tokens. No stock shadcn colour classes,
  no `dark:`, no colour literals, no tw-animate classes, no `transition-all`, no `ease-in`
  (`scripts/tokens/no-stock-styles.test.ts`, `scripts/check-motion.ts`).
- Icons go through `<Icon>` only (`close`, `check`, `minus`, `chevronRight`). No Phosphor imports here.
- Focus is the global ring from `app.css`. Fields add an inner 1.5 px `label-secondary` line; rows
  inside a clipped card draw the ring inset.
- Classes merge through the shared `src/design-system/cn.ts`, which knows Buna's token names (the stock
  merge dropped `text-row-title` next to `text-label-primary`).
- Shared recipes live in `primitives/surfaces.ts` (floating card, pop motion, scrim, dialog popup,
  sheet header and title, menu row), so the overlays cannot drift apart.
- Disabled is 40 % opacity with no press. Touch targets are 44 px; with a fine pointer, menus and
  fields tighten to 32 and 36 px.

## Parts

| File | Wraps (Base UI) | Buna shape |
| --- | --- | --- |
| `button.tsx` | `Button` | cva `variant`: `affirmative` (the one green, `ink-on-solid`), `ordinary` (default, `muted` fill), `quiet` (secondary ink, no fill), `destructive` (`error-ink`, no fill), `chrome` (card capsule, hairline and detached shadow), `row` (full-width drawer or confirm row). `size`: `md` 44 px (default), `sm` 32 px, `icon` 44 px, `icon-sm` 30 px. |
| `dialog.tsx` | `Dialog` | Phone: a warm sheet resting on the bottom edge. Desktop: centred, `max-w-md`. `DialogHeader` carries the card-circle ✕ (`close={false}` drops it). |
| `alert-dialog.tsx` | `AlertDialog` | The dialog's dress, no outside-click dismiss. `AlertDialogClose` takes a Button `variant`; `AlertDialogCloseButton` is the corner ✕. Screens use `ConfirmDialog`. |
| `drawer.tsx` | `Drawer` (bottom only) | The native ActionDrawer sheet: `background`, `rounded-t-panel`, `lg` margins, title left and ✕ right (`DrawerHeader`), `DrawerSection` = a card block of hairline-divided rows. |
| `popover.tsx` | `Popover` | Floating card (`rounded-card`, hairline and `shadow-pop`), `w-72`. |
| `dropdown-menu.tsx` | `Menu` | Floating card, `p-xs`, `rounded-row` around `rounded-chip` rows. Hover `fill-hover`, highlight `muted`, `variant="destructive"` in `error-ink`, the chosen option marked by a green `check`, `DropdownMenuIcon` puts a glyph after the label. |
| `tooltip.tsx` | `Tooltip` | `tooltip-bg` / `tooltip-fg`, `text-caption`, `rounded-chip`, no arrow. `TooltipProvider` defaults: delay 450, closeDelay 0, timeout 400. |
| `input.tsx`, `textarea.tsx` | `Input`, `<textarea>` | `card` field, hairline, `rounded-row`, `placeholder:text-placeholder`, `aria-invalid` draws the inner line in error. The textarea grows with its text. |
| `tabs.tsx` | `Tabs` | Native SplitTabBar: text tabs, the active one on a `muted` pill (`Tabs.Indicator`) that slides between them. |
| `switch.tsx` | `Switch` | Track `separator`, on = `action-affirmative` (a selection solid). The thumb is `ink-on-solid` in both themes, because a card thumb disappears on the dark track. |
| `checkbox.tsx` | `Checkbox` | The native ProgressRing language: a round outline in `label-secondary`; checked or mixed = the green disc with an on-solid `check` or `minus`. |

**Radius choice.** Buttons are capsules at every size, because native buttons are `Capsule()`: the toast
verb, the action shelf, InputDrawer's confirm and the recipe bar. Rows take the radius of the card they
sit in (first and last rows round with it, so the inset focus ring follows the corners), sheets `panel` (28), floating cards `row` or `card`, tooltips `chip`.

## Motion per overlay

| Overlay | Enter | Exit |
| --- | --- | --- |
| Tooltip | opacity, scale from `--pop-scale`, `--dur-tooltip`, from `--transform-origin` | opacity, `--dur-popover-exit`; `data-instant` = 0 ms |
| Popover, menu | opacity, scale from `--pop-scale`, `--dur-popover`, from `--transform-origin` | opacity only, `--dur-popover-exit`; `data-instant` = 0 ms |
| Dialog, alert dialog | scrim fades. Phone: rise `--rise-md`. Desktop: scale from the centre. `--dur-dialog`, `ease-out` | `--dur-dialog-exit`, `--rise-sm` |
| Drawer | `translateY(100%)` to the swipe offset, `--dur-sheet`, `ease-drawer`; the scrim thins as you swipe | `--dur-sheet-exit` × `--drawer-swipe-strength`; `[data-swiping]` has no transition |
| Button press | `scale: --press-scale`, `opacity: --press-opacity`, `--dur-press` (chrome: `--press-scale-chrome` and a wash) | |

Under reduced motion the distance tokens go neutral, so every rise and scale becomes a fade. The drawer
drops its 100 % slide for a fade, and the tab pill jumps.

**Not here.** The toast host is `components/Toast.tsx` (Base UI Toast wearing the `AckBar` floating face;
`showToast` / `Toaster`). The skeleton is `components/Skeleton.tsx`.

**Web-transfer notes.** These are the web's equivalents of native's system controls. Native drawers map
to `Drawer`, native Toast to `components/Toast`, and the confirm drawer to `ConfirmDialog`.
