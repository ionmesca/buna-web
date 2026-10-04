// The household a Settings write acts on: the signed-in person's default one, as the backend
// resolves it (the same household every Settings read shows).
import type { ActionContext, Done } from "@/actions"
import { api } from "@/backend"

export const NO_HOUSEHOLD: Done = {
	ok: false,
	code: "no_household",
	message: "This account has no household.",
}

export async function currentHouseholdId(ctx: ActionContext): Promise<string | null> {
	const id = await ctx.backend.query(api.householdMembers.getMyDefaultHousehold, {})
	return typeof id === "string" && id ? id : null
}

/** This app's own origin, for links people open here (never heybuna.com). */
export const appOrigin = () => (typeof location === "undefined" ? "" : location.origin)
