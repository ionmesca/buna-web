// Accounts: Better Auth with email and password, run inside this Convex deployment.
//
// Nobody can sign themselves up. An account is made only by this backend's own code, for the owner's
// one-time claim link or for an invite link (selfHost.ts), so a stranger who finds the address gets a
// sign-in form and nothing else. The web app runs on another origin (SITE_URL), which crossDomain
// trusts; convex() mints the tokens Convex checks (auth.config.ts).
import { createClient, type GenericCtx } from "@convex-dev/better-auth"
import { convex, crossDomain } from "@convex-dev/better-auth/plugins"
import { betterAuth } from "better-auth"
import { components } from "./_generated/api"
import type { DataModel } from "./_generated/dataModel"
import authConfig from "./auth.config"

export const authComponent = createClient<DataModel>(components.betterAuth)

/**
 * The web app's origin, such as https://buna.example.com. Until `bun run self-host:setup` sets it, a
 * fresh deployment still accepts its first push and trusts only localhost.
 */
const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:5173").replace(/\/$/, "")

/** Signs sessions. Until setup sets it, sign-in is off rather than signed with a default anyone knows. */
const secret = () => process.env.BETTER_AUTH_SECRET || undefined

export const createAuth = (ctx: GenericCtx<DataModel>) =>
	betterAuth({
		baseURL: process.env.CONVEX_SITE_URL,
		secret: secret(),
		database: authComponent.adapter(ctx),
		// Slows password guessing, and only that. Convex passes no client address, so all callers share
		// one count per path: sign-in gets a limit that blocks guessing but not a household signing in,
		// and every other path (sessions, tokens, keys) stays out of reach of anyone filling it up.
		rateLimit: {
			enabled: true,
			storage: "database",
			window: 60,
			max: 100_000,
			customRules: { "/sign-in/email": { window: 60, max: 20 } },
		},
		// A client can send any X-Forwarded-For; reading none keeps every caller in the one count above.
		advanced: { ipAddress: { ipAddressHeaders: ["x-buna-no-client-ip"] } },
		emailAndPassword: { enabled: Boolean(secret()), minPasswordLength: 8, autoSignIn: false },
		databaseHooks: {
			user: {
				create: {
					// A request from outside is a sign-up form someone posted: refuse it. This backend's own
					// calls (claim, invite) come with no request.
					before: async (_user, context) => (context?.request ? false : undefined),
				},
			},
		},
		plugins: [crossDomain({ siteUrl: siteUrl() }), convex({ authConfig })],
	})
