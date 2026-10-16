# Self-hosting Buna web

> Not available today. The Buna backend is private (ADR 0015), so there is no backend for you to run.
> To work on the app, use the fake backend: `VITE_FAKE_BACKEND=1 bun run dev`. The steps below are kept
> for the instance code paths and for the day the backend is published.

Buna web is static files. You need your own Convex deployment running the Buna backend (Path B: your
own Convex cloud project; a Docker path comes later), then any static host.

1. Build once: `bun install && bun run build`. The app is in `dist/`.
2. Point it at your backend by overwriting `dist/config.js`:

   ```js
   window.BUNA_CONFIG = {
     convexUrl: "https://<your-deployment>.convex.cloud",
     convexSiteUrl: "https://<your-deployment>.convex.site",
     appUrl: window.location.origin,
   }
   ```

   The shipped `config.js` defaults `appUrl` to the page origin and leaves backend URLs unset.
   You can replace `appUrl` with an explicit app URL; runtime values still win over build-time env.
   The current page origin remains trusted for in-app agent links.

3. Serve `dist/` with every unknown path falling back to `index.html` (see `vercel.json` for the rules
   this repo uses). Serve `config.js` without long caching.
4. On the backend, allow your web origin (`BUNA_WEB_ORIGINS`) and mint the owner claim from the Convex
   CLI; the first person to open the claim link becomes the instance owner.
5. Model keys (`OPENROUTER_API_KEY` for chat and import, `OPENAI_API_KEY` for voice, `TAVILY_API_KEY`
   only for web search) go on the backend without being printed or kept in your shell history: pipe
   each one in, in your backend checkout, for example `pbpaste | npx convex env set OPENROUTER_API_KEY`.
   Without them the app works and Chat and voice say they are not set up.

Without a config the app opens a Setup screen that names the two values to set.
