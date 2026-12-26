# Signing in through this site's own origin

How the web app reaches Better Auth, and what a deployment needs for it. The backend side (the
Convex Better Auth component, the providers, email codes) is in the backend repo's
`docs/auth/web-sign-in.md`.

## Two routes

`src/backend/config.ts` picks one, from `window.BUNA_CONFIG.auth` or else the build's
`VITE_BUNA_AUTH`:

- **`same-origin`**: the browser talks to `/api/auth` on this site. `api/auth.ts` (a Vercel
  function; the Vite dev and preview servers proxy the same path) passes each request to the Convex
  site and names the site it came from in `x-better-auth-forwarded-host` / `-proto`. The session is
  an ordinary HttpOnly cookie on this site, so Safari's seven-day storage wipe no longer signs people
  out, and no script on the page can read it.
- **`convex-site`** (anything else, and the default): the browser talks to the Convex site directly
  and the crossDomain client keeps the session in `localStorage`, sent as a header. Self-hosted
  installs that serve `dist/` without `/api/auth` stay here.

The client in `src/backend/auth-client.ts` drops the crossDomain plugin in `same-origin` mode: with
it, the server would move the cookie back into a header.

## Google and Apple

Their redirect URI is still the Convex site (Better Auth's `baseURL` there), so nothing changes in
either console. After the provider, the Convex site sends the browser back here with a one-time token
(`?ott=`). `restoreSocialReturn` (`src/backend/auth.ts`) exchanges it through `/api/auth`, which sets
the cookie on this site. The exchange needs this site's origin to be exactly in the backend's trusted
origins (`SITE_URL` plus `BUNA_WEB_ORIGINS`). The token is taken only in the tab that started the
sign-in, which marks itself in `sessionStorage` just before it leaves (`auth-social-start.ts`);
anywhere else it is dropped from the URL unused, so a sent link cannot sign someone into another
account.

## Email codes and One Tap

`send_sign_in_code` and `sign_in_with_code` run Better Auth's email OTP; `sign_in_google_one_tap`
sends the ID token Google One Tap hands the page to `/one-tap/callback`. `signInOptions:get` says
which of these the deployment offers, and the sign-in screen shows only those. One Tap loads
Google's script only when the deployment names a client id and nobody is signed in.

## Moving existing sessions

Someone signed in before `same-origin` has their session in `localStorage` (`better-auth_cookie`).
On their first visit after, `src/backend/session-handover.ts` sends it once to
`/api/auth/buna/adopt-session` as a Bearer token, which answers with the same session as a cookie,
then clears the stored copy. Nobody is signed out by the switch. Only a browser with a stored copy
loads that module.

## A read that fails is not a sign-out

A session read that gets no answer, a timeout, a rate limit or a server error is retried (after 1,
3 and 8 seconds) before the gate shows sign-in (`src/backend/auth-session.ts`). Only a 401 or a clean
empty answer means signed out.

## What a deployment needs

- Vercel: `vercel.json` builds with `VITE_BUNA_AUTH=same-origin`. The function needs
  `VITE_CONVEX_SITE_URL` or `VITE_CONVEX_URL` at run time (`BUNA_AUTH_UPSTREAM` overrides both).
- Convex: this site's origin in `SITE_URL` or `BUNA_WEB_ORIGINS`, exactly.
- Locally: `VITE_BUNA_AUTH=same-origin` in `.env.local`; `bun run dev` proxies `/api/auth` to the
  local backend's site port.

Turning it off is taking `VITE_BUNA_AUTH` out of `vercel.json`'s `buildCommand` and deploying:
people moved to the cookie sign in once more, nothing else changes.
