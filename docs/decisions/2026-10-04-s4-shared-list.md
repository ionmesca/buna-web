# The shared list is a public read-only page with its own words

- Date: 2026-10-04 (S4)
- Context: Share hands out `/shopping/$shareToken`. Native has no reader for it; the backend's
  `shoppingLists:getByShareToken` returns the list, its lines and the household's name, or nothing
  when the link was turned off.
- Decision: The page sits outside the app frame and needs no session. It shows "Shopping list",
  the household's name, and the same sections and rows as Groceries with nothing to press: a row
  is a list item whose checked state is a mark plus ", checked" for screen readers. Amounts follow
  this device's units lens. A dead link says "This link doesn't lead to a list" and "It may have
  been turned off. Ask whoever shared it for a new one." Failure says "Couldn't load this list"
  with Retry.
- Consequence: Web-only copy, written to the house rules. If native gains a reader, it should
  adopt these words or replace them here.
