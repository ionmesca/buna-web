# Self-hosting Buna web

There are two ways to run Buna web against a backend of your own:

- **Your own Buna** (`self-host/`): a small Convex backend in this repo, built from the app's demo
  rules. Plan, recipes, Cook, shopping and household, no built-in assistant. This is the one to use:
  [self-host/INSTALL.md](../self-host/INSTALL.md), written so a coding agent can follow it.
- **Buna's full backend**: private (ADR 0015), not available. The instance code paths for it (owner
  claim, setup, "This Buna" settings, ADR 0011 and 0012) stay in the app.

Either way the web app is static files, pointed at a backend at run time by `dist/config.js`:

```js
window.BUNA_CONFIG = {
  appUrl: window.location.origin,
  convexUrl: "https://<your-deployment>.convex.cloud",
  convexSiteUrl: "https://<your-deployment>.convex.site",
}
```

`bun run self-host:setup` writes it for you. Runtime values win over build-time env, so one build serves
any backend. Serve `dist/` with every unknown path falling back to `index.html` (see `vercel.json`), and
serve `config.js` without long caching. Without a config the app opens a Setup screen that names the two
values to set.
