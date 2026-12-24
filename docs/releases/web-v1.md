# Web v1 releases

How the first version was released, in October 2026. Today a change lands on `main` by pull request and
deploys from there. Back then `main` only fast-forwarded to a reviewed commit on `release/web-v1`, and
each promotion was recorded here:
the commit, what it holds, the checks that passed on it and the review that cleared it.

## 1. Scaffold, rails and agent docs (P0.1)

- Date: 2026-10-04
- `main` fast-forwarded from `84ca98e` to `f813c97`.
- Holds: `1780f9a` (scaffold), `6032d13`, `339bd4c` and `f813c97` (review fixes).

### Checks on f813c97

| Check | Result |
| --- | --- |
| `bun run check` | exit 0: Biome, `tsc -b`, dependency-cruiser, budgets, boundaries, stories, copy, generated drift (1 generator), leak-scan (117 files), 50 unit tests |
| `bun run check-dist` | ok (maps carry no source text) |
| `bun run storybook --smoke-test --ci` | passed (no stories yet) |
| `bun run test:e2e` | 2 passed: the app boots to a blank page on desktop Chromium and iPhone WebKit |
| `bun run dev` | serves the blank page (the e2e web server) |

### Review

gpt-6-astra, read-only, four rounds:

1. `1780f9a`: do not promote. 2 P0 (the Convex guard could be bypassed by a deploy key in the
   backend's env files; env files and credentials were committable), 9 P1, 2 P2. Fixed in `6032d13`.
2. `6032d13`: do not promote. The guard still missed dotenv's `NAME: value` form and verified its
   target after some writes; three checks had false positives. Fixed in `339bd4c`.
3. `339bd4c`: do not promote. `--deployment=<name>` reached the CLI; one destructuring false positive;
   one scan edge. Fixed in `f813c97`.
4. `f813c97`: promote.

## 2. The web app, end to end, for the private preview

- Date: 2026-10-04
- `main` fast-forwarded from `f813c97` to the commit that adds this entry, on top of `c6bd90c`.
- Holds every package on `release/web-v1`:
  - the session (owner claim, sign-in, invites)
  - onboarding
  - Plan (list and grid)
  - Shopping
  - Library and collections
  - recipe Read, Cook and Done
  - Chat, voice and the + sheet
  - Settings and self-host setup
  - shortcuts and the palette
  - the PWA
- The release-review fixes (rounds 2 and 3) and the polish pass for every room are included, along with the class-merge tables compiled at token generation (first load -5 KB).

### Checks on c6bd90c

| Check | Result |
| --- | --- |
| `bun run check` | exit 0, 1575 unit tests |
| `bun run check:ds` | exit 0, 97 story and 327 browser tests |
| `bun run check-dist` | first load 215.3 KB of 220 KB |
| `bun run test:e2e` (seeded lane) | 127 passed, 1 failed. Journey 1 on iPhone WebKit timed out after the dev server failed to load a module under machine load. A rerun of the journeys on iPhone WebKit ×3 passed 24 of 24. |
| `bun run test:e2e:pristine` | 15 passed |
| `bun run test:contract` | 36 passed |

### Review

gpt-6-astra, read-only:
- Whole release at `b127443` (xhigh): FIX FIRST.
  - P1: onboarding imports did not capture the household.
  - P2: text fields lost their focus outline in forced colors.
- Both were fixed on `fix/release-r3`.
- Delta `b127443..c6bd90c`: no new P0 to P2, MERGE.

Every merged branch had its own Astra pass. The per-branch verdicts are recorded in the merge commit messages.

### Known limits

- Voice: listed in `docs/decisions/2026-10-04-s9-voice-scope.md`.

## 3. The Splash shows on first load

- Date: 2026-10-04
- `main` fast-forwarded from `4299a73` to the commit that adds this entry, on top of `5c914df` (merge of `fix/first-paint`).
- A cold load showed a blank page for about 3 s while the first screen's code arrived. Session admission now runs in the root route's `beforeLoad`, so the Splash shows before any lazy route chunk loads, and a signed-out visitor goes to sign-in without fetching Plan.
- The session store refreshes an unobserved snapshot before admitting, so a sign-out in another tab during a route load is not missed (`8b16542`).

### Checks on 5c914df

| Check | Result |
| --- | --- |
| `bun run check` | exit 0, 1578 unit tests |
| `bun run check:ds` | exit 0, 97 story and 328 browser tests |
| `bun run check-dist` | first load 215.6 KB of 220 KB |
| `bun run test:e2e` (seeded lane) | 129 passed, 1 failed: journey 1 on iPhone WebKit, the same dev-server module-load failure under machine load as in section 2. A rerun of the journeys on iPhone WebKit ×3 passed 23 of 24. Journey 1 failed once more, from a test-helper race rather than the app: after Back to Library the URL changes while the Read page is still on screen, so `goRoom` taps a Back link that is then removed and waits until the timeout. Fixed on `fix/e2e-goroom` (`2368567`, Astra MERGE): `goRoom` retries after a stale Back link; journey 1 passed 5 of 5 on iPhone WebKit and the seeded lane passed 130 of 130. |
| `bun run test:e2e:pristine` | 23 passed, including the new first-paint journey |

### Review

gpt-6-astra, read-only:
- `14243f6`: FIX FIRST.
  - P1: a sign-out during a route load could leave a stale signed-in snapshot.
  - P2: the Settings harness gave the router no session.
- Both were fixed in `8b16542`. Re-review: no findings, MERGE.

## 4. Hosted sign-in, for app.heybuna.com

- Date: 2026-10-04
- `main` fast-forwarded from `06862b46` to the commit that adds this entry, on top of `22a1e75` (merge of `feat/hosted-auth`).
- The hosted edition offers Continue with Apple and Continue with Google, then email and password for accounts that already have one. There is no public email sign-up; the iPhone offers Apple and Google only. Self-hosted Bunas are unchanged.
- Callbacks are absolute on the app origin and keep the sanitised `next`, including `/join?token=...`. A failed or stalled provider return shows "That sign-in didn't finish. Try again." after at most 15 s; a timed-out return is aborted at the SDK, so nothing late can sign in.
- `public/config.js` sets `appUrl` to the page origin; agent links on that origin are trusted, and legacy paths map (`/recipes` list to `/library`, `/agent` to `/chat`). Cook and Done accept recipe slugs; unavailable recipes show the not-found screen.
- Production builds come from `main` through Vercel's Git integration, with the backend URLs set per environment (Production: the prod deployment; Preview: the preview backend).

### Checks on 22a1e75

| Check | Result |
| --- | --- |
| `bun run check` | exit 0, 1613 unit tests |
| `bun run check:ds` | exit 0, 103 story and 352 browser tests |
| `bun run check-dist` | first load 216.7 KB of 220 KB |
| `bun run test:e2e` (seeded lane) | 155 passed, 1 failed: the desktop ⌘K palette test saw the page behind it still fading in under machine load. `e2e/shell.spec.ts` on desktop Chromium ×3 passed 30 of 30. |
| `bun run test:e2e:pristine` | 23 passed |
| `bun run test:contract` | 36 passed |

### Review

gpt-6-astra, read-only:
- `6d215eb` + `e8971d0` (xhigh): FIX FIRST. P2: a failed provider return was silent. P2: an unavailable Done link loaded forever. Fixed in `4291d73`.
- Delta: FIX FIRST. P2: a stalled return locked sign-in indefinitely. Fixed in `9322003`.
- Delta: FIX FIRST. P2: a rejected late session could still install its cookie. Fixed in `e7c700c`: the timed-out exchange is aborted and nothing late is accepted.
- Delta: MERGE. P3, can wait: an optional SDK `needsRefresh` path could republish a session after an abort; no configured backend enables it.

### Known limits

- Live Apple and Google sign-in on the production backend is proven by the owner at cutover.
- Billing has no web surface yet; billing is dormant on production.

## 5. Cutover: app.heybuna.com is the default web app (2026-10-05)

- DNS: `app` CNAME at Namecheap to Vercel; certificate issued (Let's Encrypt).
- Vercel `buna-web`: protection moved to `prod_deployment_urls_and_all_previews`. app.heybuna.com is public; preview and per-deployment URLs still require Vercel sign-in.
- Providers: Google web client allows the `https://app.heybuna.com` origin; the Apple Services ID lists app.heybuna.com and the production API host. Callbacks stay on the API host.
- Production backend: `BUNA_APP_URL=https://app.heybuna.com`, so agent and tool links open the new app. `SITE_URL` stays heybuna.com for connector consent and billing.
- Old app retired in ionmesca/buna PR #197 (merge bb79d07a). heybuna.com keeps marketing, catalog, legal, account deletion, the bot page and connector OAuth pages; 14 old app routes answer 307 to the new app.

### Checks

| Check | Result |
| --- | --- |
| Owner signs in with Google on app.heybuna.com | works |
| Apple and Google sign-in start from the new origin (CORS + provider redirect) | pass |
| heybuna.com kept pages (13) | 200 |
| Old app routes (14, incl. join token, plan day + slot, shared list token) | 307 to app.heybuna.com |
| New app deep links (library, plan, recipe, join, chat) | 200 |
| Connector discovery and unauthenticated MCP | 200 and 401 |

### Known limits

- People who installed the old web app need to install it again from app.heybuna.com.
- A Mac that looked up app.heybuna.com before the record existed may need a DNS cache flush or up to an hour.
