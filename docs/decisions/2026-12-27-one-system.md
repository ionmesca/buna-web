# One system for the phone and the desktop

Owner, 27 December 2026. The whole app gets one simpler, airier shape. This is its frame and shared parts; the
rooms follow one by one.

1. **The sidebar starts with the household.** Its name opens the household menu (Settings, Household,
   Connected apps, Shortcuts, Sign out). Search and + stand beside it, the people at the foot. It folds to a
   60 px row of icons with the button at its foot or `[`, and each icon then says its name.
   Folded it is icons only: the shopping count and the setup reminder wait until it opens.
2. **Activity is a place of its own on the desktop**, in the sidebar. On a phone it is in the household menu,
   behind the person's own picture, and ‹ goes back to the room it was opened from. The Library's header no
   longer has a door to it.
3. **A room's name is its menu on a phone.** What the room can do is behind the name with the small arrow:
   Plan ahead and filters, grouping and units, a new recipe or collection, cards or a list. A room that can do
   nothing more has no arrow. What applies stays in sight under the switch, each with its own ✕.
4. **The phone is an app in its own right**, so these sizes differ from native's until native follows: the
   room's name 34 px, the switch as wide as the page and 52 px tall, sections 20 px, rows 88 px with a 68 px
   picture (58 px for an ingredient), 44 px round buttons, a 66 px bar with 12 px between its two pieces.
5. **One kind of menu.** The glyph leads, the check stands at the end. On a phone it is a white sheet that
   floats 8 px from the edges and has no ✕. A sheet that holds content still stands on the screen's edge.
6. **Clear N checked** is at the end of the phone's shopping list, where the shopping ends, and behind the
   room's name.
7. **The Plan is one list again.** The view of three days across and its setting are gone; the list keeps its
   order. Beside it on the desktop stands the evening: the dish on a laid table, Cook, and the next seven days
   as b stickers. A planned day has its full colour and a white edge, a suggested one is pale, a free one is
   the light b. Without room for a second card (a phone, also on its side, or a window half as wide) the stickers
   stand over the list and a press opens that evening as a sheet.
8. **The calendar shows what was and will be cooked**, a month of dinners, in the list's place (`?view=calendar`).
   A day opens beside it, or as a sheet where the evening would. It replaces the row of days with a + in each.
9. **An empty Plan shows one thing**, the laid table. A dish without a picture lies on the same table as a clean
   plate; the drawn plates are gone.
10. **A dish that clashes with an allergy says so where it can still be changed**: as the second line in the
    list, under its name on the table, and over Cook's first step, in amber and as few words as "Mia: peanut".
    On the table Swap comes before "It's fine". Only a person can call it fine, for the clashes they saw; the
    backend finds them (`allergyClashes`) and keeps the yes. Cooked and skipped dishes carry none.
11. **Cook comes up over the page it was opened from and goes down to it again.** On the desktop it takes the
    page's card, with the sidebar folded and nothing beside; the ingredients stand at the right where the card
    is 860 px wide, else behind their button. A phone gives it the whole screen: 25 px words, the step at the
    top, at most four ingredients under them, the timers and Next as wide as the page.
12. **A cook can be put down.** ˅ or Esc leaves at once, without a question. Begun and not finished, it is in
    hand: a pill with its picture, its step and the timer that matters most leads back. The evening, and a
    computer's recipe, say "Back to cooking" too; what stands right by the pill (a phone's recipe bar, the
    list's own Cook) does not say it twice. Its timers ring on every page. ✕ on the pill ends it, and asks
    first only while a timer runs. Nothing running for four hours, the pill goes by itself. This browser
    keeps it (`src/lib/cook-in-hand.ts`), for the account that cooked. With two in hand, the one whose timer
    ends next has the pill and the other is a picture in it. A dish marked as cooked elsewhere leaves the
    pill once it has no timer. "Not yet" between two dishes puts the dinner down.
13. **How it was is one tap.** Done shows the dish, "Enjoy your meal", and "Loved it" and "Not again", each of
    which saves and leads back. A note is there for whoever wants one. ✕, or the browser's Back, leaves without
    an answer; the cook and a note already typed are recorded all the same, once. The same two buttons stand on the evening's table once its dish is cooked. The
    count of cooks and the drying rack are gone.

Sizes: `src/design-system/tokens/web-scale.ts` (`ROOM_TYPE`, `SECTION_TYPE`, `PHONE_BAR`).
