// Session reads. The gate combines the auth session with three live reads (memberships, the person
// the backend sees, onboarding state) through the pure rules in rules.ts; the claim, sign-in and
// join pages read instance status and invite details. Every read is skipped until it can answer.
import { useEffect, useState } from "react"
import { api, type Loadable, querySpec, useBackend, useBackendQuery, useSession } from "@/backend"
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
	const onboarding = useBackendQuery(
		signedIn && households === "present"
			? querySpec(api.agent.onboarding.getState, {}, (raw) => onboardingStateSchema.parse(raw))
			: "skip",
	)
	return gateFor({
		path,
		href,
		session: session.status,
		households,
		onboarding: onboardingFrom(dataOf(onboarding)),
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
