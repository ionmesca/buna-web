// The one-time move of a session from browser storage into a cookie (docs/auth/same-origin.md).
// Until auth went through this app's own origin, the crossDomain client kept the session cookie as
// JSON in localStorage (`better-auth_cookie`). That session is still good; this sends it once to
// `/buna/adopt-session`, which sets it as a first-party HttpOnly cookie, then clears the stored
// copy, so nobody is signed out by the change. Shared word for word with heybuna.com.

export const STORED_COOKIE_KEY = "better-auth_cookie"
export const STORED_SESSION_KEY = "better-auth_session_data"

type StoredCookie = { value?: unknown; expires?: unknown }

/** The session token in the stored cookie JSON, unless it is missing or expired. */
export function storedSessionToken(raw: string | null, now = Date.now()): string | null {
	if (!raw) return null
	let parsed: unknown
	try {
		parsed = JSON.parse(raw)
	} catch {
		return null
	}
	if (!parsed || typeof parsed !== "object") return null
	for (const [name, cookie] of Object.entries(parsed as Record<string, StoredCookie>)) {
		if (!name.endsWith("session_token")) continue
		if (typeof cookie?.value !== "string" || !cookie.value) continue
		if (typeof cookie.expires === "string" && new Date(cookie.expires).getTime() < now) continue
		return cookie.value
	}
	return null
}

type StorageLike = Pick<Storage, "getItem" | "removeItem">

export type HandoverResult = "none" | "adopted" | "expired" | "later"

/**
 * Move a stored session into a cookie, if there is one. `adopted` means the cookie is set and the
 * caller should refresh the session; `expired` means the stored session was already dead; `later`
 * means the server could not be asked and the stored copy is kept for the next visit.
 */
export async function handOverStoredSession({
	storage,
	authBaseURL,
	fetchImpl = fetch,
}: {
	storage: StorageLike | undefined
	authBaseURL: string
	fetchImpl?: typeof fetch
}): Promise<HandoverResult> {
	if (!storage) return "none"
	const raw = storage.getItem(STORED_COOKIE_KEY)
	if (raw === null) return "none"
	const forget = () => {
		storage.removeItem(STORED_COOKIE_KEY)
		storage.removeItem(STORED_SESSION_KEY)
	}
	const token = storedSessionToken(raw)
	if (!token) {
		forget()
		return "none"
	}
	let response: Response
	try {
		response = await fetchImpl(`${authBaseURL}/buna/adopt-session`, {
			method: "POST",
			credentials: "include",
			headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
			body: "{}",
		})
	} catch {
		return "later"
	}
	if (response.ok) {
		forget()
		return "adopted"
	}
	if (response.status === 401) {
		forget()
		return "expired"
	}
	return "later"
}

/** The stored copy, if any, for whoever reads storage at boot (a failing storage reads as none). */
export function browserStorage(): Storage | undefined {
	try {
		return typeof window === "undefined" ? undefined : window.localStorage
	} catch {
		return undefined
	}
}
