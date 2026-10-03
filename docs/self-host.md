# Self-hosting Buna web

Buna web is static files. You need your own Convex deployment running the Buna backend (Path B: your
own Convex cloud project; a Docker path comes later), then any static host.

1. Build once: `bun install && bun run build`. The app is in `dist/`.
2. Point it at your backend by overwriting `dist/config.js`:

   ```js
   window.BUNA_CONFIG = {
     convexUrl: "https://<your-deployment>.convex.cloud",
     convexSiteUrl: "https://<your-deployment>.convex.site",
   }
   ```

3. Serve `dist/` with every unknown path falling back to `index.html` (see `vercel.json` for the rules
   this repo uses). Serve `config.js` without long caching.
4. On the backend, allow your web origin (`BUNA_WEB_ORIGINS`) and mint the owner claim from the Convex
   CLI; the first person to open the claim link becomes the instance owner.

Without a config the app opens a Setup screen that names the two values to set.
