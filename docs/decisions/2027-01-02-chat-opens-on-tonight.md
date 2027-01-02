# Chat opens on tonight's dinner, and shows one talk

2027-01-02. What Chat looks like when it opens, and how it shows what Buna did. Replaces the dividers between sittings
and the "Buna remembers from here" line in the thread, and the empty room's suggestions from `agent/proactive`.

**Context.** Chat opened at the end of an old talk, however long ago that was, and somebody new to it did not find out
what there is to ask. What Buna planned was a stack of rows with words in them, each followed by more rows.

**Decision.**

- **Chat opens on the next dinner**: its picture, "Fish tacos tonight", and three things to ask, each a tap. Late in the
  evening, or once tonight's is cooked, that is tomorrow's. With nothing planned it asks "What's for dinner?". Somebody
  who has never asked anything has "What can you do?" first. The words are the app's own (`opening.ts`), no model writes them.
- **The thread is one sitting**, the one Buna answers from. A sitting ends after some quiet hours or with the day, by the
  backend's clock; whoever wrote in the last half hour keeps what they asked in front of them for that long, and what
  could not be sent stays until it is. What was said before is in History, under what was asked first.
- **New chat is offered when there is something to leave.**
- **A planned dinner is a plate** with its day's sticker, a tap from its evening. What followed from it (the list) is one
  quiet line. One run has one Undo, at its end; undone, its plates go pale where they stand.
- **Several suggestions stand side by side**, pictures first, and go on past the edge. One alone stays a row.
- **Used-up messages do not take the talk away**: it stays, and the way out takes the field's place.

**Consequences.** The round dish of Shopping is the design system's (`RoundDish`), since Chat shows it, too. Chat reads the
same three weeks of the plan as Shopping, for a receipt seldom knows what its dish looks like. A backend that keeps no
sittings has one long talk, as before. The demo opens with its last talk over; `?demo=plus&limit=messages` shows a talk
that ran out.
