// An app's request to connect, as its address carries it (OAuth's own names). Everything is kept as it
// was written: the backend decides what is right, and the app gets its `state` back untouched.
import { searchText } from "@/lib/search-params"

const PARAMS = {
	clientId: "client_id",
	redirectUri: "redirect_uri",
	responseType: "response_type",
	state: "state",
	codeChallenge: "code_challenge",
	codeChallengeMethod: "code_challenge_method",
	resource: "resource",
	scope: "scope",
} as const

export type AppRequest = Partial<Record<keyof typeof PARAMS, string>>

/** One of the app's values is there but can't be read as one text, so its answer would not match. */
export const isGarbled = (search: Record<string, unknown>) =>
	Object.values(PARAMS).some((param) => Array.isArray(search[param]))

const FIELDS = Object.entries(PARAMS) as Array<[keyof AppRequest, string]>

export function appRequestFrom(search: Record<string, unknown>): AppRequest {
	return Object.fromEntries(
		FIELDS.flatMap(([field, param]) => {
			const value = searchText(search[param])
			return value ? [[field, value]] : []
		}),
	)
}

/** The way back to this request after signing in. */
export function appRequestPath(request: AppRequest): string {
	const search = new URLSearchParams()
	for (const [field, param] of FIELDS) {
		const value = request[field]
		if (value) search.set(param, value)
	}
	return search.size > 0 ? `/authorize?${search}` : "/authorize"
}

/** What the backend needs to check the request; null when the app left something out. */
export function checkable({ state: _state, ...request }: AppRequest) {
	const { clientId, redirectUri, responseType, codeChallenge, codeChallengeMethod } = request
	if (!clientId || !redirectUri || !responseType || !codeChallenge || !codeChallengeMethod)
		return null
	return {
		clientId,
		redirectUri,
		responseType,
		codeChallenge,
		codeChallengeMethod,
		resource: request.resource ?? "",
		...(request.scope ? { scope: request.scope } : {}),
	}
}
