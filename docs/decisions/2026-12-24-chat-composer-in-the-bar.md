# On a phone, Chat's composer stands in the tab bar's row

2026-12-24.

**Context.** The Chat room stacked its composer on the tab bar and the + circle: two rows of glass and two
pluses under every conversation. The iPhone has one row there, a rooms button and the Ask pill.

**Decision.**

- **The tabs draw back to one button** (`RoomTabs.tsx`), 62 px wide, with the room's own icon and a small
  chevron, and the composer takes the rest of the row in the bar's glass and height. The same capsule changes
  size, so the icon you tapped is the icon that stays.
- **The button opens the tabs again** over the row, with the + beside them, and the composer steps aside. A tab
  goes there. Chat's own tab, a press anywhere else or Esc puts the composer back.
- **While the field has focus** the button slides out and the composer runs edge to edge. Its lines are
  measured again as its width changes.
- **The + circle steps aside in Chat**, as on the iPhone. Its sheet has no doors there, only a second Ask
  field. A photo and an import are in the composer's own +, and voice is in its last slot.
- **The composer stands on the keyboard** (`keyboard.ts`): what the visual viewport says is covered moves it up,
  and the thread ends above it.
- **A staged photo and a call's pill stay above the row**, full width. The iPhone turns the pill itself into the
  call's face. Here they are two elements, as [voice in Chat](2026-10-04-s8-voice-in-chat.md) decided.
- A past chat, and Chat while it is off, have no composer, so they keep the ordinary bar.

**How the two sides meet.** Chat already says in screen context which frame it is in and whether its gate is
open. The shell reads that and nothing else. The other way, `shell.css` says where the row starts
(`--chat-row-start`) and when the composer steps aside. Chat alone, as in the stories, simply fills the row.

**Consequence.** Another room is two taps away from Chat, as on the iPhone. `--chrome-footprint` is the
composer's height while it is up, so toasts rest above it, and `Newest message` rests above a toast.
