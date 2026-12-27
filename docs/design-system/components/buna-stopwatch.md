# BunaStopwatch

**Purpose.** The b as the stopwatch of a timer that was started, in Cook's timer chips. One that waits
has the plain `timer` icon. Native `BunaStopwatch`.

**Props/data.** `height` in CSS pixels, `state`, and `left`, the share of the time that is left, 0 to 1.

**States.** Running: blue, its top up, the line in its belly
running down. Paused: yellow, its top pressed, two bars. Done: green with a tick.

**Motion.** The top goes up and down like a button (snappy) and the tick draws itself once. The line
steps with the clock's digits, so nothing animates in between. Reduced motion: no movement.

**Accessibility.** Hidden: the chip's name says the timer, its state and its time.

**Path.** `src/design-system/components/BunaStopwatch.tsx` (story beside it).
