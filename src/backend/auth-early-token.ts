// The first Convex token, asked for beside the session read instead of after it. Convex's
// better-auth provider reads the session, and only once it answers asks the Convex site for a token:
// two round trips in a row on every open. The token route checks the session itself, so a browser
// that holds a session can ask for both at once. The early answer is used once, only when it holds a
// token, is fresh, and was minted for the session the provider now holds (a session that changed in
// between, say by a handover or a sign-in as someone else, must never run on another's token); any
// other ask goes to the server as before.

interface TokenAnswer {
	data?: { token?: string | null } | null
}
type TokenCall = (options?: never) => Promise<TokenAnswer>

/** An early token older than this is not used: the provider asks again. */
export const EARLY_TOKEN_MS = 30_000
/** How long the provider's ask waits for an early answer still on its way before asking afresh. */
export const EARLY_GRACE_MS = 3_000

/** The Better Auth session a Convex token was minted for (the convex plugin puts it in the JWT). */
export function tokenSessionId(token: string): string | undefined {
	try {
		const payload = token.split(".")[1] ?? ""
		const { sessionId } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")))
		return typeof sessionId === "string" ? sessionId : undefined
	} catch {
		return undefined
	}
}

interface EarlyOptions {
	/** The session the provider holds when it asks: the early token must belong to it. */
	sessionId: () => string | undefined
	now?: () => number
}

/** `client` with its first `convex.token()` already on its way. */
export function withEarlyToken<C extends { convex: { token: TokenCall } }>(
	client: C,
	{ sessionId, now = Date.now }: EarlyOptions,
): C {
	const convex = client.convex
	const askedAt = now()
	let early: Promise<TokenAnswer> | undefined = convex
		.token({ fetchOptions: { throw: false } } as never)
		.catch(() => ({ data: null }))
	const token: TokenCall = (options) => {
		const first = early
		early = undefined
		const left = EARLY_TOKEN_MS - (now() - askedAt)
		if (!first || left <= 0) return convex.token(options)
		// An early ask still on its way is waited for a little (it left first, so it usually lands
		// first), then let go for a fresh one, so a stalled request never holds the socket for long.
		let timer: ReturnType<typeof setTimeout> | undefined
		const expired = new Promise<TokenAnswer>((resolve) => {
			timer = setTimeout(() => resolve({ data: null }), Math.min(left, EARLY_GRACE_MS))
		})
		return Promise.race([first, expired]).then((answer) => {
			clearTimeout(timer)
			const jwt = answer?.data?.token
			const current = sessionId()
			return jwt && current && tokenSessionId(jwt) === current ? answer : convex.token(options)
		})
	}
	const earlyConvex = new Proxy(convex, {
		get: (target, key, receiver) => (key === "token" ? token : Reflect.get(target, key, receiver)),
	})
	return new Proxy(client, {
		get: (target, key, receiver) =>
			key === "convex" ? earlyConvex : Reflect.get(target, key, receiver),
	})
}
