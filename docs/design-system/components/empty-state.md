# EmptyState

**Purpose**: the one empty-state composition: a calm drawing or glyph, a title, an optional
teaching line, an optional action. Empties name the agent's role, never a dead "Nothing here".

**Props/data**: `<EmptyState doodle? icon? large? title message? action? reveal? className? />`.
`doodle` (quiet look, 96 px, or 120 px with `large`) or `icon` (the glyph at native's 32 px).
Native places drawings on five screens only: Plan `pot`, Shopping `tote`, Pantry `jar`, Library
first run `cookbook` (large), Cooked `bowl-steam`. Copy comes from the caller. 80 px of air
above by default (native `topInset`); override with `className`.

**States**: static on route entry (a fade after an instant room switch reads as lag).
`reveal`: the list just emptied in place: words and drawing rise in together, opacity +
`translateY(var(--rise))` over 200 ms `ease-out`; reduced motion makes it a plain fade.

**Actions**: none of its own; `action` sits below the words with 20 px above it and keeps its
own focus stop.

**Accessibility**: the drawing or glyph is hidden; the title and line are plain text.

**Paths**: `src/design-system/components/EmptyState.tsx`; native `EmptyState.swift`.
