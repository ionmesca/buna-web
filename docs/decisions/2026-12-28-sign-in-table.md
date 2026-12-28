# Signing in is dinner for five

2026-12-28. Changes how [the sign-in page](./2026-11-23-s1-web-sign-in.md) looks; how signing in works stays.

**Context.** The first page of Buna somebody meets was a card in the middle of nothing. It should be roomy, and fun,
and stay quick.

**Decision.**

- **The form stands straight on the page**, with no box, beside the table on a wide screen and above it on a phone.
  Google and Apple look the same: white with black, light page or dark, because Apple allows no black button on dark.
  The other session pages keep `AuthPage`'s card.
- **One idea: guests wait at a table, and signing in brings dinner.** They watch the letters of the address, shake their
  heads at a refusal, and knock with their forks while the mail is on its way. Every digit of the code is a dish; Google
  and Apple bring all six. On a self-hosted Buna they shut their eyes for the password, and two peek when it is shown.
  The snail sets off with the mail and is last.
- **Nothing waits for the table.** It is hidden from screen readers, hears only of counts and steps (`TableMood`), and
  reads no further into a field than where its last letter stands. With reduced motion everything is simply there.
- **The code step has no button.** The sixth digit signs in, typed or pasted, also "123 456". While it is checked the
  digits stay, can't be edited, and the page says "Signing in…". Six digits typed while a new code is being asked for
  sign in if that request fails.
- **One way in at a time**, and once somebody is in, the page stays as it is until the next one is here.
- **Only somebody sent by an agent** (`/authorize`) reads "New here? Signing in creates your household."

**Consequences.** The pictures (`public/art/guests`, about 300 KB) load after the form. The eyes are drawn by the page, so a
guest repainted without eyes needs only their places in `guests.ts`. `?demo=door` opens the page on the demo.
