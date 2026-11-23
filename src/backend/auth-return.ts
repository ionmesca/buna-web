// The return from Google or Apple: the one-time token exchanged for a session, within a deadline.
// Loaded by auth.ts only when the URL carries a token, so nobody else pays for it.
import type { BetterAuthClient } from "./auth-client"
import { type SessionStore, sessionFrom } from "./auth-session"

/** Publish the refreshed SDK session, including a focus/reconnect replacement, within the deadline. */
async function refreshReturnedSession(authClient: BetterAuthClient, signal: AbortSignal) {
	const atom = authClient.$store.atoms.session
	if (!atom) throw new Error("Incomplete sign-in")
	await atom.get().refetch()
	signal.throwIfAborted()
	if (atom.get().isPending || atom.get().isRefetching)
		await new Promise<void>((resolve, reject) => {
			const abort = () => {
				stop()
				reject(signal.reason)
			}
			const stop = atom.listen((value) => {
				if (value.isPending || value.isRefetching) return
				signal.removeEventListener("abort", abort)
				stop()
				resolve()
			})
			signal.addEventListener("abort", abort, { once: true })
		})
	signal.throwIfAborted()
	return atom.get()
}

/**
 * Exchange the one-time token auth.ts took off the URL for a session. auth.ts aborts `controller`
 * at the deadline, timed from the page's start rather than from when this module loaded.
 */
export async function restoreSocialReturn(
	authClient: BetterAuthClient,
	session: SessionStore,
	controller: AbortController,
	token: string,
) {
	const { signal } = controller
	const deadline = new Promise<never>((_, reject) => {
		if (signal.aborted) reject(signal.reason)
		else signal.addEventListener("abort", () => reject(signal.reason), { once: true })
	})
	const restore = async () => {
		const verified = await authClient.$fetch<{ session?: { token?: string } }>(
			"/cross-domain/one-time-token/verify",
			{ method: "POST", body: { token }, signal },
		)
		signal.throwIfAborted()
		const sessionToken = verified.data?.session?.token
		if (verified.error || !sessionToken) throw new Error("Incomplete sign-in")
		const restored = await authClient.getSession({
			fetchOptions: {
				signal,
				headers: { Authorization: `Bearer ${sessionToken}` },
				throw: false,
			},
		})
		signal.throwIfAborted()
		if (restored.error || sessionFrom(restored).status !== "signedIn")
			throw new Error("Incomplete sign-in")
		const refreshed = await refreshReturnedSession(authClient, signal)
		if (refreshed.error || sessionFrom(refreshed).status !== "signedIn")
			throw new Error("Incomplete sign-in")
	}
	try {
		await Promise.race([restore(), deadline])
		session.setSocialReturn(undefined)
	} catch {
		controller.abort()
		// Undo cookies/cache installed earlier in the incomplete exchange, including on reload.
		localStorage.removeItem("better-auth_cookie")
		localStorage.removeItem("better-auth_session_data")
		const atom = authClient.$store.atoms.session
		if (atom)
			atom.set({ ...atom.get(), data: null, error: null, isPending: false, isRefetching: false })
		session.setSocialReturn("failed")
	}
}
