// The real Better Auth client at the network seam, returning from a provider on the app origin.
import { afterEach, expect, test, vi } from "vitest"
import { createBetterAuth } from "./auth"
import { markSocialStart } from "./auth-social-start"

const next = "/join?token=fixture-invite"
const user = { id: "u1", name: "Ana", email: "ana@example.com" }
const signedIn = {
	user,
	session: { id: "s1", token: "fixture-session", userId: "u1", expiresAt: "2099-01-01T00:00:00Z" },
}

function browser(started = true) {
	const location = {
		origin: "https://app.example.test",
		href: `https://app.example.test/sign-in?next=${encodeURIComponent(next)}&ott=fixture-return`,
	}
	vi.stubGlobal("window", {
		location,
		history: {
			replaceState: (_state: unknown, _title: string, url: URL) => {
				location.href = url.href
			},
		},
	})
	const values = new Map<string, string>()
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
		removeItem: (key: string) => values.delete(key),
	})
	// This tab started the sign-in (auth-social-start.ts).
	const tab = new Map<string, string>()
	vi.stubGlobal("sessionStorage", {
		getItem: (key: string) => tab.get(key) ?? null,
		setItem: (key: string, value: string) => tab.set(key, value),
		removeItem: (key: string) => tab.delete(key),
	})
	if (started) markSocialStart()
	return location
}

afterEach(() => vi.unstubAllGlobals())

const returnUrl = `https://app.example.test/sign-in?next=${encodeURIComponent(next)}&ott=fixture-return`

test("a return this tab did not start is dropped from the URL, never exchanged, and reads as unfinished", async () => {
	const location = browser(false)
	const asked: string[] = []
	vi.stubGlobal("fetch", async (url: URL) => {
		asked.push(String(url))
		return Response.json(null)
	})
	const { port } = createBetterAuth("https://api.example.test")
	expect(port.getSnapshot()).toEqual({ status: "loading" })
	expect(new URL(location.href).searchParams.has("ott")).toBe(false)
	expect(new URL(location.href).searchParams.get("next")).toBe(next)
	await vi.waitFor(() =>
		expect(port.getSnapshot()).toEqual({ status: "signedOut", socialReturn: "failed" }),
	)
	expect(asked.filter((url) => url.includes("one-time-token"))).toEqual([])
})

test("a tab takes the return of the sign-in it started, once", async () => {
	const location = browser(false)
	vi.stubGlobal("fetch", async (url: URL) =>
		Response.json(
			String(url).includes("/sign-in/social")
				? { redirect: false, url: "https://provider.example.test" }
				: null,
		),
	)
	location.href = "https://app.example.test/sign-in"
	const before = createBetterAuth("https://api.example.test").port
	expect(await before.signInSocial({ provider: "google", next })).toEqual({ ok: true })
	location.href = returnUrl
	const back = createBetterAuth("https://api.example.test").port
	expect(back.getSnapshot()).toEqual({ status: "loading", socialReturn: "verifying" })
	location.href = returnUrl
	const again = createBetterAuth("https://api.example.test").port
	expect(again.getSnapshot()).toEqual({ status: "loading" })
})

test("a sign-in that never reached Google or Apple leaves no return to take", async () => {
	const location = browser(false)
	vi.stubGlobal("fetch", async (url: URL) => {
		if (String(url).includes("/sign-in/social")) throw new Error("offline")
		return Response.json(null)
	})
	location.href = "https://app.example.test/sign-in"
	const before = createBetterAuth("https://api.example.test").port
	expect(await before.signInSocial({ provider: "apple", next })).toMatchObject({ ok: false })
	location.href = returnUrl
	const back = createBetterAuth("https://api.example.test").port
	expect(back.getSnapshot()).toEqual({ status: "loading" })
})

