# Plan polish: where the web Plan departs from today's native

- Date: 2026-10-04 (S3, polish pass after the vision review, findings F77 to F99)
- Context: The review found places where the web Plan was true to native, but the native
  behaviour was weak or did not fit a wide window. These choices carry over to the later web
  rebuild, so they are logged here, one per section.

## A skipped meal still ahead goes back to the plan (F83)

- Decision: On a future day, a skipped meal's sheet and menu offer only "Back to plan", as the
  primary action. "Cooked it after all" stays for today and past days.
- Consequence: This departs from native's skipped zone, which offers "Cooked it after all" even
  for a meal still to come. Native's own upcoming zone already says such a meal cannot have been
  cooked.

## Desktop Upcoming and History use day bands (F81)

- Decision: On a wide window the list follows the prototype (`planUpcoming`, `mealRowD`):
  - One sticky band per day, with its name, date, dish count and a + that adds a meal that day.
  - One 44 px row per dish: slot column, photo, title, Suggested, time column, status.
  - The next six days always show. An empty day reads "Nothing planned · Add a meal". After that,
    only days with meals show.
  - The list ends on "Nothing planned after …" and "Ask Buna to plan ahead".
  - When filtered, only the days with matches show, with no empty days and no end note.
  - The slot column narrows to its glyph while the Read pane is open.
  - A phone keeps native's Today and Upcoming groups.
- Consequence: The same rows (and their spoken names) serve both layouts, so tests and agents see
  one grammar.

## The setup card folds on a phone (F77)

- Decision: On the Plan on a phone, the owner's setup card shows its ring, title, count and the
  next open step. A chevron unfolds every step. A wide window and Settings always show every step.
- Consequence: Tonight's meal and every empty state stay above the fold.

## Tonight's planned meal offers Start cooking (F96)

- Decision: A quiet "Start cooking" follows Skip in the sheet of today's planned meal.
- Consequence: Native offers it only for yesterday's undecided meal. Tonight is when Cook mode
  helps.

## The empty Plan speaks of the days ahead (F99)

- Decision: The empty Plan reads "Your agent plans the days ahead here." Its link reads "Ask Buna
  to plan ahead", replacing native's "Let's plan your week". Buna plans a rolling horizon, never a
  week.

## The Plan's + has native's three doors

- Decision: The Plan's + offers "Add a meal", "Plan ahead" and "Import"
  (`PlusMenuPages.plan`):
  - "Plan ahead" is the shell's `plan_ahead` action. It is `open_ask` with "Plan the next few
    days" typed in, and the Plan's own links run it too.
  - "Import" is the Library's `open_import`. An action can now declare one + door per room, so
    one action serves both pages and is never listed twice.
