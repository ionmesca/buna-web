# Theme and single-letter shortcuts are per-device shell preferences

- Date: 2026-10-04 (P1)
- Context: WCAG 2.1.4 needs a way to turn single-character shortcuts off; Settings (S10) also sets
  the theme. Neither is household data, so neither goes to the backend.
- Decision: `src/shell/preferences.ts` keeps `{ theme, singleKeys }` in localStorage
  (`buna.shell.preferences`), every read and write in try/catch, and applies the stored theme
  before the first paint. Two actions change them: `set_theme { theme: "system" | "light" | "dark" }`
  and `set_single_letter_shortcuts { enabled: boolean }`, phase `ui`, effect `write`,
  `agent: false`, no confirmation. `useShellPreferences()` reads the current values.
- Consequence: S10's General section runs the two actions by name; its route file passes
  `useShellPreferences()` values down as props, because a domain cannot import the shell. If more
  callers need them, the Lead can lift the module to `src/lib`.
