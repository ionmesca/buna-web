// The early Convex token on the production route (same-origin): the real Better Auth client, with the
// network faked at its seam. A device whose kept screens name an account asks for the token beside
// the session read, and the provider's first ask takes that answer once it holds the same session.
import { afterEach, expect, test, vi } from "vitest"
import { createBetterAuth } from "./auth"

const jwt = (name: string, sessionId: string) =>
	`h.${btoa(JSON.stringify({ sessionId, name })).replace(/=+$/, "")}.s`

const signedIn = (sessionId: string) => ({
	user: { id: "u1", name: "Ana", email: "ana@example.com" },
	session: {
		id: sessionId,
		token: "fixture-session",
		userId: "u1",
		expiresAt: "2099-01-01T00:00:00Z",
	},
})

let stop = () => {}
afterEach(() => {
	stop()
	vi.unstubAllGlobals()
})

/** An open on app.example.test; `kept` seeds the remembered screens index. */
function open({ kept, session, tokens }: { kept: boolean; session: string; tokens: string[] }) {
	const storage = new Map<string, string>()
	if (kept) storage.set("buna.screens", JSON.stringify({ owner: "u1", at: {} }))
	const localStorage = {
		getItem: (key: string) => storage.get(key) ?? null,
		setItem: (key: string, value: string) => storage.set(key, value),
		removeItem: (key: string) => storage.delete(key),
	}
	const location = { origin: "https://app.example.test", href: "https://app.example.test/plan" }
	vi.stubGlobal("window", { location, localStorage, history: { replaceState: () => {} } })
	vi.stubGlobal("localStorage", localStorage)
	vi.stubGlobal("fetch", async (url: URL) => {
		if (String(url).includes("/convex/token")) return Response.json({ token: tokens.shift() })
		return Response.json(signedIn(session))
	})
	const runtime = createBetterAuth("https://api.example.test", "same-origin")
	stop = runtime.port.subscribe(() => {})
	return runtime
}

/** What the provider does: wait for the session, then ask for a token. */
async function providerAsks({ authClient, port }: ReturnType<typeof createBetterAuth>) {
	await vi.waitFor(() => expect(port.getSnapshot().status).toBe("signedIn"))
	return (await authClient.convex.token({ fetchOptions: { throw: false } })).data?.token
}

test("a device that kept screens for an account takes the token asked beside the session read", async () => {
	const runtime = open({
		kept: true,
		session: "s1",
		tokens: [jwt("early", "s1"), jwt("late", "s1")],
	})
	expect(await providerAsks(runtime)).toBe(jwt("early", "s1"))
})

test("an early token for another session is never used", async () => {
	const runtime = open({
		kept: true,
		session: "s2",
		tokens: [jwt("early", "s1"), jwt("late", "s2")],
	})
	expect(await providerAsks(runtime)).toBe(jwt("late", "s2"))
})

test("a device with nothing kept asks only once the session is read", async () => {
	const runtime = open({ kept: false, session: "s1", tokens: [jwt("first", "s1")] })
	expect(await providerAsks(runtime)).toBe(jwt("first", "s1"))
})
