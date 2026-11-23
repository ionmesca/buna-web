// Which ways in this deployment offers. Read only by the sign-in page, so it stays out of the
// first load of a signed-in person.
import { api, type Loadable, querySpec, useBackendQuery } from "@/backend"
import type { Instance } from "./data"

export interface SignInOptions {
	google: boolean
	apple: boolean
	emailCode: boolean
	googleOneTapClientId: string | null
}

/** What a hosted Buna offered before `signInOptions:get` existed: both providers, no codes. */
const HOSTED_BEFORE_OPTIONS: SignInOptions = {
	google: true,
	apple: true,
	emailCode: false,
	googleOneTapClientId: null,
}

/**
 * `signInOptions:get` (public): which ways in this deployment offers. A backend too old to answer
 * falls back to what its edition offered then; null while neither has answered.
 */
export function useSignInOptions(instance: Loadable<Instance>): SignInOptions | null {
	const options = useBackendQuery(querySpec(api.signInOptions.get, {}))
	if (options.status === "ready") return options.data
	if (options.status !== "error" || instance.status !== "ready") return null
	return instance.data.edition === "cloud"
		? HOSTED_BEFORE_OPTIONS
		: { ...HOSTED_BEFORE_OPTIONS, google: false, apple: false }
}
