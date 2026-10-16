# Hosted sign-in

Date: 2026-10-04

## Context

The hosted cloud edition is moving to a dedicated app origin. The backend's primary web origin still serves retained consent and billing pages, so relative social callbacks would return to the wrong app. Self-hosted installs keep the password and token-gated account creation described in ADR 0012.

## Decision

Hosted sign-in offers Continue with Apple, then Continue with Google, then the existing email and password form for accounts that already have a password. Signed-out household invites offer the same provider buttons and a link to password sign-in. There is no public password sign-up, password reset or email verification UI in this change.

The button order follows the migration instruction. The native reference currently places Google first; labels and provider treatment follow native. Apple uses black on light and white on dark, with its logo. Google uses a neutral surface and its standard multicolour G. Both use the design-system Button and focus ring.

Visual review, 2026-10-04: the web provider buttons use Button's full capsule radius, matching the primary Sign in control in shape and height. This departs from native's card-radius rounded rectangles: native has no capsule button on that screen. The hosted web gate keeps all three controls in one pill-shaped family. Apple and Google fills stay as above. The quiet “or” divider has a centred hairline on each side, using the divider colour and hairline-width tokens; its spacing above and below stays unchanged.

The typed `sign_in_social` action sanitises `next` with the existing `safeNext`. The auth port sends absolute callback, new-user and error URLs on the current page origin, independently of the configured app URL. Callbacks land on `/sign-in?next=…`, a public route. The auth port removes the cross-domain `ott` token before the provider mounts, then uses the existing Better Auth client to exchange it, restore the cross-domain session cookie and await the refreshed session atom. This gives the screen progress and failure states without a second token exchange. Only a confirmed signed-in session lets SignInScreen follow `next`. Errors return to the same gate with `authError=1` and calm generic copy; the destination is retained for retry. During the exchange, the controls are disabled and the existing “Signing in…” busy state stays visible. An expired token, network failure or incomplete session shows “That sign-in didn't finish. Try again.” above the provider buttons, with `next` (including invite tokens) retained.

The whole return exchange has one 15-second deadline, including verification, session restoration and any replacement refresh. Every in-flight auth request combines its SDK cancellation signal with this deadline signal. On timeout, every request the return started answers as unauthorised, so the SDK's optional deferred refresh (`needsRefresh`) settles on no session too; the cookie bridge rejects late responses before they can write storage, any cookie/cache installed earlier in the incomplete exchange is removed, and the SDK session is cleared. The app stays signed out with the same inline error, usable controls and `next` retained. Late completion is never accepted. A reload stays signed out; an explicit retry starts fresh requests. On-time success follows the normal signed-in path and persists across reload.

Invites return to `/join?token=…` before ordinary onboarding. Joining remains a separate, explicit action on the existing invite screen. Self-hosted screens keep their password form and token doors with no social controls.

## Consequence

The backend must allow the hosted app origin and expose the edition query before cutover. Provider console registration and successful real Apple/Google journeys require the Lead's release verification. Automated tests use local backend sessions and intercept the provider boundary; they spend nothing and create no cloud accounts.

References: [Convex React SPA guide](https://labs.convex.dev/better-auth/framework-guides/react), [Google branding](https://developers.google.com/identity/branding-guidelines), [Apple sign-in guidance](https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple).
