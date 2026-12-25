# Primitives

**Purpose.** The UI SDK parts every screen builds on, restyled so nothing of the stock look
survives. Written by hand in Buna tokens, from the docs in `node_modules/@ui-sdk/react/docs` (ADR 0017).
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
- Shared recipes live in `primitives/surfaces.ts` (floating card, pop motion, scrim,
  sheet header and title, menu row), so the overlays cannot drift apart.
- Disabled is 40 % opacity with no press. Touch targets are 44 px; with a fine pointer, menus and
  fields tighten to 32 and 36 px.

## Parts

| File | Wraps (UI SDK) | Buna shape |
| --- | --- | --- |
| `button.tsx` | the browser's `<button>` | cva `variant`: `affirmative` (the one green, `ink-on-solid`), `ordinary` (default, `muted` fill), `quiet` (secondary ink, no fill), `destructive` (`error-ink`, no fill), `chrome` (card capsule, hairline and detached shadow), `row` (full-width drawer or confirm row, pressed like `press-row`). `size`: `md` 44 px (default), `sm` 32 px, `icon` 44 px, `icon-sm` 30 px, `block` (the one main button of a sheet: on the phone full width, 52 px, `rounded-card`; on desktop its natural width on the right). |
| `dialog.tsx` | the drawer | The drawer under the names a question uses, 448 px wide on desktop. |
| `drawer.tsx` | `Drawer`, `Dialog` or `Popover` | The one sheet. Phone: flush on the bottom edge, `material-sheet`, `rounded-t-panel`, a grabber, swiped down to close, above the software keyboard. Desktop: a dialog 12 % down the page, `size="narrow"` (448, a question or a short form) or `wide` (560, a list or a search, the default); a small picker is a popover. A `DrawerHeader` given first (title left, ✕ right) and a `DrawerFooter` given last stay put while the rest scrolls. `DrawerSection` = a card block of hairline-divided rows; `DrawerGroup` = the same with its label above and a quiet note below. The margin is 16; `[--sheet-inset:…]` on `DrawerContent` sets another for header, body and footer together (the meal sheets: 20). `alert` makes it a confirm (screens use `ConfirmDialog`). Forms use `InputDrawer`. |
| `popover.tsx` | `Popover` | Floating card (`rounded-card`, hairline and `shadow-pop`), `w-72`. |
| `menu.tsx` | `Menu` | Floating card, `p-xs`, `rounded-row` around `rounded-chip` rows. Hover `fill-hover`, highlight `muted`, `destructive` in `error-ink`, the chosen option marked by a `check` in `affirmative-ink`, `MenuIcon` puts a glyph after the label. A control that opens a menu uses [AdaptiveMenu](adaptive-menu.md); a right click or a long press on a list uses `components/PointerMenu`. |
| `tooltip.tsx` | `Tooltip` | `tooltip-bg` / `tooltip-fg`, `text-caption`, `rounded-chip`, no arrow. Takes an `anchor`; mounted once, by [NameTips](name-tips.md). |
| `input.tsx`, `textarea.tsx` | `Input`, `<textarea>` | `card` field, hairline, `rounded-row`, `placeholder:text-placeholder`, `aria-invalid` draws the inner line in error. The textarea grows with its text. |
| `tabs.tsx` | `Tabs` | Native SplitTabBar: text tabs, the active one on a `muted` pill (`Tabs.Indicator`) that slides between them. |
| `switch.tsx` | `Switch` | Track `separator`, on = `action-affirmative` (a selection solid). The thumb is `ink-on-solid` in both themes, because a card thumb disappears on the dark track. |
| `checkbox.tsx` | `Checkbox` | The native ProgressRing language: a round outline in `label-secondary`; checked or mixed = the green disc with an on-solid `check` or `minus`. |

**Radius choice.** Inline and floating buttons are capsules, as native's are: the toast verb, the action
shelf and the recipe bar. A sheet's one main button is not: it is `size="block"`, as wide as the sheet
with the card's radius, as in native's InputDrawer. Rows take the radius of the card they
sit in (first and last rows round with it, so the inset focus ring follows the corners), sheets `panel` (28), floating cards `row` or `card`, tooltips `chip`.

## Motion per overlay

| Overlay | Enter | Exit |
| --- | --- | --- |
| Tooltip | opacity, scale from `--pop-scale`, `--dur-tooltip`, from `--transform-origin` | opacity, `--dur-popover-exit`; a neighbour's name shows at once |
| Popover, menu | opacity, scale from `--pop-scale`, `--dur-popover`, from `--transform-origin` | opacity only, `--dur-popover-exit` |
| Any sheet, desktop | scrim fades; opacity, scale from `--pop-scale`, `--dur-dialog`, `ease-out` | opacity only, `--dur-dialog-exit` |
| Any sheet, phone | UI SDK's spring at `response` 0.24 s (its own, the system's, is 0.34); under a finger it is the browser's own scrolling, and the scrim thins with it | the same spring, from the finger's speed. Until it has gone, `drawer-shield` keeps a second tap off the page |
| One phone sheet opening another | the second as above | the first holds until it is covered, and the scrims cross so the page stays as dim (UI SDK's own hand-over) |
| Button press | `scale: --press-scale`, `opacity: --press-opacity`, `--dur-press` (chrome: `--press-scale-chrome` and a wash) | |

While a sheet is up the page behind it, and any sheet under it, is `aria-hidden` (`page-away.ts`), not
`inert`: `inert` restyles every element of a long page as the sheet opens and again as it closes.

Under reduced motion the distance tokens go neutral, so every rise and scale becomes a fade. The phone
sheet drops its 100 % slide for a fade, and the tab pill jumps.

**Not here.** The toast host is `components/Toast.tsx` (UI SDK Toast wearing the `AckBar` floating face;
`showToast` / `Toaster`). The skeleton is `components/Skeleton.tsx`.

**Web-transfer notes.** These are the web's equivalents of native's system controls. Native drawers map
to `Drawer`, native InputDrawer to `components/InputDrawer`, native Toast to `components/Toast`, and the confirm drawer to `ConfirmDialog`.
