# IconButton

**Purpose.** An icon-only button. Native `PressHighlight` (chrome) and `PressableScale` (content).

**Props/data.** `aria-label` (required at the type level), `icon: IconName`, `register: "chrome" | "content" | "round"`
(default content; round shows its circle at rest and stands at the top of a phone's page), `size: "touch" (44) | "desktop" (30) | "adaptive" (44, 30 with a mouse)`, `shape: "circle" | "chip"`, `glyph?`,
`filled?` (the Fill glyph without `aria-pressed`), `shortcut?` ("mod+k", sets `aria-keyshortcuts`), `active?: boolean`
(a toggle: Fill glyph + `aria-pressed`; leave undefined for a plain action), plus any `<button>` prop.

**States.** Rest, hover (`fill-hover` wash, hover-capable pointers only), press, toggled (`active`), disabled
(static 40% ink, no hover or press). Glyph sizes follow the native 1.3 × font rule: touch `lg` (native 17 pt),
desktop `sm`.

**Actions.** `onClick`. Chrome press: a wash in the button's own shape (`chrome-press-wash`) + `--press-scale-chrome`
on the snappy press spring; the container never reacts. Content press: `--press-scale` + `--press-opacity`, 150 ms
ease-out. `round` presses like chrome, on the muted circle it already has.

**Accessibility.** Name from `aria-label`; the glyph is hidden. The name also shows to a resting pointer and to
keyboard focus (see [NameTips](name-tips.md)); callers do nothing. Global `:focus-visible` ring. 44 px target at touch
size. Reduced motion zeroes the scales through the tokens.

**Path.** `src/design-system/components/IconButton.tsx` (`@/design-system/components/IconButton`).

**Web-transfer notes.** Hover is new on the web; it is half the press strength and never on touch.
