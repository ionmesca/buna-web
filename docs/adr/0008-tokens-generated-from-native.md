# Design tokens are generated from the native app

Status: accepted, 2026-10-03

The native app's asset catalogue, `Theme.swift`, typography and icon manifest are the source of truth.
A maintainer command refreshes committed snapshots in `inputs/` (with source commit and hash in
`inputs/SOURCES.json`); generators turn those into `tokens.css` and `tokens.ts`, and `bun run check`
proves the outputs rebuild byte for byte from `inputs/` alone, so a clean clone needs no native checkout.
Raw native colours are copied exactly and never nudged; where a native pair fails WCAG AA on the web, the
web composes a passing variant from existing tokens and logs a decision. Web-only tokens carry a reason.
Native motion values stay raw; browser springs and CSS `linear()` curves are conversions, proven by
sampling the step response, and any approximation that misses is recorded here rather than called parity.