test("a provider return is busy immediately and removes only the one-time token", async () => {
	const location = browser()
	let release: (response: Response) => void = () => {}
	let requested: () => void = () => {}
	const sent = new Promise<void>((resolve) => {
		requested = resolve
	})
	vi.stubGlobal("fetch", (url: URL) => {
		if (!String(url).includes("one-time-token")) return Promise.resolve(Response.json(null))
		return new Promise<Response>((resolve) => {
			release = resolve
			requested()
		})
	})
	const { port } = createBetterAuth("https://api.example.test")
	try {
		expect(port.getSnapshot()).toEqual({ status: "loading", socialReturn: "verifying" })
		expect(new URL(location.href).searchParams.has("ott")).toBe(false)
		expect(new URL(location.href).searchParams.get("next")).toBe(next)
		await sent
	} finally {
		release(Response.json({ code: "EXPIRED" }, { status: 401 }))
	}
	await vi.waitFor(() =>
		expect(port.getSnapshot()).toEqual({ status: "signedOut", socialReturn: "failed" }),
	)
})

for (const failure of ["expired", "empty", "offline", "session"] as const) {
	test(`a ${failure} exchange exposes a failed return and retains the invite`, async () => {
		const location = browser()
		vi.stubGlobal("fetch", async (url: URL) => {
			if (failure === "offline") throw new Error("offline")
			if (String(url).includes("one-time-token")) {
				if (failure === "expired") return Response.json({ code: "EXPIRED" }, { status: 401 })
				return Response.json(failure === "empty" ? {} : signedIn)
			}
			return Response.json(null)
		})
		const { port } = createBetterAuth("https://api.example.test")
		await vi.waitFor(() =>
			expect(port.getSnapshot()).toEqual({ status: "signedOut", socialReturn: "failed" }),
		)
		expect(new URL(location.href).searchParams.get("next")).toBe(next)
		expect(new URL(location.href).searchParams.has("ott")).toBe(false)
	})
}

test("the return stays busy until a refreshed authenticated session is confirmed", async () => {
	browser()
	vi.stubGlobal("fetch", async (url: URL) => {
		if (String(url).includes("one-time-token")) return Response.json(signedIn)
		return Response.json(signedIn, {
			headers: {
				"set-better-auth-cookie": "better-auth.session_token=fixture-session; Max-Age=60",
			},
		})
	})
	const { port } = createBetterAuth("https://api.example.test")
	await vi.waitFor(() => expect(port.getSnapshot()).toEqual({ status: "signedIn", user }))
})

test("a superseded session refresh remains busy until its replacement completes", async () => {
	browser()
	let complete: (value: Response) => void = () => {}
	let refreshing: () => void = () => {}
	const started = new Promise<void>((resolve) => {
		refreshing = resolve
	})
	vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
		if (String(url).includes("one-time-token") || new Headers(init.headers).has("authorization"))
			return Response.json(signedIn)
		return new Promise<Response>((resolve, reject) => {
			complete = resolve
			init.signal?.addEventListener("abort", () =>
				reject(new DOMException("Aborted", "AbortError")),
			)
			refreshing()
		})
	})
	const { port, authClient } = createBetterAuth("https://api.example.test")
	await started
	const replacement = authClient.$store.atoms.session?.get().refetch()
	// The aborted request has resolved; its replacement still has no authenticated response.
	await new Promise((resolve) => setTimeout(resolve, 10))
	expect(port.getSnapshot()).toEqual({ status: "loading", socialReturn: "verifying" })
	complete(Response.json(signedIn))
	await replacement
	await vi.waitFor(() => expect(port.getSnapshot()).toEqual({ status: "signedIn", user }))
})

test("a failed final refresh cannot complete a return using the previous account", async () => {
	browser()
	let verify: (value: Response) => void = () => {}
	let failRefresh = false
	const previous = { ...signedIn, user: { ...user, id: "previous-user" } }
	vi.stubGlobal("fetch", async (url: URL, init: RequestInit) => {
		if (String(url).includes("one-time-token"))
			return new Promise<Response>((resolve) => {
				verify = resolve
			})
		if (new Headers(init.headers).has("authorization")) return Response.json(signedIn)
		return failRefresh
			? Response.json({ code: "UNAVAILABLE" }, { status: 503 })
			: Response.json(previous)
	})
	const { port, authClient } = createBetterAuth("https://api.example.test")
	await authClient.$store.atoms.session?.get().refetch()
	failRefresh = true
	verify(Response.json(signedIn))
	await vi.waitFor(() => expect(port.getSnapshot().status).not.toBe("loading"))
	expect(port.getSnapshot()).toEqual({ status: "signedOut", socialReturn: "failed" })
})
