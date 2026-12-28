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
	useConnection,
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
	sessionState,
} from "./rules"

export type { InviteDetails }

const dataOf = <T>(loadable: Loadable<T>): T | undefined =>
	loadable.status === "ready" ? loadable.data : undefined

/** Links the runtime's auth port for session actions while the calling component is mounted. */
export function useLinkedAuth(): void {
	const { auth } = useBackend()
	useEffect(() => linkAuth(auth), [auth])
}

export const householdsSpec = () =>
	querySpec(api.householdMembers.listHouseholdsForUser, {}, (raw) =>
		householdSummariesSchema.parse(raw),
	)

/**
 * This browser's place, or null where it gives none away: privacy browsers answer UTC, or Iceland,
 * which keeps UTC all year and so loses nothing by staying unreported.
 */
function placeZone(): string | null {
	const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
	if (!timeZone?.includes("/") || timeZone.startsWith("Etc/")) return null
	return timeZone === "Atlantic/Reykjavik" ? null : timeZone
}

/**
 * Tells the household which time zone this app runs in, so the backend's "today" is the family's
 * day and not UTC's. Once the person is in, and on return to the tab if they have travelled since.
 * Nobody waits for it: a report that fails is tried again on the next return. It is sent sparingly
 * and never queued offline, because closing the tab while one is pending would ask to stay.
 */
export function useReportTimeZone(entered: boolean): void {
	const { client } = useBackend()
	const connected = useConnection() !== "reconnecting"
	const households = dataOf(useBackendQuery(entered ? householdsSpec() : "skip"))
	const home = (households?.find((row) => row.isDefault) ?? households?.[0])?.householdId
	useEffect(() => {
		if (!home || !connected) return
		let reported: string | null = null
		const report = () => {
			const timeZone = document.hidden ? null : placeZone()
			if (!timeZone || timeZone === reported) return
			reported = timeZone
			client.mutation(api.households.reportTimeZone, { householdId: home, timeZone }).catch(() => {
				reported = null
			})
		}
		report()
		document.addEventListener("visibilitychange", report)
		return () => document.removeEventListener("visibilitychange", report)
	}, [client, connected, home])
}

/**
 * The signed-in person's memberships, as the gate reads them. A read that fails keeps the answer
 * last confirmed for the same account (heldMembership).
 */
function useMembership(account: string | null): Membership {
	const signedIn = account !== null
	const households = useBackendQuery(signedIn ? householdsSpec() : "skip")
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
 * household, or go to onboarding. `drawn` is the page on screen, which stays there while the next one
 * loads: one that this person may no longer see (they signed out) makes way at once.
 */
export function useSessionGate(path: string, href: string, drawn = path): Gate {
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
	const person = {
		session: sessionState(session),
		households,
		onboarding: assistant === false ? "done" : onboardingFrom(dataOf(onboarding)),
	} as const
	const gate = gateFor({ ...person, path, href })
	const leaving =
		gate.kind === "enter" && gateFor({ ...person, path: drawn, href }).kind !== "enter"
	return leaving ? { kind: "wait" } : gate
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
