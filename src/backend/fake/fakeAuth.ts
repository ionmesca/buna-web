// The fake auth adapter (ADR 0004): a few known people, sign in and out, and a token. No network.
import { AUTH_COPY, type AuthPort, type Session } from "../auth"

export interface FakeAuthUser {
	email: string
	password: string
	name: string
}

export function createFakeAuth(options: { users: FakeAuthUser[]; signedInAs?: string }): AuthPort {
	let session: Session = { status: "signedOut" }
	let count = 0
	const listeners = new Set<() => void>()
	const set = (next: Session) => {
		session = next
		for (const listener of [...listeners]) listener()
	}
	const signIn = (user: FakeAuthUser) => {
		count += 1
		set({ status: "signedIn", user: { id: `users_${count}`, name: user.name, email: user.email } })
	}
	const initial = options.users.find((user) => user.email === options.signedInAs)
	if (initial) signIn(initial)
	return {
		getSnapshot: () => session,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		async signInEmail({ email, password }) {
			const user = options.users.find((u) => u.email === email && u.password === password)
			if (!user)
				return { ok: false, code: "wrong_credentials", message: AUTH_COPY.wrongCredentials }
			signIn(user)
			return { ok: true }
		},
		async signInSocial() {
			return { ok: false, code: "auth_failed", message: AUTH_COPY.generic }
		},
		async signOut() {
			set({ status: "signedOut" })
		},
		async getToken() {
			return session.status === "signedIn" ? `fake-token-${session.user.id}` : null
		},
	}
}
