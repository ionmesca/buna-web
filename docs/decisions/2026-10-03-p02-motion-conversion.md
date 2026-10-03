# Native springs become CSS `linear()` curves paired with their settle time

- Date: 2026-10-03 (P0.2)
- Context: Native motion is SwiftUI springs (`.snappy(duration:)`, `Motion.progress`) and curves.
  Only `progress` exists as a named spring in native `Motion`; the scout's `celebration` spring is gone.
- Decision: Each spring is converted exactly (stiffness (2π/r)², damping 4πζ/r, mass 1). CSS uses one
  48-point `linear()` curve per damping ratio (`ease-snappy`, `ease-progress`) with a per-spring duration
  (`--dur-snappy-<name>`, `--dur-spring-progress`) equal to the analytic settle time (|x−1| < 0.001). Tests
  sample the curve against the analytic step response (within 0.01) and motion's spring generator
  against both; motion's own `done` time uses a different rule, so settle is checked against the analytic
  time, not motion's. Native durations stay raw (`--dur-press` …). Reduced motion: every duration ≤ 150 ms,
  the tally draw is instant, every distance and scale token goes neutral.
- Consequence: CSS transitions use `duration-(--dur-snappy-expand) ease-snappy`; JS uses `spring(name)`
  from `src/design-system/motion.ts`. `scripts/check-motion.ts` bans stray curves, `transition-all`,
  `ease-in`, scale from 0 and behaviour in animation-end events.
