# Five seams, two adapters each

Status: accepted, 2026-10-03

The app has exactly five seams, each with a real and a test adapter: the Convex client (`ConvexReactClient`
or `FakeConvexClient`), auth (better-auth or `fakeAuth`), the chat stream transport (SSE or scripted),
voice (WebRTC plus the `agent/live:*` functions, or fakes) and the clock (real or fake). Domains never
import an adapter. In the app the adapter is chosen inside `src/backend`, by one factory that reads the
runtime config and loads `src/backend/fake` only behind the dev or e2e flag (a dynamic import the
production build drops); `src/main.tsx` reaches it through the providers in `src/app` and never imports a
fake itself. Tests and stories pick fakes directly. `.dependency-cruiser.cjs` enforces this
(`fakes-stay-out-of-the-app`) and fakes ship in no production bundle (`scripts/check-dist.ts`). No DI container, no repository layer, no `services/` folder,
no port of the Swift view models. A sixth seam needs a new ADR: one adapter is a hypothetical seam.
