// The auth port: everything the app asks of sign-in, sessions and tokens (auth.ts implements it,
// fake/fakeAuth.ts stands in for it). Types only.
import type { AuthAnswer } from "./auth-answers"
import type { Session } from "./auth-session"

export interface AuthPort {
	getSnapshot(): Session
	subscribe(listener: () => void): () => void
	signInEmail(input: { email: string; password: string }): Promise<AuthAnswer>
	signInSocial(input: {
		provider: "apple" | "google"
		next: string
		/** Have Google ask which account, for someone who just left one. */
		chooseAccount?: boolean
	}): Promise<AuthAnswer>
	/** Email a six-digit sign-in code. The answer never says whether the address has an account. */
	sendSignInCode(input: { email: string }): Promise<AuthAnswer>
	signInWithCode(input: { email: string; code: string }): Promise<AuthAnswer>
	/** Google One Tap: sign in with the ID token Google handed the page. */
	signInWithGoogleToken(input: { idToken: string }): Promise<AuthAnswer>
	signOut(): Promise<AuthAnswer>
	/** The Convex JWT for HTTP routes (the chat stream); null when signed out. */
	getToken(): Promise<string | null>
}

/** The port's sign-in methods, which auth-sign-in.ts implements and auth.ts loads on first use. */
export type SignInWays = Pick<
	AuthPort,
	"signInEmail" | "signInSocial" | "sendSignInCode" | "signInWithCode" | "signInWithGoogleToken"
>
