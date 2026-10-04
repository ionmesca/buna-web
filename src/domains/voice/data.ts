// Voice's reads (AGENTS.md rule 1): what the scope keeper needs to tell a household still loading
// from one the backend confirms gone. Memberships and the person the backend sees are read as the
// session gate reads them, through its own rule (membershipFrom).
import { api, type Loadable, querySpec, useBackendQuery } from "@/backend"
import { currentUserSchema, householdSummariesSchema } from "@/backend/schemas/session"
import { useHousehold } from "@/domains/household"
import { membershipFrom } from "@/domains/session"
import { householdSeen, type NO_HOUSEHOLD } from "./scope"

const membershipsSpec = querySpec(api.householdMembers.listHouseholdsForUser, {}, (raw) =>
	householdSummariesSchema.parse(raw),
)
const namedSpec = querySpec(api.users.getCurrentUser, {}, (raw) => currentUserSchema.parse(raw))

const dataOf = <T>(loadable: Loadable<T>): T | undefined =>
	loadable.status === "ready" ? loadable.data : undefined

/** The signed-in person's household for voice's scope: its id, NO_HOUSEHOLD, or null (unknown). */
export function useScopeHousehold(signedIn: boolean): string | typeof NO_HOUSEHOLD | null {
	const household = useHousehold()
	const memberships = useBackendQuery(signedIn ? membershipsSpec : "skip")
	const named = useBackendQuery(signedIn ? namedSpec : "skip")
	return householdSeen(
		household,
		membershipFrom({ households: dataOf(memberships), user: dataOf(named) }),
	)
}
