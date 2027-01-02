# The Plan asks for the next dinner, and the green button is the next thing to do

2027-01-02. Goes on where [onboarding](./2026-12-28-who-plans-with-you.md) ends: the first evenings with Buna.

**Context.** Somebody who skipped the onboarding, or whose planned dinners ran out, came to an empty week: a laid table
and two buttons that both led somewhere else. And nothing led from a planned dinner to the shopping, or from a cooked
one to the next. A tour would explain it all at once, before any of it is needed.

**Decision.**

- **An empty Plan asks one thing: "What's for dinner tonight?"** One dish in the middle, the next ones a swipe away, and
  one button that has it. There are no tabs until something was planned here.
- **The ask goes on to the next evening**, small, under the last planned day, in the card beside the list and in an open
  evening's sheet. It stops at three dinners in a row. From 21:00 it starts with tomorrow. A skipped evening is passed
  over; opened by itself it still asks, and the new dinner takes the skipped one's place. An open evening *before* a
  planned one is somebody's choice, and nobody asks (`asked.ts`).
- **The next evening's button comes up under the same finger**, so it takes no press for 0.8 seconds.
- **Their own dinners first**, never cooked and cooked again in turn, without what is planned, was just eaten or was not
  liked; one with only a picture of its ingredients comes last. Buna's dishes fill up to eight, and none that somebody
  can't eat (`offer.ts`). The last place is one of their own, from a link or a photo.
- **Every dish is round and turns, whatever picture it has.** One that Buna has cut out stands on its own plate, any other
  photo is a full circle, and both roll in and come to rest upright. The two stand side by side. (The first version, live
  for a morning, showed all of them as square cards as soon as one had only a photo.) The last place is a clean plate with
  a plus. A photo takes the corners of its row's picture on the way to its evening.
- **From one dish to the next only the dish and its name change.** There is always room for a name of two lines, for the
  note about what Buna can't check (once it is known that there is one), and for the longer of the button's two words. On
  a short phone the dish is smaller, so that the green button stays above the bar.
- **Before the first dinner the shopping comes first.** While nothing was cooked here and nobody has ticked anything on a
  list with something on it, the green button under tonight's dinner is "Shopping list", and Cook stands quiet beside it.
  Then Cook is green, as ever. One green button at a time: tonight's dinner, then "Keep these", then the ask
  (`nextUp`). On a device that has ticked before, the list never comes first again.
- **The list is shared in words the first time.** "Share the list" stands by the bag until the first tick on this
  device; after that it is the icon in the header. Nobody is asked who goes: it can be both of them, or a friend.
- **"Ask Claude to plan the rest" is a ready message**, with what the household loved in it, for the agent it has
  connected. What comes back is Suggested, and "Keep these" under the last of it keeps everything that isn't
  half-decided and clashes with nobody's allergy.

**Consequences.** `PlanAheadSheet` is part of the shell whether or not this Buna has an assistant of its own. What the
shopping list knows reaches the Plan through its host (`FreshList`), not through an import. An evening that gets or loses
its dinner keeps the keyboard: the focus goes on to the next ask (`toTheAsk`). The demo's `?demo=tonight` has nothing
planned after today, and its `?demo=new` gets the groceries of a dinner when it is planned, as the backend does.
