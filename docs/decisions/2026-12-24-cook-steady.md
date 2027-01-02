# Cook holds still, names what is next, and shows a live call

2026-12-24.

**Context.** A step change in Cook swapped one element for another, so a photo could load again and a card
could change height while it moved. The other steps were dimmed with opacity, below the contrast minimum, and
the wheel could not take the keyboard. A call that was still live could not be seen from Cook, whose cover
hides the bar that shows it.

**Decision.**

- **One card per step** (`StepCard.tsx`), drawn in full from the start. Being current is paint only: the plate
  and the step's words fade over 200 ms. The small things in the chips change at once, since a dozen more fades
  cost frames in the middle of the glide.
- **The wheel glides** (`glide.ts`). The scroll lands at once, and a transform on the column runs the house
  spring from where the cards were seen. A second press carries on from there at the same speed, a hand
  stops it there, and a key or reduced motion skips it (ADR 0014).
- **The reading line** is a tenth of the way down under the chrome, where the iPhone's first card rests, on
  every width. A card too tall for it rises, but never under the fade below the chrome.
- **Dimmed is a colour.** Steps to come wear the placeholder ink, which passes 4.5:1 in both themes; only their
  pictures use opacity. The wheel is a named, focusable region, and the ring falls on the current step.
- **A timer goes by its step** ("Step 1"), or by its own name when another dish left it running: its step number
  would point at the wrong card. This is the iPhone's rule, and the spoken name and the timer's menu follow it.
  When a step has several timers they go by their own names too; the iPhone says "Step 4" for each, which does
  not tell them apart. It replaces point 2 of
  [the timer chips](2026-10-04-int-cook-timer-chips.md), which kept the prototype's names, and the phone's
  roomier single chip in point 3: one size now, so the timers can share Next's row.
- **The next dish is named** by a line with its picture and time, on phone and desktop. Between dishes ✕ and
  the dots stay, and the button says which dish it starts.
- **A live call shows in Cook, between dishes and on Done** (`VoiceDock`). Its face opens Mute and End, which
  tuck away after 4 s unless a pointer or the keyboard is on them. On a phone the timers then keep a row of their
  own, so opening the controls moves nothing.
- **Done uses the shared `FeedbackControl`**, as [planned](2026-10-04-s7-cook-ui.md). Cook's own
  `FeedbackForm` is gone. The shared control learned the last note, the failed save and the Esc hint.

**Since 27 December 2026** ([one system](2026-12-27-one-system.md), 11 to 13) the plate of the current step is a
flat ground, the reading line stands just under the chrome, a phone's timers have rows of their own over Next, and
˅ and Esc put the cook down.

**Consequence.** What floats over any page now has two measures from Cook: `--cook-stack-clear` (the timers and
Next) and `--content-right` (the ingredients rail). Voice's reply rests above the one and centres beside the
other. A dimmed step's words are darker than the iPhone's 45%, on purpose.
