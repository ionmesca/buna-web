# Web sign-in: Google first, a code by email, the password one tap away

- Date: 2026-11-23 (Session)
- Context: Native's sign-in gate offers Apple and Google. Hosted web showed Apple, Google and an
  email and password form that almost nobody can use: hosted Buna has no sign-up or reset by
  password, so only the App Review account has one. The session lived in `localStorage` through the
  crossDomain client, which Safari wipes after seven days without a visit, so people were signed out
  for no reason they could see (docs/auth/same-origin.md).
- Decision: hosted web shows Google, then Apple, then "Email me a code" (a six-digit code by email,
  which makes the account on first use), with "Sign in with a password" as a quiet link below. The
  screen shows only the ways in `signInOptions:get` reports, marks the one this browser used last
  ("Last used", kept on the device), and offers Google One Tap where the deployment names a client
  id. Self-hosted web keeps its email and password form first, with codes after it if that install
  sends email.
- Departures from native: Google comes before Apple (most web visitors are not on an Apple device,
  and Google is the fastest way in there); the email code is web only for now; One Tap is web only.
- Consequence: the password form no longer leads the hosted page. The browser tests in
  `src/domains/session/ui/session.browser.test.tsx` cover the new order, the code steps, a wrong
  code, "Last used" and a deployment that offers fewer ways in.
