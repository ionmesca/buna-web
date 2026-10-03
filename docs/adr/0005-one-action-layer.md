# One action layer for every change

Status: accepted, 2026-10-03

Every user-initiated change is an action: a name, title, description, Zod input, effect, risk and confirm
policy, plus a lazily loaded handler. Buttons, menus, shortcuts, the command palette, + sheet tiles,
Playwright and, later, WebMCP tools all call the same runner, which parses input, confirms, runs, maps
errors to copy and acknowledges (toast, Undo). Components never call Convex mutations directly.

Names reuse the backend's MCP tool vocabulary when the job matches (`toggle_shopping_item`,
`replace_slot`), so a browser agent meets the words it already knows; web-only verbs follow the same
`verb_noun` shape. A matching name promises the same job and a compatible input, not the MCP router's
`replayKey` replay semantics: browser writes get idempotency from the backend's own keys, through an
`operationId` per user intent that is reused on retry. An action that is aborted before dispatch reports
`not_sent`; a lost answer after dispatch reports `unknown`, never a false success.

Rejected: per-component mutations (no single place for undo, errors, confirmation or agent exposure).
