// The auth seam, as session's action handlers reach it. The runner's ActionContext carries a
// BackendPort (Convex) but no AuthPort, and signing in or out is better-auth's job, not a Convex
// write. Until the action layer passes `auth` itself (docs/decisions/2026-10-04-s1-auth-in-actions.md),
// the session screens and the gate link the runtime's AuthPort here while they are mounted, and the
// handlers read it. One runtime, one AuthPort: linking the same port twice is counted, not doubled.
import type { AuthPort } from "@/backend"

let current: AuthPort | null = null
let holders = 0

/** Links `auth` for session handlers; returns the unlink. Call from an effect. */
export function linkAuth(auth: AuthPort): () => void {
	if (current !== auth) holders = 0
	current = auth
	holders += 1
	let linked = true
	return () => {
		if (!linked || current !== auth) return
		linked = false
		holders -= 1
		if (holders === 0) current = null
	}
}

export function linkedAuth(): AuthPort | null {
	return current
}

export const NO_AUTH = {
	ok: false,
	code: "auth_unavailable",
	message: "Signing in isn't ready yet. Reload the page and try again.",
} as const
