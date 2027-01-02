# One system for the phone and the desktop

Owner, 27 December 2026. The whole app gets one simpler, airier shape. This is its frame and shared parts; the
rooms follow one by one.

1. **The sidebar starts with the household.** Its name opens the household menu (Settings, Household,
   Agents, Shortcuts, Sign out). Search and + stand beside it, the people at the foot. It folds to a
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
14. **Shopping fills a bag.** What is ticked flies from its row into the bag, seven things look out of it, and
    under it stand the dishes the list is for, each in a ring that closes with how many things are left. A
    press on a dish leaves only its things in colour. On the desktop the bag has the card beside the list; a
    phone has it over the list, without the dishes. An empty list has its one picture and no bag.
15. **A thing on the list opens by itself**: how much of it, the dishes it is for, "Got it" and "Already have
    it", which also keeps it in the pantry, as one change with one Undo. With a mouse the row opens it and the
    check ticks. In a shop one thumb ticks, so on a phone the row does and only the picture opens the thing;
    the two buttons stay at its sheet's end, whatever scrolls. A dish pressed on the desktop reads over the
    thing's card (`/shopping?read=`) and the list stays; a phone goes to the recipe's page.
16. **The pantry is a shelf.** What is at home stands on it, staples first, four shelves on the desktop and one
    on a phone. A press on a thing there, or on the cart at the end of its row, says it is used up: it goes
    on the list, with Undo. The next thing moves into its place, so the second tap of a double tap does
    nothing. "Already in your pantry" closes the shopping list everywhere.

17. **The Library is a search, its rows and then everything.** Beside the search stand the funnel (the one
    filter since 2 January 2027, `2027-01-02-one-plain-library-filter.md`; before it, a sentence with gaps) and
    the cookie. The cookie, "Surprise me", breaks and gives one recipe out of those that fit; "Another one" gives
    the next. Under them stand the rows, one screen wide, and then everything. Cookie and rows come
    with the tenth recipe: before that the list is short enough to look at. A search puts the rows away.
    Collections are a tab.
18. **Add a recipe is one place.** `/library?sheet=import` takes a link or many, photos or a PDF, a recipe in
    words, or hands the question to Ask; under it is what is on its way, each with the one thing it needs
    (Look, Add the text, Retry), and what was saved this week. It has the card beside the Library, or is
    a sheet over it, and stays open after an add. It takes the place of the Imports page, whose address leads here.
    Only what was sent leaves its field; a review, a recipe over it or a visit to Ask leaves the rest as it
    was. Closed, it lets a lone link go and keeps staged photos for the next time. Closed or left while an
    import is being asked for, it is answered there all the same: what went in is not offered again.

19. **Settings takes the sidebar while it is open.** Its menu stands where the rooms were, under ‹ Settings,
    which leads back to the page it was opened from; folded it is icons, as the rooms are. The page itself is one
    narrow column. On a phone Settings is the list of its pages, one ‹ from the room behind it: no Done.
20. **Settings' pages are named for what they are about**: You (who you are, this device), Household, Food,
    Agents, Plan and payment, and This Buna for a self-hosted one's owner. Account is a page behind your name.
    What the household usually does is on Food; what only this device does is on You. The older addresses
    (`general`, `keyboard`, `preferences`, `connected-apps`) lead to the new ones and stay: mails, Buna's own
    pages for agents and bookmarks name them.
21. **Agents is what has access, and one button.** Each has its name, what it may do and when it was last used,
    and Disconnect behind ⋯. "Connect an agent" opens the card beside the page, a sheet on a phone: pick yours,
    follow its few steps with one thing to copy, and it says when the agent is in. The steps are in the address
    (`?connect=`), so Back undoes them. A mark stands only for an agent picked from Buna's own list, or
    for one whose site the backend proves (`provenHost`, exactly one of `src/lib/agent-sites.ts`); the name an app
    gave itself has its first letter. One that runs on the person's own computer says so: another program there
    can sign in with Claude Code's public description.
22. **Activity says who did what, with the dishes.** "Claude planned 3 dinners for Thursday", in the words and
    the day titles the Plan uses, with the dishes in pictures, which open beside the list. The backend sends
    what happened (`activityEvents:list`), not a sentence, and this app says it; a kind it doesn't know it
    leaves out. What one person did in a row is one line. Undo stands on what an agent did and on what was
    deleted, for as long as the backend offers it. Tabs narrow it to people or agents. A failed import is the
    Library's, under "On the way", and nothing here waits for anyone: no count, no unread mark. Buna goes by
    the sign of Ask Buna and an app by its first letter, as in point 21. Left for a recipe, the list is as it
    was on the way back, with every page it had, for the ten minutes a kept room's reads are held
    (`src/backend/kept-pages.ts`).
    On a self-hosted Buna, and in the demo, an agent's changes, cooks and collections are told; what people
    change on the plan and the list there is not, yet.

Sizes: `src/design-system/tokens/web-scale.ts` (`ROOM_TYPE`, `SECTION_TYPE`, `PHONE_BAR`).
