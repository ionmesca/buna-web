// Runtime configuration (ADR 0003; plan 1.4). `public/config.js` sets `window.BUNA_CONFIG` before the
// bundle and wins over build-time `VITE_*` env, so one build serves any backend. The site URL (HTTP
// routes: chat stream, auth) is derived from the deployment URL when absent. A missing or malformed
// value yields `missing`, which the app renders as a calm Setup screen. Reserved and ignored for
// now: `features.webmcp` and `webmcpOriginTrialToken` (ruling 11: WebMCP later, no re-architecture).

export type BunaConfig =
	| {
			status: "ready"
			convexUrl: string
			convexSiteUrl: string
			appOrigins: string[]
			/** Sign in through this site's own `/api/auth` (a cookie here), or at the Convex site. */
			auth: AuthRoute
			voice: boolean
	  }
	| { status: "fake"; voice: boolean }
	| { status: "missing"; missing: Array<"convexUrl" | "convexSiteUrl"> }

export type AuthRoute = "same-origin" | "convex-site"

export interface RawConfig {
	/** `window.BUNA_CONFIG` as found (untrusted shape). */
	runtime: unknown
	env: { convexUrl?: string; convexSiteUrl?: string; voice?: string; fake?: string; auth?: string }
}

const record = (v: unknown): Record<string, unknown> =>
	v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)

function httpUrl(value: string | undefined): URL | null {
	if (!value) return null
	try {
		const url = new URL(value)
		return url.protocol === "https:" || url.protocol === "http:" ? url : null
	} catch {
		return null
	}
}

const withoutSlash = (url: URL) => url.href.replace(/\/$/, "")

/** `.convex.cloud` → `.convex.site`; a local backend's 3210 → 3211; otherwise null. */
export function deriveSiteUrl(convexUrl: string): string | null {
	const url = httpUrl(convexUrl)
	if (!url) return null
	if (url.hostname.endsWith(".convex.cloud")) {
		url.hostname = url.hostname.replace(/\.convex\.cloud$/, ".convex.site")
		return withoutSlash(url)
	}
	if (url.port === "3210") {
		url.port = "3211"
		return withoutSlash(url)
	}
	return null
}

export function readConfig({ runtime, env }: RawConfig): BunaConfig {
	const config = record(runtime)
	const voice = (text(config.voice) ?? env.voice) === "on"
	if (env.fake === "1") return { status: "fake", voice }
	// The pair comes from one source: a config.js deployment never borrows the build's site URL.
	const fromRuntime = text(config.convexUrl) !== undefined
	// The HTTP actions host (.convex.site) is not a deployment URL; Convex refuses it on connect.
	const deployment = httpUrl(fromRuntime ? text(config.convexUrl) : env.convexUrl)
	const convexUrl = deployment?.hostname.endsWith(".convex.site") ? null : deployment
	const explicitSite = httpUrl(fromRuntime ? text(config.convexSiteUrl) : env.convexSiteUrl)
	const derived = convexUrl ? deriveSiteUrl(convexUrl.href) : null
	const site = explicitSite ? withoutSlash(explicitSite) : derived
	const missing: Array<"convexUrl" | "convexSiteUrl"> = []
	if (!convexUrl) missing.push("convexUrl")
	if (!site) missing.push("convexSiteUrl")
	if (!convexUrl || !site) return { status: "missing", missing }
	const appUrl = httpUrl(text(config.appUrl))
	return {
		status: "ready",
		convexUrl: withoutSlash(convexUrl),
		convexSiteUrl: site,
		appOrigins: appUrl ? [appUrl.origin] : [],
		auth: (text(config.auth) ?? env.auth) === "same-origin" ? "same-origin" : "convex-site",
		voice,
	}
}

declare global {
	interface Window {
		BUNA_CONFIG?: unknown
	}
}

/**
 * The config this page runs with. Env values are read as literal `import.meta.env.VITE_*` property
 * accesses so the production build inlines them and the dev-only flag disappears from `dist/`.
 */
export function runtimeConfig(): BunaConfig {
	return readConfig({
		runtime: typeof window === "undefined" ? undefined : window.BUNA_CONFIG,
		env: {
			convexUrl: import.meta.env.VITE_CONVEX_URL,
			convexSiteUrl: import.meta.env.VITE_CONVEX_SITE_URL,
			voice: import.meta.env.VITE_BUNA_VOICE,
			fake: import.meta.env.VITE_FAKE_BACKEND,
			auth: import.meta.env.VITE_BUNA_AUTH,
		},
	})
}

/**
 * Where the browser reaches Better Auth: this page's origin when the config says `auth:
 * "same-origin"` (`window.BUNA_CONFIG.auth`, else the build's `VITE_BUNA_AUTH`) (its `/api/auth` passes requests to the Convex site, docs/auth/same-origin.md),
 * otherwise the Convex site itself.
 */
export function authBaseUrl(convexSiteUrl: string): string {
	const config = runtimeConfig()
	if (config.status === "ready" && config.auth === "same-origin" && typeof window !== "undefined")
		return window.location.origin
	return convexSiteUrl
}
