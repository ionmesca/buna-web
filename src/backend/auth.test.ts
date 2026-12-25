// The auth seam (ADR 0004, 0012): what the app sees of a better-auth session, and the copy a failed
// sign-in shows. The fake adapter follows the same contract.
import { expect, test, vi } from "vitest"
import {
	AUTH_COPY,
	asksTokenEarly,
	authAnswerFrom,
	sessionFrom,
	sessionStore,
	UNREACHABLE_ANSWER,
} from "./auth"
import { createFakeAuth } from "./fake/fakeAuth"

test("a session is loading until better-auth answers, then signed in or out", () => {
	expect(sessionFrom({ data: null, isPending: true })).toEqual({ status: "loading" })
	expect(sessionFrom({ data: null, isPending: false })).toEqual({ status: "signedOut" })
	expect(
		sessionFrom({
			isPending: false,
			data: {
				session: { id: "s1" },
				user: { id: "u1", name: "Ana", email: "ana@example.com", image: null },
			},
		}),
	).toEqual({ status: "signedIn", user: { id: "u1", name: "Ana", email: "ana@example.com" } })
})

test("a failed sign-in says why in calm words, never the raw server text", () => {
	expect(authAnswerFrom({ error: null })).toEqual({ ok: true })
	expect(
		authAnswerFrom({
			error: { code: "INVALID_EMAIL_OR_PASSWORD", status: 401, message: "Invalid" },
		}),
	).toEqual({ ok: false, code: "wrong_credentials", message: AUTH_COPY.wrongCredentials })
	expect(authAnswerFrom({ error: { status: 429, message: "Too many requests" } })).toEqual({
		ok: false,
		code: "rate_limited",
		message: AUTH_COPY.tooMany,
	})
	expect(authAnswerFrom({ error: { status: 0 } })).toEqual({
		ok: false,
		code: "unreachable",
		message: AUTH_COPY.unreachable,
	})
})

test("the fake signs in a seeded person, refuses a wrong password, and signs out", async () => {
	const auth = createFakeAuth({
		users: [{ email: "ana@example.com", password: "pass-1", name: "Ana" }],
	})
	const seen: string[] = []
	auth.subscribe(() => seen.push(auth.getSnapshot().status))
	expect(auth.getSnapshot()).toEqual({ status: "signedOut" })
	expect(await auth.signInEmail({ email: "ana@example.com", password: "nope" })).toMatchObject({
		ok: false,
		code: "wrong_credentials",
	})
	expect(await auth.signInEmail({ email: "ana@example.com", password: "pass-1" })).toEqual({
		ok: true,
	})
	expect(auth.getSnapshot()).toMatchObject({ status: "signedIn", user: { name: "Ana" } })
	expect(await auth.getToken()).toMatch(/^fake-token-/)
	await auth.signOut()
	expect(await auth.getToken()).toBeNull()
	expect(seen).toEqual(["signedIn", "signedOut"])
})

test("every subscriber hears a session change, from one subscription to better-auth's atom", () => {
	let value: { data?: unknown; isPending?: boolean } = { data: null, isPending: true }
	const atomListeners = new Set<() => void>()
	const atom = {
		get: () => value,
		subscribe(listener: () => void) {
			atomListeners.add(listener)
			listener()
			return () => atomListeners.delete(listener)
		},
	}
	const store = sessionStore(atom)
	const first: string[] = []
	const second: string[] = []
	const stopFirst = store.subscribe(() => first.push(store.getSnapshot().status))
	const stopSecond = store.subscribe(() => second.push(store.getSnapshot().status))
	value = { isPending: false, data: { user: { id: "u1", name: "Ana", email: "ana@example.com" } } }
	for (const listener of [...atomListeners]) listener()
	value = { data: null, isPending: false }
	for (const listener of [...atomListeners]) listener()
	expect(first).toEqual(["signedIn", "signedOut"])
	expect(second).toEqual(["signedIn", "signedOut"])
	expect(atomListeners.size).toBe(1)
	stopFirst()
	stopSecond()
	expect(atomListeners.size).toBe(0)
})

test("a presumed session is presumed only until better-auth first answers", () => {
	let value: { data?: unknown; isPending?: boolean } = { data: null, isPending: true }
	const atomListeners = new Set<() => void>()
	const atom = {
		get: () => value,
		subscribe(listener: () => void) {
			atomListeners.add(listener)
			listener()
			return () => atomListeners.delete(listener)
		},
	}
	const emit = (next: typeof value) => {
		value = next
		for (const listener of [...atomListeners]) listener()
	}
	const store = sessionStore(atom, { presumed: "users_ana" })
	store.subscribe(() => {})
	expect(store.getSnapshot()).toEqual({ status: "loading", presumed: "users_ana" })
	emit({ data: null, isPending: false })
	expect(store.getSnapshot()).toEqual({ status: "signedOut" })
	emit({ data: null, isPending: true })
	expect(store.getSnapshot()).toEqual({ status: "loading" })
	expect(sessionStore(atom).getSnapshot()).toEqual({ status: "loading" })
})

