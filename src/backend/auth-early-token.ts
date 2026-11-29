// The first Convex token, asked for beside the session read instead of after it. Convex's
// better-auth provider reads the session, and only once it answers asks the Convex site for a token:
// two round trips in a row on every open. The token route checks the session itself, so a browser
// that holds a session can ask for both at once. The early answer is used once, only when it holds a
// token and is fresh; any other ask goes to the server as before.

interface TokenAnswer {
	data?: { token?: string | null } | null
}
type TokenCall = (options?: never) => Promise<TokenAnswer>

/** An early token older than this is not used: the provider asks again. */
export const EARLY_TOKEN_MS = 30_000

/** `client` with its first `convex.token()` already on its way. */
export function withEarlyToken<C extends { convex: { token: TokenCall } }>(
	client: C,
	now: () => number = Date.now,
): C {
	const convex = client.convex
	const askedAt = now()
	let early: Promise<TokenAnswer> | undefined = convex
		.token({ fetchOptions: { throw: false } } as never)
		.catch(() => ({ data: null }))
	const token: TokenCall = (options) => {
		const first = early
		early = undefined
		if (!first || now() - askedAt > EARLY_TOKEN_MS) return convex.token(options)
		return first.then((answer) => (answer?.data?.token ? answer : convex.token(options)))
	}
	const earlyConvex = new Proxy(convex, {
		get: (target, key, receiver) => (key === "token" ? token : Reflect.get(target, key, receiver)),
	})
	return new Proxy(client, {
		get: (target, key, receiver) =>
			key === "convex" ? earlyConvex : Reflect.get(target, key, receiver),
	})
}
