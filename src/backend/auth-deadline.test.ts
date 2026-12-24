// Real Better Auth client, fake time and responses only at the network seam.
import { afterEach, beforeAll, expect, test, vi } from "vitest"
import { createBetterAuth } from "./auth"
import { markSocialStart } from "./auth-social-start"

// The return from Google or Apple loads on first use. Load it once in real time first, so fake time
// measures the deadline rather than how long the test runner takes to transform the module.
beforeAll(() => import("./auth-return"))

const next = "/join?token=fixture-invite"
const user = { id: "u1", name: "Ana", email: "ana@example.com" }
const signedIn = {
	user,
	session: { id: "s1", token: "fixture-session", userId: "u1", expiresAt: "2099-01-01T00:00:00Z" },
}
let stop = () => {}

const failed = { status: "signedOut", socialReturn: "failed" }

function returning(stalled: "verify" | "restore" | "refresh", slow = false, abortable = false) {
	vi.useFakeTimers()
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
	markSocialStart()
	let release: (response: Response) => void = () => {}
	let reached = false
	const signals: (AbortSignal | null | undefined)[] = []
	let transport = async (url: URL, init: RequestInit): Promise<Response> => {
		const stage = String(url).includes("one-time-token")
			? "verify"
			: new Headers(init.headers).has("authorization")
				? "restore"
				: "refresh"
		if (stage === "refresh" && stalled === "restore")
			return Response.json(
				new Headers(init.headers).get("better-auth-cookie")?.includes("fixture-session")
					? signedIn
					: null,
			)
		if (stage !== stalled) {
			if (slow)
				await new Promise((resolve) => setTimeout(resolve, stage === "verify" ? 8_000 : 6_000))
			return Response.json(signedIn)
		}
		reached = true
		signals.push(init.signal)
		// Deliberately ignore abort, to model a late transport response as well as a hang.
		return new Promise<Response>((resolve, reject) => {
			if (abortable)
				init.signal?.addEventListener("abort", () =>
					reject(new DOMException("Aborted", "AbortError")),
				)
			release = resolve
		})
	}
	vi.stubGlobal("fetch", (url: URL, init: RequestInit) => transport(url, init))
	const runtime = createBetterAuth("https://api.example.test")
	stop = runtime.port.subscribe(() => {})
	return {
		...runtime,
		location,
		release: (response: Response) => release(response),
		reached: () => reached,
		signals,
		storage: values,
		transport: () => transport,
		setTransport: (next: typeof transport) => {
			transport = next
		},
	}
}

afterEach(async () => {
	stop()
	await vi.advanceTimersByTimeAsync(1_000)
	vi.clearAllTimers()
	vi.useRealTimers()
	vi.unstubAllGlobals()
})

for (const stage of ["verify", "restore", "refresh"] as const) {
	test(`a never-resolving ${stage} releases the gate at the one 15-second deadline`, async () => {
		const { port, location, reached } = returning(stage)
		await vi.advanceTimersByTimeAsync(14_999)
		expect(reached()).toBe(true)
		expect(port.getSnapshot()).toEqual({ status: "loading", socialReturn: "verifying" })
		await vi.advanceTimersByTimeAsync(1)
		expect(port.getSnapshot()).toEqual(failed)
		expect(new URL(location.href).searchParams.get("next")).toBe(next)
		expect(new URL(location.href).searchParams.has("ott")).toBe(false)
	})
}

for (const stage of ["verify", "restore", "refresh"] as const) {
	test(`late B during ${stage} cannot install cookies or an SDK session, including after reload`, async () => {
		const { port, authClient, release, signals, storage, setTransport } = returning(stage)
		await vi.advanceTimersByTimeAsync(15_000)
		expect(port.getSnapshot()).toEqual(failed)
		const late = {
			user: { id: "u2", name: "Lee", email: "lee@example.com" },
			session: { ...signedIn.session, id: "s2", userId: "u2", token: "fixture-late" },
		}
		release(
			Response.json(late, {
				headers: {
					"set-better-auth-cookie": `better-auth.session_token=${late.session.token}; Max-Age=60`,
				},
			}),
		)
		await vi.advanceTimersByTimeAsync(1_000)
		expect(storage.get("better-auth_cookie")).toBeUndefined()
		expect(storage.get("better-auth_session_data")).toBeUndefined()
		expect(authClient.$store.atoms.session?.get().data).toBeNull()
		for (const signal of signals) expect(signal?.aborted).toBe(true)
		expect(port.getSnapshot()).toEqual(failed)
		setTransport(async (_url, init) =>
			Response.json(
				new Headers(init.headers).get("better-auth-cookie")?.includes(late.session.token)
					? late
					: null,
			),
		)
		stop()
		const reload = createBetterAuth("https://api.example.test")
		stop = reload.port.subscribe(() => {})
		await vi.advanceTimersByTimeAsync(0)
		expect(reload.port.getSnapshot()).toEqual({ status: "signedOut" })
		expect(reload.authClient.$store.atoms.session?.get().data).toBeNull()
	})
}