test("a session read the network failed is retried before anyone is signed out (#408)", () => {
	vi.useFakeTimers()
	try {
		let value: { data?: unknown; error?: unknown; isPending?: boolean } = {
			data: null,
			isPending: false,
			error: new TypeError("Failed to fetch"),
		}
		const refetch = vi.fn(async () => undefined)
		const atom = { get: () => ({ ...value, refetch }), subscribe: () => () => undefined }
		const store = sessionStore(atom)
		expect(store.getSnapshot()).toEqual({ status: "loading" })
		vi.advanceTimersByTime(1_000)
		expect(refetch).toHaveBeenCalledTimes(1)
		value = { data: null, isPending: false, error: { status: 401 } }
		expect(store.getSnapshot()).toEqual({ status: "signedOut" })
	} finally {
		vi.useRealTimers()
	}
})

test("a session read keeps failing, and after the retries the person is signed out", () => {
	vi.useFakeTimers()
	try {
		const value = { data: null, isPending: false, error: { status: 503 } }
		const atom = {
			get: () => ({ ...value, refetch: async () => undefined }),
			subscribe: () => () => undefined,
		}
		const store = sessionStore(atom)
		for (const wait of [1_000, 3_000, 8_000]) {
			expect(store.getSnapshot().status).toBe("loading")
			vi.advanceTimersByTime(wait)
		}
		expect(store.getSnapshot().status).toBe("signedOut")
	} finally {
		vi.useRealTimers()
	}
})

test("a presumed open keeps its screens while the network fails, and is signed in when it answers", () => {
	vi.useFakeTimers()
	try {
		let value: { data?: unknown; error?: unknown; isPending?: boolean } = {
			data: null,
			isPending: false,
			error: { status: 503 },
		}
		const signedIn = {
			isPending: false,
			data: { user: { id: "u1", name: "Ana", email: "a@b.test" } },
		}
		let asked = 0
		// The network comes back on the fifth ask, after the usual three retries have run out.
		const refetch = async () => {
			asked += 1
			if (asked === 5) value = signedIn
		}
		const atom = { get: () => ({ ...value, refetch }), subscribe: () => () => undefined }
		const store = sessionStore(atom, { presumed: "users_ana" })
		for (const wait of [1_000, 3_000, 8_000, 8_000]) {
			expect(store.getSnapshot()).toEqual({ status: "loading", presumed: "users_ana" })
			vi.advanceTimersByTime(wait)
		}
		expect(store.getSnapshot()).toEqual({ status: "loading", presumed: "users_ana" })
		vi.advanceTimersByTime(8_000)
		expect(store.getSnapshot()).toMatchObject({ status: "signedIn" })
	} finally {
		vi.useRealTimers()
	}
})

test("a sign-in whose code won't load says what an unreachable Buna says", () => {
	expect(UNREACHABLE_ANSWER).toEqual(authAnswerFrom({ error: { status: 0 } }))
})

test("a dropped return leaves whoever is signed in signed in (a later sign-out is plain), and reads as unfinished otherwise", () => {
	let value: Record<string, unknown> = {
		isPending: false,
		data: { user: { id: "u1", name: "Ana", email: "ana@example.com" } },
	}
	const atom = { get: () => value, subscribe: () => () => undefined }
	const store = sessionStore(atom as never)
	store.setSocialReturn("dropped")
	expect(store.getSnapshot().status).toBe("signedIn")
	value = { data: null, isPending: false }
	store.setSocialReturn(undefined)
	expect(store.getSnapshot()).toEqual({ status: "signedOut" })
	store.setSocialReturn("dropped")
	expect(store.getSnapshot()).toEqual({ status: "signedOut", socialReturn: "failed" })
})

test("only an open that most likely holds a session asks for its token early", () => {
	const open = { sameOrigin: true, returning: false, storedSession: false, remembered: true }
	// This origin's cookie can't be read, so screens kept by an account that hasn't signed out say so.
	expect(asksTokenEarly(open)).toBe(true)
	expect(asksTokenEarly({ ...open, remembered: false })).toBe(false)
	// A return from Google or Apple and a handover of a stored session wait for the session read.
	expect(asksTokenEarly({ ...open, returning: true })).toBe(false)
	expect(asksTokenEarly({ ...open, storedSession: true })).toBe(false)
	// Across origins the stored session is the hint.
	const across = { ...open, sameOrigin: false, remembered: false }
	expect(asksTokenEarly({ ...across, storedSession: true })).toBe(true)
	expect(asksTokenEarly(across)).toBe(false)
	expect(asksTokenEarly({ ...across, storedSession: true, returning: true })).toBe(false)
})
