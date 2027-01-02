// Household: invites waiting for you, its people (an owner manages them) and how to invite one more, and
// Leave (not for a sole owner or the last person). Publishes the household's name and members,
// so a confirm can name who it is about.
import { useRunAction } from "@/actions"
import { useScreenContext } from "@/context"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type Household, useHousehold } from "@/domains/household"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import {
	type MemberRow,
	useCurrentUser,
	useHasShoppingLink,
	useInviteOffers,
	useInvites,
	useMembers,
	usePreparedInvites,
} from "../data"
import { canLeaveHousehold } from "../rules"
import { InviteList, ShoppingLink } from "./InviteList"
import { InviteOffers } from "./InviteOffers"
import { MemberList } from "./MemberList"
import { Group, ROW_HEIGHT } from "./parts"
import { Loaded } from "./states"

function LeaveHousehold({ householdId }: { householdId: string }) {
	const { run, pending } = useRunAction("leave_household")
	return (
		<Group>
			<Button
				variant="row"
				disabled={pending}
				onClick={() => void run({ householdId })}
				className={cn("justify-start gap-md text-body text-error-ink", ROW_HEIGHT)}
			>
				<Icon name="signOut" size="md" />
				<span className="flex-1">Leave household</span>
			</Button>
		</Group>
	)
}

function Members({ household, members }: { household: Household; members: MemberRow[] }) {
	const me = useCurrentUser()
	const invites = useInvites(household.id, household.isOwner)
	const prepared = usePreparedInvites(household.id, household.isOwner)
	const shoppingLink = useHasShoppingLink(household.isOwner)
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
				household={household}
				members={members}
				meId={meId}
				iAmOwner={household.isOwner}
			/>
			{household.isOwner ? (
				<Loaded value={invites} label="Invites">
					{(rows) => (
						<InviteList
							invites={rows}
							prepared={prepared.status === "ready" ? prepared.data : []}
							taken={members.flatMap(({ picture }) => picture ?? [])}
							now={now}
						/>
					)}
				</Loaded>
			) : null}
			{shoppingLink ? <ShoppingLink householdId={household.id} /> : null}
			{meId && canLeaveHousehold(members, meId) ? (
				<LeaveHousehold householdId={household.id} />
			) : null}
		</>
	)
}

function HouseholdBody({ household }: { household: Household }) {
	const members = useMembers(household.id)
	return (
		<Loaded value={members} label={household.name} rows={2} people>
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
			{/* Its heading will be the name, not known yet: only its room. */}
			<Loaded value={household} label={"\u00a0"} rows={2} people>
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