test("an on-time return installs the cookie and SDK session and survives reload", async () => {
	const { port, authClient, release, storage, setTransport } = returning("refresh", false, true)
	await vi.advanceTimersByTimeAsync(10_000)
	setTransport(async (_url, init) =>
		Response.json(
			new Headers(init.headers).get("better-auth-cookie")?.includes("fixture-session")
				? signedIn
				: null,
		),
	)
	release(
		Response.json(signedIn, {
			headers: {
				"set-better-auth-cookie": "better-auth.session_token=fixture-session; Max-Age=60",
			},
		}),
	)
	await vi.advanceTimersByTimeAsync(0)
	await vi.waitFor(() => expect(port.getSnapshot()).toEqual({ status: "signedIn", user }))
	expect(authClient.$store.atoms.session?.get().data?.user.id).toBe(user.id)
	expect(storage.get("better-auth_cookie")).toContain("fixture-session")
	stop()
	const reload = createBetterAuth("https://api.example.test")
	stop = reload.port.subscribe(() => {})
	await vi.advanceTimersByTimeAsync(0)
	expect(reload.port.getSnapshot()).toEqual({ status: "signedIn", user })
})

test("verification and restoration share the final refresh's 15-second allowance", async () => {
	const { port, reached } = returning("refresh", true)
	await vi.advanceTimersByTimeAsync(14_999)
	expect(reached()).toBe(true)
	expect(port.getSnapshot()).toEqual({ status: "loading", socialReturn: "verifying" })
	await vi.advanceTimersByTimeAsync(1)
	expect(port.getSnapshot()).toEqual(failed)
})

test("a never-resolving replacement refresh also releases the gate at the deadline", async () => {
	const { port, authClient } = returning("refresh", false, true)
	await vi.advanceTimersByTimeAsync(0)
	void authClient.$store.atoms.session?.get().refetch()
	await vi.advanceTimersByTimeAsync(14_999)
	expect(port.getSnapshot()).toEqual({ status: "loading", socialReturn: "verifying" })
	await vi.advanceTimersByTimeAsync(1)
	expect(port.getSnapshot()).toEqual(failed)
})

test("an aborted old refresh cannot overwrite the password retry's session cookie", async () => {
	const { port, authClient, release, setTransport } = returning("refresh")
	await vi.advanceTimersByTimeAsync(15_000)
	const retryUser = { id: "u2", name: "Lee", email: "lee@example.com" }
	const retrySession = {
		...signedIn,
		user: retryUser,
		session: { ...signedIn.session, id: "s2", userId: "u2" },
	}
	setTransport(async (url, init) => {
		if (String(url).includes("sign-in/email"))
			return Response.json(
				{ token: "fixture-email-session", user: retryUser },
				{
					headers: {
						"set-better-auth-cookie": "better-auth.session_token=fixture-email-session; Max-Age=60",
					},
				},
			)
		return Response.json(
			new Headers(init.headers).get("better-auth-cookie")?.includes("fixture-email-session")
				? retrySession
				: signedIn,
		)
	})
	await port.signInEmail({ email: retryUser.email, password: "fixture-password" })
	await vi.advanceTimersByTimeAsync(0)
	await vi.waitFor(() =>
		expect(port.getSnapshot()).toEqual({ status: "signedIn", user: retryUser }),
	)
	release(
		Response.json(signedIn, {
			headers: {
				"set-better-auth-cookie": "better-auth.session_token=fixture-session; Max-Age=60",
			},
		}),
	)
	await vi.advanceTimersByTimeAsync(1_000)
	const restored = await authClient.getSession()
	expect(restored.data?.user.id).toBe(retryUser.id)
})

test("timeout clears a cookie and cache already installed during restoration", async () => {
	const { port, authClient, storage, setTransport, transport } = returning("refresh")
	const original = transport()
	setTransport((url, init) =>
		new Headers(init.headers).has("authorization")
			? Promise.resolve(
					Response.json(signedIn, {
						headers: {
							"set-better-auth-cookie": "better-auth.session_token=fixture-session; Max-Age=60",
						},
					}),
				)
			: original(url, init),
	)
	await vi.advanceTimersByTimeAsync(14_999)
	expect(storage.get("better-auth_cookie")).toContain("fixture-session")
	await vi.advanceTimersByTimeAsync(1)
	expect(storage.get("better-auth_cookie")).toBeUndefined()
	expect(storage.get("better-auth_session_data")).toBeUndefined()
	expect(authClient.$store.atoms.session?.get().data).toBeNull()
	expect(port.getSnapshot()).toEqual(failed)
})
