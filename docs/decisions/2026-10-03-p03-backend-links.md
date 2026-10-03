# Backend links that are not ours render as text

- Date: 2026-10-04 (P0.3)
- Context: Plan 1.7: ids first, then known heybuna.com paths, then other links as external.
  Agent replies can carry links from imported or searched content.
- Decision: `links.ts` renders as plain text: non-http(s) schemes (javascript, data, vbscript,
  file), any host with a punycode label, any host containing "heybuna" that is not heybuna.com or
  this install's own origin, and relative paths we do not route. Unknown heybuna.com paths open
  outside like any web link. Install origins come from `BUNA_CONFIG.appUrl`.
- Consequence: A look-alike link is visible but not clickable. Chat (S8) renders `AppLink` kinds
  and never builds hrefs itself.
