// Backend URL → app route (plan 1.7). Backend results carry `appUrl`s on a configured origin or the
// legacy heybuna.com host, and agent replies may contain either. The web never sends people
// there for something this app shows: structured ids win (recipe id, then slug, then slot), then
// known app paths on heybuna.com (or this install's own URL) are rewritten, then other http(s)
// links open outside with `noopener noreferrer`. Everything else (script, data and file links,
// punycode or heybuna look-alike hosts, unknown app paths) renders as plain text.

export type AppLink =
	| { kind: "internal"; to: string }
	| { kind: "external"; href: string; rel: "noopener noreferrer"; target: "_blank" }
	| { kind: "inert"; text: string }

export interface LinkOptions {
	/** This install's own origins (BUNA_APP_URL, the page origin); heybuna.com is always one. */
	appOrigins?: readonly string[]
}

const HEYBUNA = ["https://heybuna.com", "https://www.heybuna.com"]
const BASE = "https://app.invalid"

const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : undefined)
const segment = (v: string) => encodeURIComponent(v)

/** The in-app route for a backend path we recognise, or null. */
function routeFor(pathname: string): string | null {
	const recipe = pathname.match(/^\/recipes\/([^/]+)(\/(?:cook|done))?\/?$/)
	if (recipe?.[1]) {
		try {
			return `/recipes/${segment(decodeURIComponent(recipe[1]))}${recipe[2] ?? ""}`
		} catch {
			return null
		}
	}
	if (/^\/recipes\/?$/.test(pathname)) return "/library"
	if (/^\/agent\/?$/.test(pathname)) return "/chat"
	const room = pathname.match(/^\/(plan|shopping|library|chat)\/?$/)
	return room?.[1] ? `/${room[1]}` : null
}

function inert(text: string): AppLink {
	return { kind: "inert", text }
}

/** Resolves an href from backend data or agent text. */
export function resolveHref(href: string, options: LinkOptions = {}): AppLink {
	let url: URL
	try {
		url = new URL(href, BASE)
	} catch {
		return inert(href)
	}
	const relative = url.origin === BASE
	if (relative && !href.startsWith("/")) return inert(href)
	const pageOrigin = typeof window === "undefined" ? [] : [window.location.origin]
	const origins = new Set([...HEYBUNA, ...pageOrigin, ...(options.appOrigins ?? [])])
	if (relative || origins.has(url.origin)) {
		const to = routeFor(url.pathname)
		if (to) return { kind: "internal", to: `${to}${url.search}${url.hash}` }
		if (relative) return inert(href)
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") return inert(href)
	const host = url.hostname
	if (host.split(".").some((label) => label.startsWith("xn--"))) return inert(href)
	if (!origins.has(url.origin) && host.includes("heybuna")) return inert(href)
	return { kind: "external", href: url.href, rel: "noopener noreferrer", target: "_blank" }
}

/**
 * A link for a backend object (a recommendation card, a change receipt): its recipe id first,
 * then its slug, then its slot (with the dish when given), then its `appUrl` or `href`.
 */
export function linkFor(target: Record<string, unknown>, options: LinkOptions = {}): AppLink {
	const recipeId = str(target.recipeId)
	if (recipeId) return { kind: "internal", to: `/recipes/${segment(recipeId)}` }
	const slug = str(target.recipeSlug)
	if (slug) return { kind: "internal", to: `/recipes/${segment(slug)}` }
	const slotId = str(target.slotId)
	if (slotId) {
		const dishId = str(target.dishId)
		const meal = dishId ? `${slotId}:${dishId}` : slotId
		return { kind: "internal", to: `/plan?meal=${encodeURIComponent(meal)}` }
	}
	const href = str(target.appUrl) ?? str(target.href)
	return href ? resolveHref(href, options) : inert("")
}
