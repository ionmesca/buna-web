# Cook keeps its own narrow reads; its fakes of shared functions stay in its fixture

- Date: 2026-10-04 (S7)
- Context: Cook reads `recipes:getById` (the Read page's query, S6), `mealSlots:listUpcomingCalendar`
  (Plan's, S3) and `cookLogs:listCookLogs`. There is no slot-by-id query, and Cook is a lazy room
  that must not load the Read page's code.
- Decision: `src/backend/schemas/cook.ts` parses only what Cook needs (steps, timers, readiness,
  ingredients, implicit supplies, cook count). Cook finds its meal by reading the calendar 14 days
  either side of today and picking the slot by id; a meal outside that window cooks as a single
  dish. The fake `cookLogs:*` functions live in `src/backend/fake/handlers/cook.ts` (registered);
  Cook's fakes of `recipes:getById` and `mealSlots:*` live in `fixtures/household/cook.ts` and are
  passed to `createFakeBackend` explicitly, so they never shadow S3's or S6's registered fakes.
- Consequence: If S6 also registers `cookLogs:listCookLogs`, keep one (the shapes match the
  backend). A shared recipe read model can replace Cook's later; the cook URL carries the dish
  (`?slot=<slot>:<dish>`) so finishing never needs the calendar.
