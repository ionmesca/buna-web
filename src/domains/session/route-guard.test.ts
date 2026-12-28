// Admission and the first gate read use the real auth store. The atom is the auth seam, as in
// backend/auth.test.ts; no screen or internal collaborator is mocked.
import { expect, test } from "vitest"
import type { AuthPort } from "@/backend"
import { type SessionAtom, sessionStore } from "@/backend/auth"
import { sessionRouting } from "./index"
import { gateFor, sessionState } from "./rules"

function authWorld(initial: ReturnType<SessionAtom["get"]>, open: { presumed?: string } = {}) {
	let value = initial
	const listeners = new Set<() => void>()
	const atom: SessionAtom = {
		get: () => value,
		subscribe(listener) {
			listeners.add(listener)
			listener()
			return () => listeners.delete(listener)
		},
	}
	const auth: AuthPort = {
		...sessionStore(atom, open),
		signInSocial: async () => ({ ok: true }),
		signInEmail: async () => ({ ok: true }),
		sendSignInCode: async () => ({ ok: true }),
		signInWithCode: async () => ({ ok: true }),
		signInWithGoogleToken: async () => ({ ok: true }),
		signOut: async () => {
			emit({ data: null, isPending: false })
			return { ok: true }
		},
		getToken: async () => null,
	}
	function emit(next: ReturnType<SessionAtom["get"]>) {
		value = next
		for (const listener of [...listeners]) listener()
	}
	return { auth, emit, listeners }
}

const signedIn = {
	isPending: false,
	data: { user: { id: "fixture-a", name: "Fixture", email: "fixture@example.test" } },
}

for (const restoring of [true, false]) {
	test(`sign-out while the first screen loads cannot admit it (${restoring ? "restoring" : "restored"})`, async () => {
		const world = authWorld(restoring ? { isPending: true } : signedIn)
		const admitted = sessionRouting.guardSession(
			world.auth,
			{ pathname: "/plan", href: "/plan?view=grid" },
			new AbortController().signal,
		)
		if (restoring) world.emit(signedIn)
		await admitted // Admission answered; the route chunk is still loading, no gate mounted yet.
		world.emit({ data: null, isPending: false }) // Another tab signs out during that handoff.
		const firstGate = gateFor({
			path: "/plan",
			href: "/plan?view=grid",
			session: world.auth.getSnapshot().status,
			households: "unknown",
			onboarding: "unknown",
		})
		expect(firstGate).toEqual({ kind: "signIn", next: "/plan?view=grid" })
	})
}

test("a device that kept an account's screens opens the room before the session answers", async () => {
	const world = authWorld({ isPending: true }, { presumed: "users_ana" })
	const location = { pathname: "/plan", href: "/plan" }
	let admitted = false
	const guarded = sessionRouting
		.guardSession(world.auth, location, new AbortController().signal)
		.then(() => {
			admitted = true
		})
	await Promise.race([guarded, new Promise((resolve) => setTimeout(resolve, 0))])
	expect(admitted).toBe(true)

	world.emit({ data: null, isPending: false }) // The session had ended elsewhere.
	const gate = (session = world.auth.getSnapshot()) =>
		gateFor({
			path: location.pathname,
			href: location.href,
			session: sessionState(session),
			households: "unknown",
			onboarding: "unknown",
		})
	expect(gate()).toEqual({ kind: "signIn", next: "/plan" })
	world.emit({ isPending: true }) // Signing in again: the next answer is waited for.
	expect(gate()).toEqual({ kind: "wait" })
})

test("without kept screens, the room waits for the session", async () => {
	const world = authWorld({ isPending: true })
	let admitted = false
	void sessionRouting
		.guardSession(world.auth, { pathname: "/plan", href: "/plan" }, new AbortController().signal)
		.then(() => {
			admitted = true
		})
	await new Promise((resolve) => setTimeout(resolve, 0))
	expect(admitted).toBe(false)
	world.emit(signedIn)
	await expect.poll(() => admitted).toBe(true)
})

test("unobserved snapshot reads stay stable and cancelled restoration releases auth", async () => {
	const world = authWorld({ isPending: true })
	const snapshot = world.auth.getSnapshot()
	expect(world.auth.getSnapshot()).toBe(snapshot)
	const controller = new AbortController()
	const admission = sessionRouting.guardSession(
		world.auth,
		{ pathname: "/plan", href: "/plan" },
		controller.signal,
	)
	controller.abort()
	await expect(admission).rejects.toMatchObject({ name: "AbortError" })
	expect(world.listeners.size).toBe(0)
})
