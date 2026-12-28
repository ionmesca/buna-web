// The fake auth adapter (ADR 0004): a few known people, sign in and out, and a token. No network.
// Every known person's sign-in code is FAKE_SIGN_IN_CODE, once one has been sent.
import { AUTH_COPY, type AuthPort, type Session } from "../auth"
import { CODE_COPY } from "../auth-sign-in"

export interface FakeAuthUser {
	email: string
	password: string
	name: string
}

export const FAKE_SIGN_IN_CODE = "123456"

/** How long Google or Apple take to answer whoever comes to an open door. */
const PROVIDER_MS = 1200

export function createFakeAuth(options: {
	users: FakeAuthUser[]
	signedInAs?: string
	/** An open door: whoever comes, by any address or provider, is taken to be this person. */
	anyoneIs?: string
}): AuthPort {
	let session: Session = { status: "signedOut" }
	let count = 0
	const codesSent = new Set<string>()
	const guest = options.users.find((user) => user.email === options.anyoneIs)
	const known = (email: string) => options.users.find((user) => user.email === email) ?? guest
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
			if (guest) {
				setTimeout(() => signIn(guest), PROVIDER_MS)
				return { ok: true }
			}
			return { ok: false, code: "auth_failed", message: AUTH_COPY.generic }
		},
		async sendSignInCode({ email }) {
			if (!email.includes("@"))
				return { ok: false, code: "invalid_email", message: CODE_COPY.invalidEmail }
			codesSent.add(email)
			return { ok: true }
		},
		async signInWithCode({ email, code }) {
			const user = known(email)
			if (!user || !codesSent.has(email) || code !== FAKE_SIGN_IN_CODE)
				return { ok: false, code: "wrong_code", message: CODE_COPY.wrongCode }
			codesSent.delete(email)
			signIn(user)
			return { ok: true }
		},
		async signInWithGoogleToken() {
			return { ok: false, code: "auth_failed", message: AUTH_COPY.generic }
		},
		async signOut() {
			set({ status: "signedOut" })
			return { ok: true }
		},
		async getToken() {
			return session.status === "signedIn" ? `fake-token-${session.user.id}` : null
		},
	}
}

/** `auth` as an open that draws `account`'s remembered screens finds it: presumed to be theirs until
 *  `answer`, then whatever `auth` says. */
export function presumeFirst(auth: AuthPort, account: string): { port: AuthPort; answer(): void } {
	const presumed: Session = { status: "loading", presumed: account }
	const listeners = new Set<() => void>()
	let answered = false
	const emit = () => {
		for (const listener of [...listeners]) listener()
	}
	auth.subscribe(() => {
		if (answered) emit()
	})
	return {
		port: {
			...auth,
			getSnapshot: () => (answered ? auth.getSnapshot() : presumed),
			subscribe(listener) {
				listeners.add(listener)
				return () => listeners.delete(listener)
			},
		},
		answer() {
			answered = true
			emit()
		},
	}
}
