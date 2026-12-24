# Security

Buna web is the front end of a live service with real households, so please report security problems
privately first.

## Reporting

Use GitHub's private reporting: the repository's **Security** tab, then **Report a vulnerability**.
If that is not possible for you, write to support@heybuna.com with "Security" in the subject. Do not
open a public issue or pull request for it. Say what you did, what happened, and what someone
could do with it; a short proof of concept helps.

In scope:

- the code in this repository
- the deployed app at app.heybuna.com
- the hosted backend it talks to. Its code is private, but reports about it are welcome here

Only the latest `main` is supported: it is what app.heybuna.com runs.

## While you look

- Use your own account and your own household. If you reach someone else's data, stop, keep no copy,
  and report it.
- No load or spam testing against the hosted service, and nothing that runs up its model costs. The
  fake backend (`VITE_FAKE_BACKEND=1 bun run dev`) runs the whole app on your machine.
- Give us a chance to fix it before you publish.
