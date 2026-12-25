# ChangeHighlight

**Purpose.** "Something changed right here": a muted wash behind a row an agent or a manual add just wrote.
Native `ChangeHighlight` (`changeHighlight(key:)` and `justAddedHighlight(active:)`).

**Props/data.** `changedAt?: number | string | null` (a new value lights the wash and restarts the hold),
`active?: boolean` (host-held, for a host that times the change itself), `children`, `className`. For what
Buna changed, `changedAt` is `useJustChanged(key)` (`src/lib/just-changed.ts`): a grocery or pantry line by
its id, a meal by its day and meal. A key is kept for 8 s, so a change made in Chat still lights when the person
opens the list, and forgotten once its wash has played, so it does not light again on coming back.

**States.** Off, on. The wash is `muted` at `rounded-row`, inset `sm` from the row's sides, behind the content.

**Motion.** One stable node with CSS transitions: in = opacity + scale from `--press-scale`, `--dur-cross-off`
ease-out; hold `--dur-highlight-hold` (2200 ms) after the latest change; out = opacity + scale, `--dur-highlight-fade`
(600 ms) ease-out. A second change during the hold or the fade retargets. Reduced motion: 150 ms fades, no scale.
Nothing waits on `transitionend`.

**Actions.** None; it never takes a pointer.

**Accessibility.** `aria-hidden`; the receipt already announces the change.

**Path.** `src/design-system/components/ChangeHighlight.tsx`.

**Web-transfer notes.** Never review it on a lone row: the contrast with the neighbours is the contract.
One acknowledgement per change per surface (no toast for the same change).
