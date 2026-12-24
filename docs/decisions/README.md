# Decisions

Where the web app deliberately behaves differently from the native app, or a choice that would
otherwise be questioned again. One file each: `<date>-<slug>.md`, with the date, the context, the
decision and its consequence. Choices that are hard to reverse are ADRs (`docs/adr/`) instead.

## Reading the older ones

The first version was built in October 2026 as parallel packages, and those files (and some code
comments) use their codes. The branches they name (`release/web-v1`, `pkg/<code>`) are finished:
work branches from `main` now. "The Lead" is the maintainer who merged the packages. Swift file names
belong to the private native app.

| Code | Package |
|---|---|
| P0.1 | Scaffold and checks |
| P0.2 | Design system |
| P0.3 | Backend adapters, actions and the fake backend |
| P1 | App shell and routing |
| S1 | Session: sign-in, owner claim, invites |
| S2 | Onboarding |
| S3 | Plan |
| S4 | Shopping and pantry |
| S5 | Library and import |
| S6 | Read (the recipe page) and measures |
| S7 | Cook and Done |
| S8 | Chat and Ask |
| S9 | Voice |
| S10 | Settings and household |
| B1 | Local and preview backends for tests |
| POL | Polish pass across the screens; POL F54 is its finding 54 |
| INT, G0 | Integration, and the gate before the screen packages started |
