// The SDK's optional deferred refresh (`needsRefresh`) during a social return. Real Better Auth
// client; fake time and responses only at the network seam.
import { afterEach, beforeAll, expect, test, vi } from "vitest"
import { createBetterAuth } from "./auth"
import { markSocialStart } from "./auth-social-start"

// Load the lazy return once in real time, so fake time measures the return, not the module load.
beforeAll(() => import("./auth-return"))

const user = { id: "u1", name: "Ana", email: "ana@example.com" }
const signedIn = {
	user,
	session: { id: "s1", token: "fixture-session", userId: "u1", expiresAt: "2099-01-01T00:00:00Z" },
}
const refreshed = { ...signedIn, session: { ...signedIn.session, token: "fixture-refreshed" } }
const failed = { status: "signedOut", socialReturn: "failed" }
let stop = () => {}

/** A social return whose session read asks for the deferred refresh, which then hangs. */
function returningWithDeferredRefresh(abortable: boolean) {
	vi.useFakeTimers()
	const location = {
		origin: "https://app.example.test",
		href: "https://app.example.test/sign-in?next=%2Fplan&ott=fixture-return",
	}
	vi.stubGlobal("window", {
		location,
		history: {
			replaceState: (_state: unknown, _title: string, url: URL) => {
				location.href = url.href
			},
		},
	})
	const storage = new Map<string, string>()
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => storage.set(key, value),
		removeItem: (key: string) => storage.delete(key),
	})
	// This tab started the sign-in (auth-social-start.ts).
	const tab = new Map<string, string>()
	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => tab.get(key) ?? null,
		setItem: (key: string, value: string) => tab.set(key, value),
		removeItem: (key: string) => tab.delete(key),
	})
	markSocialStart()
	const releases: ((response: Response) => void)[] = []
	vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
		if (!String(url).includes("/get-session") || new Headers(init.headers).has("authorization"))
			return Response.json(signedIn)
		if (new Headers(init.headers).get("better-auth-cookie")?.includes("fixture-refreshed"))
			return Response.json(refreshed)
		if (init.method !== "POST") return Response.json({ ...signedIn, needsRefresh: true })
		return new Promise<Response>((resolve, reject) => {
			if (abortable)
				init.signal?.addEventListener("abort", () =>
					reject(new DOMException("Aborted", "AbortError")),
				)
			releases.push(resolve)
		})
	})
	const runtime = createBetterAuth("https://api.example.test")
	stop = runtime.port.subscribe(() => {})
	const release = (response: () => Response) => {
		for (const resolve of releases.splice(0)) resolve(response())
	}
	return { ...runtime, storage, release }
}

const withCookie = (body: unknown, token: string) =>
	Response.json(body, {
		headers: { "set-better-auth-cookie": `better-auth.session_token=${token}; Max-Age=60` },
	})

afterEach(async () => {
	stop()
	await vi.advanceTimersByTimeAsync(1_000)
	vi.clearAllTimers()
	vi.useRealTimers()
	vi.unstubAllGlobals()
})

for (const abortable of [true, false]) {
	test(`a timed-out deferred refresh (${abortable ? "aborted" : "answering late"}) cannot bring the SDK session back`, async () => {
		const { port, authClient, storage, release } = returningWithDeferredRefresh(abortable)
		const atom = authClient.$store.atoms.session
		await vi.advanceTimersByTimeAsync(15_000)
		expect(port.getSnapshot()).toEqual(failed)
		release(() => withCookie(refreshed, refreshed.session.token))
		await vi.advanceTimersByTimeAsync(1_000)
		expect(atom?.get().data).toBeNull()
		expect(storage.get("better-auth_cookie") ?? "").not.toContain("fixture-")
		expect(storage.get("better-auth_session_data") ?? "null").toBe("null")
		expect(port.getSnapshot()).toEqual(failed)
	})
}

test("an on-time deferred refresh signs in with the refreshed session", async () => {
	const { port, authClient, storage, release } = returningWithDeferredRefresh(true)
	await vi.advanceTimersByTimeAsync(5_000)
	release(() => withCookie(refreshed, refreshed.session.token))
	await vi.waitFor(() => expect(port.getSnapshot()).toEqual({ status: "signedIn", user }))
	expect(authClient.$store.atoms.session?.get().data?.session.token).toBe("fixture-refreshed")
	expect(storage.get("better-auth_cookie")).toContain("fixture-refreshed")
})
