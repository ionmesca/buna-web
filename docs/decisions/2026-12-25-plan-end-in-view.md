# The Plan's end, when it is already in view

2026-12-25.

**Context.** A short Plan has its end in view the moment it opens. Each answer re-armed the end's sentinel,
still in view, so the window reached again: a household with nothing planned walked from 7 days to the
26-week cap in 25 asks on every open, and each ask outlasted the 150 ms placeholder grace, so a loading row
flashed under the end 26 times. Native walks the same way (`PlanForwardHorizon`), but shows nothing while it
loads. The end itself read as a run of "Nothing planned" lines and a grey "Nothing planned after …".

**Decision.**

- **One ask past an empty week.** A reach right after a week that brought nothing new goes straight to the cap
  (`machine.ts`); weeks that find meals still widen a week at a time. A failed jump rolls back to the last good width.
- **A placeholder only for someone waiting.** The loading row shows when the person scrolled the end into view,
  and stays while they wait there; a window that widens with its end already in view does it quietly.
- **The end shows when it is the end.** The calendar and its button come once the window is as wide as it goes, so
  a meal found further out never pushes them down. They arrive once, with the list's own motion.
- **The end is a calendar and one button.** Empty days offer a quiet "Add a meal" where a dish would be. The list, on
  a wide window and on a phone, ends well below its last day on a spiral calendar with a day circled (`calendar` still
  life) over "Ask Buna to plan ahead" ("Plan ahead" where Buna has no assistant); so does a phone with meals today and none
  after. The owner chose it over a card and a callout. "Nothing planned after …" stays for screen readers.

**Consequence.** A quiet household opens the Plan in 3 asks instead of 26. One empty week can load up to 26
weeks of meals at once; the read returns only planned meals, so that is what the person would scroll through anyway.
