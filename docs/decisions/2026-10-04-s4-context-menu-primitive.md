# A ContextMenu primitive for a row's long-press and right-click verbs

- Date: 2026-10-04 (S4)
- Context: Native removes one grocery line from its long-press context menu. The design system had
  DropdownMenu but no context menu, and a row that is itself the check button cannot also be a
  menu trigger on click.
- Decision: `src/design-system/primitives/context-menu.tsx` wraps Base UI's ContextMenu with the
  same floating surface, pop motion and row styles as DropdownMenu, plus a destructive item
  variant. Its trigger suppresses text selection and the iOS callout so long-press opens the menu.
  It landed in its own `feat(design-system)` commit with a story and visual baselines.
- Consequence: Any domain can use it for secondary verbs on a row. Pantry rows keep DropdownMenu
  (tap opens the menu, right-click too) because a pantry row has no primary tap of its own.
