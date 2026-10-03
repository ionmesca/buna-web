# Five seams, two adapters each

Status: accepted, 2026-10-03

The app has exactly five seams, each with a real and a test adapter: the Convex client (`ConvexReactClient`
or `FakeConvexClient`), auth (better-auth or `fakeAuth`), the chat stream transport (SSE or scripted),
voice (WebRTC plus the `agent/live:*` functions, or fakes) and the clock (real or fake). Domains never
import an adapter; the adapter is chosen in `src/main.tsx` and in test and story setup. Fakes ship in no
production bundle (`scripts/check-dist.ts`). No DI container, no repository layer, no `services/` folder,
no port of the Swift view models. A sixth seam needs a new ADR: one adapter is a hypothetical seam.
