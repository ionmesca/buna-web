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
	// The early answer, once it lands, if it holds a token for the session the provider now holds.
	const usable = (answer: TokenAnswer) => {
		const jwt = answer?.data?.token
		const current = sessionId()
		return jwt && current && tokenSessionId(jwt) === current ? answer : undefined
	}
	const token: TokenCall = (options) => {
		const first = early
		early = undefined
		const left = EARLY_TOKEN_MS - (now() - askedAt)
		if (!first || left <= 0) return convex.token(options)
		const landed = first.then(usable)
		// It left first, so it usually lands first: wait a little for it. Past that, a fresh ask
		// goes out and whichever comes first wins, the early one only if usable, so a stalled early
		// ask never holds the socket for long and a slow one that does land is not wasted.
		let timer: ReturnType<typeof setTimeout> | undefined
		const grace = new Promise<"waited">((resolve) => {
			timer = setTimeout(() => resolve("waited"), Math.min(left, EARLY_GRACE_MS))
		})
		return Promise.race([landed, grace]).then((answer) => {
			clearTimeout(timer)
			if (answer && answer !== "waited") return answer
			const fresh = convex.token(options)
			if (answer === undefined) return fresh
			return new Promise<TokenAnswer>((resolve, reject) => {
				void landed.then((late) => late && resolve(late))
				fresh.then(resolve, reject)
			})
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
