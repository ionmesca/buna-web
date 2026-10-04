# The Plan screen's shape on the web

- Date: 2026-10-04 (S3)
- Context: Native's Plan is `ThisWeekView` (Week and History tabs in the navigation bar). The web
  frame (`ScreenFrame`) has a title and an actions slot; the prototype says "Upcoming".
- Decision:
  - The tabs read "Upcoming" (badge: suggested meals) and "History", as in the prototype, and sit in
    the screen body under the title with the filters, the List/Grid switch and "+" on their row.
  - A row names its day relative to today within a week ("Tomorrow", "Wednesday") and by date beyond
    it ("Tue 20 October"), so week three never reads as next Tuesday.
  - "Let's plan your week" runs `open_ask` (Ask opens, no draft), as native opens Chat with none.
  - The Plan's "+" has "Add a meal" (the plain + glyph, as native). Native's next two tiles are not
    Plan's to add: "Plan ahead" (sparkles) opens Ask with "Plan the next few days" typed in, which
    needs a draft on `open_ask` (shell and S8), and "Import" (link) is the Library's import door
    (S5). Both are for INT's "+ tiles match native" pass.
  - The meal sheet is a URL: `?meal=<slotId>` or `?meal=<slotId>:<dishId>`. A row opens its recipe
    at `/recipes/<slug or id>?slot=&dish=` and Cook at `/recipes/<slug or id>/cook?slot=&dish=`.
  - Reaching the end widens the window by a week, like native; a placeholder row shows only when a
    week takes longer than the skeleton grace, and a failed widening says "Couldn't load more days"
    with Retry.
  - In the meal sheet, "Remove from plan" is a centred destructive line under "View recipe", as on
    native; a cooked meal has no Remove (the backend refuses it).
- Consequence: The one naming difference from native is "Upcoming" for "Week"; if the owner prefers
  native's word, it is one string in `PlanScreen.tsx`. The rest mirrors native.
