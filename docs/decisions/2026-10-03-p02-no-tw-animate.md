# No tw-animate-css and no shadcn/tailwind.css

- Date: 2026-10-03 (P0.2)
- Context: shadcn's init adds `tw-animate-css` (`animate-in`, `fade-in-0`, `zoom-in-95` …) and
  `shadcn/tailwind.css`. Their curves and scales are stock, not native, and bypass the motion tokens.
- Decision: `app.css` imports only Tailwind, `tokens.gen.css` and `shadcn-compat.css` (shadcn variable names as
  Buna aliases). Enter and exit motion uses Base UI's `data-starting-style` / `data-ending-style` with the
  token durations, easings and distances.
- Consequence: `tw-animate-css` stays in `package.json` until the Lead removes it in a `deps:` commit; nothing
  imports it.
