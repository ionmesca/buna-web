// Household: invites waiting for you, the members (an owner manages them), an owner's invite links,
// and Leave (not for a sole owner or the last person). Publishes the household's name and members,
// so a confirm can name who it is about.
import { useRunAction } from "@/actions"
import { useScreenContext } from "@/context"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import { type Household, useHousehold } from "@/domains/household"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import { type MemberRow, useCurrentUser, useInviteOffers, useInvites, useMembers } from "../data"
import { canLeaveHousehold } from "../rules"
import { InviteList } from "./InviteList"
import { InviteOffers } from "./InviteOffers"
import { MemberList } from "./MemberList"
import { Group } from "./parts"
import { Loaded } from "./states"

function LeaveHousehold({ householdId }: { householdId: string }) {
	const { run, pending } = useRunAction("leave_household")
	return (
		<Group>
			<Button
				variant="row"
				disabled={pending}
				onClick={() => void run({ householdId })}
				className="min-h-13 text-body text-error-ink"
			>
				Leave household
			</Button>
		</Group>
	)
}

function Members({ household, members }: { household: Household; members: MemberRow[] }) {
	const me = useCurrentUser()
	const invites = useInvites(household.id, household.isOwner)
	const meId = me.status === "ready" ? (me.data?.id ?? null) : null
	useScreenContext(SETTINGS_CONTEXT_KEY, "orient", {
		section: "household",
		household: {
			id: household.id,
			name: household.name,
			members: members.map((m) => ({ userId: m.userId, name: m.displayName })),
		},
	})
	const now = Date.now()
	return (
		<>
			<MemberList
				householdId={household.id}
				members={members}
				meId={meId}
				iAmOwner={household.isOwner}
			/>
			{household.isOwner ? (
				<Loaded value={invites} rows={2}>
					{(rows) => <InviteList invites={rows} now={now} />}
				</Loaded>
			) : null}
			{meId && canLeaveHousehold(members, meId) ? (
				<LeaveHousehold householdId={household.id} />
			) : null}
		</>
	)
}

function HouseholdBody({ household }: { household: Household }) {
	const members = useMembers(household.id)
	return (
		<Loaded value={members} rows={3}>
			{(rows) => <Members household={household} members={rows} />}
		</Loaded>
	)
}

export function HouseholdSection() {
	const household = useHousehold()
	const offers = useInviteOffers()
	return (
		<>
			{offers.status === "ready" ? <InviteOffers offers={offers.data} now={Date.now()} /> : null}
			<Loaded value={household} rows={3}>
				{(current) =>
					current ? (
						<HouseholdBody household={current} />
					) : (
						<EmptyState
							icon="household"
							title="This account has no household"
							message="Join one from an invite, or start your own."
						/>
					)
				}
			</Loaded>
		</>
	)
}
