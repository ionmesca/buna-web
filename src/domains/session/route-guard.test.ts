// Admission and the first gate read use the real auth store. The atom is the auth seam, as in
// backend/auth.test.ts; no screen or internal collaborator is mocked.
import { expect, test } from "vitest"
import type { AuthPort } from "@/backend"
import { type SessionAtom, sessionStore } from "@/backend/auth"
import { sessionRouting } from "./index"
import { gateFor } from "./rules"

function authWorld(initial: ReturnType<SessionAtom["get"]>) {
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
		...sessionStore(atom),
		signInSocial: async () => ({ ok: true }),
		signInEmail: async () => ({ ok: true }),
		sendSignInCode: async () => ({ ok: true }),
		signInWithCode: async () => ({ ok: true }),
		signInWithGoogleToken: async () => ({ ok: true }),
		signOut: async () => emit({ data: null, isPending: false }),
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
