// The self-hosted Buna backend's components: accounts and sessions come from Better Auth, and static
// hosting serves the web app itself from this deployment's own address (http.ts).
import betterAuth from "@convex-dev/better-auth/convex.config"
import staticHosting from "@convex-dev/static-hosting/convex.config"
import { defineApp } from "convex/server"

const app = defineApp()
app.use(betterAuth)
app.use(staticHosting)

export default app
