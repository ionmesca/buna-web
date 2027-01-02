# Cook's timers can be paused, and wear the b as their stopwatch

- Date: 2026-12-27 (owner)
- Decision:
  1. A timer that waits has the plain timer icon. Started, the b is its stopwatch: blue while it runs,
     yellow while it is paused, green with a tick when it is done. Blue stays the colour of information.
  2. Pause is a round button on the running timer, where Start stood, and Resume takes its place while
     it is paused. The name stands over the time, so both fit beside Next on a phone. The rest of the
     chip opens Add 1 minute, which works on a paused timer too, and Stop timer.
  3. A paused timer keeps the moment it was paused (`pausedAt`). Its time is counted from there, and
     resuming moves its end by as long as it stood. Timers still live on the wall clock.
- Consequence: a paused timer rings no alarm, still asks "Stop cooking?" when its cook is ended from the pill,
  and does not keep a cook alive after 12 hours, because nothing on it is counting.
