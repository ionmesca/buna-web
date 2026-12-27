# BunaStopwatch

**Purpose.** The b as a timer's clock, in Cook's timer chips. Native `BunaStopwatch`.

**Props/data.** `height` in CSS pixels; `left`, the share of the time that is left, 0 to 1, only while
time runs. The b takes the text colour, the line the ground's (`stroke-success-surface`).

**States.** Waiting: the whole b, in `resting`, quiet. Running: its top pops up like the button of a
stopwatch and the line in its belly runs down. Done: the whole b.

**Motion.** The top pops up once (snappy); the line moves with each second. Reduced motion: neither.

**Accessibility.** Hidden: the chip's name says the timer, its state and its time.

**Path.** `src/design-system/components/BunaStopwatch.tsx` (story beside it).
