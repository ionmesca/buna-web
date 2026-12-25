# Chat: distances that say who speaks, one loud result, and a scroll that lets go

2026-12-24.

**Context.** Every row of the thread stood the same distance from the next, each change was a card of the same
weight, a reply that streamed could pull back someone reading further up, and the composer wore a ring whenever
it had focus, which on a desktop is always. Some of Chat's code still served a phone sheet that nothing opens:
Ask on a phone goes to the Chat room.

**Decision.**

- **Three distances** (`rows.ts` names them, `Thread.tsx` draws them), as on the iPhone: 24 px where the
  speaker changes, 16 px between two things from the same one, 8 px between a reply and its own cards.
- **The main result is a card, what followed from it is one quiet block** on the surface ground, with small
  marks. Undo is a plain row under them, and it fades from Undo to Undoing to Undone where it stands.
- **Queued is said under the message that waits**, with a clock. It was a working line of its own, which jumped
  into a reply's place and out again.
- **The end is followed, never forced** (`follow.ts`). At the end, new text glides up to it. The first move up
  lets go, and coming back down takes hold again. Sending goes to what was sent. Reduced motion lands at once.
- **A way back down** (`Newest message`) shows when the end is more than 240 px away. The iPhone has no such
  button: its status bar and flick cover long threads, a mouse has neither.
- **No ring on the composer** at rest, after a click, or when it takes focus on arrival. The caret says where
  typing goes. The Tab key draws the text field's focus line, since it has to show where it landed. A touch
  screen never opens its keyboard on arrival, at any width.
- **Replies keep a reading measure** of 65 characters, and headings, nested lists and numbering that a list
  picks up again after a blank line are drawn as written.
- **A call's pill opens its own room** above the composer in one motion, and gives it back the same way.
- The phone sheet's branches are gone.

**Consequence.** A row's distance is part of the row, so anything new in the thread says what it stands under
(`part`, `row` or `turn`). A row that arrives while the thread is open enters once; the rows a thread opens with
are simply there.
