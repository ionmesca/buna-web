# One sign-in page, and the approval pages beside it

2026-12-28.

**Context.** People signed in at two addresses. This app had one page; heybuna.com kept another, for the
agents and terminal tools that ask to use a person's Buna. A person could be signed in at one and not the
other, and every change to sign-in had to be made twice.

**Decision.**

- **`/authorize` and `/device` live here.** They sign in through the app's own sign-in, so someone already
  signed in only answers. heybuna.com's old addresses send people on with the whole request.
- **They are open to the gate and ask for sign-in themselves.** They need neither onboarding nor a
  household: a new person gets one on the way, and meets onboarding when they first open the app.
- **Switch account signs out and comes back** through `/sign-in?switchAccount=1`, where Google asks which
  account instead of reusing the last one.
- **The page vouches for an app by where the answer goes**, never by the name it gives itself.
- **The list is never narrower than the grant.** A scope the page has no words for is shown by its own name.
- **An address's values reach the page as they were written.** The router read `?state=` as JSON, which
  rounds a long number and drops spaces; an app then gets back a state it never sent and refuses the
  sign-in. `lib/search-params.ts` keeps any value JSON would change as text.
- **Hosted Buna only.** A self-hosted one connects agents by key
  ([2026-12-27](2026-12-27-your-own-agent-by-key.md)).

**Consequence.** Account deletion has one place too, Settings › Account, which a person with no household
can now reach to the end.
