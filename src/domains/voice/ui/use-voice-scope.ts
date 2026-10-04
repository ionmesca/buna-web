// Keeps voice in the signed-in person's current household (VoiceHost renders it once, inside the
// session gate). The same signal Chat follows (S8's ChatScope keeper): the page-level auth listener
// plus the current household id. The person counts as soon as the session knows them, so a person
// change ends a call even while the household loads. A household still loading keeps the one known
// before; a confirmed none (read as the gate reads it, scope.ts householdSeen) ends the call, which
// matters where the gate keeps the frame for a person with none (/settings/account).
// Lift-later: one shared scope helper for both.
import { useLayoutEffect } from "react"
import { api, querySpec, useBackend, useBackendQuery, useSession } from "@/backend"
import { useHousehold } from "@/domains/household"
import { enterVoiceScope, leaveOnSignOut } from "../room"
import { householdSeen } from "../scope"

const namedSpec = querySpec(api.users.getCurrentUser, {})

export function useVoiceScope(): void {
	const { auth } = useBackend()
	const session = useSession()
	const household = useHousehold()
	useLayoutEffect(() => leaveOnSignOut(auth), [auth])
	const user = session.status === "signedIn" ? session.user.id : null
	const named = useBackendQuery(user ? namedSpec : "skip")
	const householdId = householdSeen(household, named)
	useLayoutEffect(() => {
		if (session.status === "loading") return
		enterVoiceScope(user ? { user, household: householdId } : null)
	}, [session.status, user, householdId])
}
