# Static SPA: Vite, React and TanStack Router

Status: accepted, 2026-10-03

Every server concern (auth routes, the agent, voice minting, MCP, REST) already runs on Convex, so the
web app is client code that builds to static files: Vite, React 19, TanStack Router file routes with
Zod-validated search params, plain `convex/react`, the better-auth cross-domain client, Tailwind 4,
`motion`, Bun, Biome, Vitest, Storybook and Playwright. A self-hoster serves `dist/` from anywhere.

Rejected: Next.js (its server features do nothing behind a login, and it is the private app's stack we
must not copy), TanStack Start (SSR and server functions we do not need), TanStack Query (Convex is the
store), a global client store for server data.

Versions are the latest stable at scaffold time, recorded exactly in `package.json`
(`scripts/check-budgets.ts` refuses ranges). Deliberate pins:

| Package | Pin | Reason |
|---|---|---|
| `better-auth` | 1.6.23 | `@convex-dev/better-auth` 0.12.x needs `>=1.6.11 <1.7`; the backend runs 1.6.23 |
| `@convex-dev/better-auth` | 0.12.3 | matches the backend |
| `convex` | 1.46.0 (latest) | fall back to the backend's 1.44.x on any wire or fake-client problem |
| `typescript` | 6.0.x | what the shadcn Vite template writes; TypeScript 7 has no JS compiler API for Storybook and our checks |
| `@phosphor-icons/core` | 2.1.1 | the version the native icon manifest pins |
