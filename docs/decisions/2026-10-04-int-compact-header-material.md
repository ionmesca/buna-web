# The phone's compact header wears the page's cream, not the card-white chrome

- Date: 2026-10-04 (INT wiring)
- Replaced on 2026-12-24 by `2026-12-24-phone-frame-as-on-iphone.md`: the title stays pinned at full size,
  so there is no compact header.
- Context: Once the large title scrolls away, the phone frame's top bar (ScreenFrame) took
  `material-chrome`: card white at 78% over a blur. Rows scrolled under it showed through behind
  the small title (S8's report). Native's list header is a cream veil that holds near-opaque, so
  scrolled content is at most a faint ghost, and closes fully under Reduce Transparency (DESIGN.md,
  Edge dissolve).
- Decision: The compact bar takes `material-sheet`, the design system's warm material: page cream
  at 94% over the blur, solid page cream when transparency is reduced or blur is unsupported. No
  new token. The desktop header keeps its solid `bg-background` and hairline.
- Consequence: The bar reads as the page continuing rather than a white band. The web has no
  dissolving gradient under the bar (native's smoothstep tail); if the owner wants it, it is a
  pseudo-element on the same bar.
