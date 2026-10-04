// Keeps voice in the signed-in person's current household (VoiceHost renders it once, inside the
// session gate). The same signal Chat follows (S8's ChatScope keeper): the page-level auth listener
// plus the current household id. The person counts as soon as the session knows them, so a person
// change ends a call even while the household loads; a household still loading, or none answered
// (the backend does that for a moment after sign-in, session/rules.ts membershipFrom), keeps the
// one known before. Lift-later: one shared scope helper for both.
import { useLayoutEffect } from "react"
import { useBackend, useSession } from "@/backend"
import { useHousehold } from "@/domains/household"
import { enterVoiceScope, leaveOnSignOut } from "../room"

export function useVoiceScope(): void {
	const { auth } = useBackend()
	const session = useSession()
	const household = useHousehold()
	useLayoutEffect(() => leaveOnSignOut(auth), [auth])
	const user = session.status === "signedIn" ? session.user.id : null
	const householdId = household.status === "ready" ? (household.data?.id ?? null) : null
	useLayoutEffect(() => {
		if (session.status === "loading") return
		enterVoiceScope(user ? { user, household: householdId } : null)
	}, [session.status, user, householdId])
}
