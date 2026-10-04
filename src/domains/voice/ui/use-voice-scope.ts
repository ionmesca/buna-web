// Keeps voice in the signed-in person's current household (VoiceHost renders it once, inside the
// session gate). The same signal Chat follows (S8's ChatScope keeper): the page-level auth listener
// plus the current household id. While the session or the household is still loading, nothing
// changes; so too while no household is answered, which the backend does for a moment after
// sign-in (session/rules.ts membershipFrom). Lift-later: one shared scope helper for both.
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
	const householdId = household.status === "ready" ? (household.data?.id ?? null) : undefined
	useLayoutEffect(() => {
		if (session.status === "loading") return
		if (!user) return enterVoiceScope(null)
		if (householdId) enterVoiceScope({ user, household: householdId })
	}, [session.status, user, householdId])
}
