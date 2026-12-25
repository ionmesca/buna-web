// Which ways in this deployment offers, and whether it is self-hosted. Read only by the sign-in page,
// so it stays out of the first load of a signed-in person. The last answer is kept on this browser
// (it names no account), so a returning visit draws the ways in at once; the live answer corrects it.
import { useEffect, useState } from "react"
import { z } from "zod/mini"
import { api, type Loadable, querySpec, useBackendQuery } from "@/backend"
import type { Instance } from "./data"

const KEY = "buna.signInOptions"

const optionsSchema = z.object({
	google: z.boolean(),
	apple: z.boolean(),
	emailCode: z.boolean(),
	googleOneTapClientId: z.nullable(z.string()),
})
const keptSchema = z.object({ options: optionsSchema, selfHost: z.boolean() })

export type SignInOptions = z.infer<typeof optionsSchema>
type Kept = z.infer<typeof keptSchema>

function readKept(): Kept | null {
	try {
		const parsed = keptSchema.safeParse(JSON.parse(window.localStorage.getItem(KEY) ?? "null"))
		return parsed.success ? parsed.data : null
	} catch {
		return null
	}
}

function keep(value: string): void {
	try {
		window.localStorage.setItem(KEY, value)
	} catch {}
}

/**
 * `signInOptions:get` (public) and the edition, live where they have answered, otherwise as this
 * browser last saw them. `options` is null while neither the live answer nor a kept one exists.
 */
export function useSignInOptions(instance: Loadable<Instance>): {
	options: SignInOptions | null
	selfHost: boolean
} {
	const live = useBackendQuery(querySpec(api.signInOptions.get, {}))
	const [kept] = useState(readKept)
	const options =
		live.status === "ready"
			? {
					google: live.data.google,
					apple: live.data.apple,
					emailCode: live.data.emailCode,
					googleOneTapClientId: live.data.googleOneTapClientId,
				}
			: (kept?.options ?? null)
	const selfHost =
		instance.status === "ready" ? instance.data.edition === "self_host" : (kept?.selfHost ?? false)
	const fresh =
		live.status === "ready" && instance.status === "ready"
			? JSON.stringify({ options, selfHost })
			: null
	useEffect(() => {
		if (fresh) keep(fresh)
	}, [fresh])
	return { options, selfHost }
}
