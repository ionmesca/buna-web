// Real Better Auth client, fake time and responses only at the network seam.
import { afterEach, expect, test, vi } from "vitest"
import { createBetterAuth } from "./auth"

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
	})
	let release: (response: Response) => void = () => {}
	let reached = false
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
		transport: () => transport,
		setTransport: (next: typeof transport) => {
			transport = next
		},
	}
}

afterEach(() => {
	stop()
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

test("a verification response arriving after timeout cannot continue restoration", async () => {
	const { port, release } = returning("verify")
	await vi.advanceTimersByTimeAsync(15_000)
	expect(port.getSnapshot()).toEqual(failed)
	release(Response.json(signedIn))
	await vi.advanceTimersByTimeAsync(0)
	expect(port.getSnapshot()).toEqual(failed)
})

for (const valid of [true, false]) {
	test(`a late final refresh ${valid ? "completes the confirmed session cleanly" : "cannot use another session"}`, async () => {
		const { port, release } = returning("refresh")
		await vi.advanceTimersByTimeAsync(15_000)
		expect(port.getSnapshot()).toEqual(failed)
		release(
			Response.json(
				valid ? signedIn : { ...signedIn, session: { ...signedIn.session, id: "other-session" } },
			),
		)
		await vi.advanceTimersByTimeAsync(0)
		await vi.waitFor(() =>
			expect(port.getSnapshot()).toEqual(valid ? { status: "signedIn", user } : failed),
		)
	})
}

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

test("a late return cannot replace a password retry with the previous account", async () => {
	const { port, release, transport, setTransport } = returning("refresh")
	await vi.advanceTimersByTimeAsync(15_000)
	const original = transport()
	let finishEmail: (response: Response) => void = () => {}
	setTransport((url: URL, init: RequestInit) => {
		if (String(url).includes("sign-in/email"))
			return new Promise<Response>((resolve) => {
				finishEmail = resolve
			})
		return original(url, init)
	})
	const retry = port.signInEmail({ email: "lee@example.com", password: "fixture-password" })
	await vi.advanceTimersByTimeAsync(0)
	release(Response.json(signedIn))
	await vi.advanceTimersByTimeAsync(0)
	expect(port.getSnapshot()).toEqual(failed)
	const retryUser = { id: "u2", name: "Lee", email: "lee@example.com" }
	const retrySession = {
		...signedIn,
		user: retryUser,
		session: { ...signedIn.session, id: "s2", userId: "u2" },
	}
	setTransport(async () => Response.json(retrySession))
	finishEmail(Response.json({ token: "fixture-email-session", user: retryUser }))
	await retry
	await vi.advanceTimersByTimeAsync(0)
	expect(port.getSnapshot()).toEqual({ status: "signedIn", user: retryUser })
})

test("an aborted restoration response cannot install a session behind the timeout error", async () => {
	const { port, authClient, release } = returning("restore")
	await vi.advanceTimersByTimeAsync(15_000)
	expect(port.getSnapshot()).toEqual(failed)
	release(
		Response.json(signedIn, {
			headers: {
				"set-better-auth-cookie": "better-auth.session_token=fixture-session; Max-Age=60",
			},
		}),
	)
	await vi.advanceTimersByTimeAsync(1_000)
	expect(port.getSnapshot()).toEqual(failed)
	expect(authClient.$store.atoms.session?.get().data).toBeNull()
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
	expect(port.getSnapshot()).toEqual({ status: "signedIn", user: retryUser })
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
