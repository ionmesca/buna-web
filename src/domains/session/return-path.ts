// Where sign-in returns: the `next` sanitiser and the address that carries it (no React, no backend).

export const SIGN_IN_PATH = "/sign-in"

/** Room for an app's whole request to connect, which names every scope and brings its own state. */
const MAX_NEXT = 8192
const PROBE_ORIGIN = "https://next.invalid"

/** A same-origin app path from `?next=`, or "/". Never another origin, never sign-in itself. */
export function safeNext(raw: unknown): string {
	if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_NEXT) return "/"
	if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/"
	// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it refuses
	if (/[\u0000-\u001f\u007f]/.test(raw)) return "/"
	let url: URL
	try {
		url = new URL(raw, PROBE_ORIGIN)
	} catch {
		return "/"
	}
	if (url.origin !== PROBE_ORIGIN) return "/"
	if (url.pathname === SIGN_IN_PATH || url.pathname.startsWith(`${SIGN_IN_PATH}/`)) return "/"
	// "/.//host" passes the checks above and comes out as "//host", another origin to a browser.
	if (url.pathname.startsWith("//")) return "/"
	return `${url.pathname}${url.search}${url.hash}`
}

/** Sign-in that leads on to `to`; with `switching`, Google asks which account. */
export function signInThen(to: string, switching = false): string {
	const next = `${SIGN_IN_PATH}?next=${encodeURIComponent(to)}`
	return switching ? `${next}&switchAccount=1` : next
}
