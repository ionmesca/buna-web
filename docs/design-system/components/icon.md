# Icon

- **Purpose:** Every glyph in the app, by semantic name, drawn the way native draws it: Phosphor Regular at
  rest, Fill when active, with native's per-glyph optical scale.
- **Props/data:** `name: IconName` (130 native names, `src/design-system/icons/catalogue.gen.ts`);
  `active?: boolean` (Fill, only for the 14 names native fills; others ignore it); `size?: "text" | "xs" | "sm" |
  "md" | "lg" | "chrome" | "hero"` (16, 18, 20, 22, 28, 48 px; `text` = 1.3em, follows the text beside it);
  `label?: string`; `className?: string`. Colour is `currentColor`.
- **States:** rest (Regular), active (Fill). No hover state of its own; the control around it owns hover.
- **Actions:** none. Icons are never the click target on their own; wrap them in `IconButton` or a button.
- **Accessibility:** Without `label` the svg is `aria-hidden` (decorative beside visible text). With `label`
  it is `role="img"` with that name. Icon-only controls name the control, not the icon; `iconLabel(name)` gives
  the manifest's fallback name.
- **SwiftUI path:** `BunaNative/Theme/BunaIcon.swift`, `BunaIcon+Catalogue.swift`, `tools/icons/manifest.json`.
- **Web path:** `src/design-system/icons/Icon.tsx`; generator `scripts/tokens/icons.generator.ts`.
- **Web-transfer notes:** Never import `@phosphor-icons/react` outside `src/design-system/icons`
  (dependency-cruiser). A new glyph is a native manifest change first, then `bun run tokens:refresh`.
