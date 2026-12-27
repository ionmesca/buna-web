# Cook's timers can be paused, and wear the b as their stopwatch

- Date: 2026-12-27 (owner)
- Decision:
  1. A timer that waits has the plain timer icon. Started, the b is its stopwatch: blue while it runs,
     yellow while it is paused, green with a tick when it is done. Blue stays the colour of information.
  2. Pause is the first of a running timer's options, and Resume takes its place while it is paused.
     Both close the options. Add 1 minute works on a paused timer too.
  3. A paused timer keeps the moment it was paused (`pausedAt`). Its time is counted from there, and
     resuming moves its end by as long as it stood. Timers still live on the wall clock.
- Consequence: a paused timer rings no alarm, still asks "Stop cooking?" on the way out, and does not
  keep a cook alive after 12 hours, because nothing on it is counting.
