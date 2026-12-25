// Session reads. The gate combines the auth session with three live reads (memberships, the person
// the backend sees, onboarding state) through the pure rules in rules.ts; the claim, sign-in and
// join pages read instance status and invite details. Every read is skipped until it can answer.
import { useEffect, useState } from "react"
import {
	api,
	type Loadable,
	querySpec,
	useAssistantAnswer,
	useBackend,
	useBackendQuery,
	useSession,
} from "@/backend"
import {
	currentUserSchema,
	householdSummariesSchema,
	type InviteDetails,
	inviteDetailsSchema,
	onboardingStateSchema,
} from "@/backend/schemas/session"
import { linkAuth } from "./auth-link"
import {
	type ConfirmedMembership,
	type Gate,
	gateFor,
	heldMembership,
	type Membership,
	membershipFrom,
	onboardingFrom,
} from "./rules"

export type { InviteDetails }

const dataOf = <T>(loadable: Loadable<T>): T | undefined =>
	loadable.status === "ready" ? loadable.data : undefined

/** Links the runtime's auth port for session actions while the calling component is mounted. */
export function useLinkedAuth(): void {
	const { auth } = useBackend()
	useEffect(() => linkAuth(auth), [auth])
}

/**
 * The signed-in person's memberships, as the gate reads them. A read that fails keeps the answer
 * last confirmed for the same account (heldMembership).
 */
function useMembership(account: string | null): Membership {
	const signedIn = account !== null
	const households = useBackendQuery(
		signedIn
			? querySpec(api.householdMembers.listHouseholdsForUser, {}, (raw) =>
					householdSummariesSchema.parse(raw),
				)
			: "skip",
	)
	const user = useBackendQuery(
		signedIn
			? querySpec(api.users.getCurrentUser, {}, (raw) => currentUserSchema.parse(raw))
			: "skip",
	)
	const fresh = membershipFrom({ households: dataOf(households), user: dataOf(user) })
	const [last, setLast] = useState<ConfirmedMembership | null>(null)
	if (account && fresh !== "unknown" && (last?.account !== account || last.membership !== fresh))
		setLast({ account, membership: fresh }) // derived state, adjusted while rendering
	const failed = households.status === "error" || user.status === "error"
	return heldMembership(fresh, failed, account, last)
}

/**
 * What the app shows at `path` (`href` = path plus search): enter, wait, sign in, recover from no
 * household, or go to onboarding.
 */
export function useSessionGate(path: string, href: string): Gate {
	useLinkedAuth()
	const session = useSession()
	const signedIn = session.status === "signedIn"
	const households = useMembership(signedIn ? session.user.id : null)
	// Asked beside the membership reads, not after them: a person with no household gets an error
	// here that the gate never reads (it sends them to recovery on the membership answer alone).
	const onboarding = useBackendQuery(
		signedIn
			? querySpec(api.agent.onboarding.getState, {}, (raw) => onboardingStateSchema.parse(raw))
			: "skip",
	)
	// Onboarding is the agent's first plan: an install without the assistant goes straight in.
	const assistant = useAssistantAnswer()
	return gateFor({
		path,
		href,
		session: session.status,
		households,
		onboarding:
			assistant === false
				? "done"
				: assistant === undefined
					? "unknown"
					: onboardingFrom(dataOf(onboarding)),
	})
}

export interface Instance {
	claimed: boolean
	isInstanceOwner: boolean
	edition: "self_host" | "cloud"
}

/** `selfHost:instanceStatus` (public): claimed yet, this person the instance owner, which edition. */
export function useInstance(): Loadable<Instance> {
	return useBackendQuery(querySpec(api.selfHost.instanceStatus, {}))
}

/** `householdInvites:getInviteDetails` (public); null for a token that names no invite. */
export function useInvite(token: string | undefined): Loadable<InviteDetails | null> {
	return useBackendQuery(
		token
			? querySpec(api.householdInvites.getInviteDetails, { token }, (raw) =>
					inviteDetailsSchema.parse(raw),
				)
			: "skip",
	)
}
