// Settings' parts: groups, rows and controls, the people and invites, the token dialog, Plan on
// each hosted plan with the step before checkout and the moment after it, and the loading and
// failed states every section shares.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, waitFor } from "storybook/test"
import { Avatar } from "@/design-system/components/Avatar"
import { Switch } from "@/design-system/primitives/switch"
import { spendAllowance } from "../../../../fixtures/household/billing"
import {
	answered,
	DemoParts,
	Gallery,
	Ready,
	State,
} from "../../../../fixtures/household/demo-world"
import { useCurrentUser, useHouseholds, useInvites, useMembers, usePreparedInvites } from "../data"
import type { Limit } from "../limits"
import { DeleteAccount } from "./DeleteAccount"
import { InviteList } from "./InviteList"
import { MemberList } from "./MemberList"
import { PreCheckoutDialog } from "./PlanCheckout"
import { PlanSection } from "./PlanSection"
import { ControlRow, Group, Lede, Row, SectionLinkRow } from "./parts"
import { SafetyRules } from "./SafetyRules"
import { GroupSkeleton, LoadError } from "./states"
import { TokenDialog } from "./TokenDialog"

const meta = { title: "Settings" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const inSettings = (children: React.ReactNode) => () => (
	<DemoParts path="/settings">
		<Gallery>{children}</Gallery>
	</DemoParts>
)

export const Groups: Story = {
	render: inSettings(
		<>
			<Lede>What Buna knows about this household, and who can change it.</Lede>
			<Group label="Cooking" footer="Used when Buna plans your dinners.">
				<Row title="People at the table" value="4" />
				<Row title="Keep off" detail="Peanuts, and anything with coriander, for Mia" value="2" />
				<ControlRow
					title="Metric units"
					detail="Grams and millilitres"
					control={<Switch aria-label="Metric units" defaultChecked />}
				/>
			</Group>
			<Group label="Sections">
				<SectionLinkRow section="household" title="Household" value="3 people" />
				<SectionLinkRow section="food" title="Food" />
			</Group>
			<Group label="One person">
				<Row
					title="A name that is much too long for the row it has to sit in on a phone"
					detail="alex@example.com"
					leading={<Avatar name="Alex" />}
					trailing="Owner"
				/>
			</Group>
		</>,
	),
}

function Household({ iAmOwner }: { iAmOwner: boolean }) {
	const households = useHouseholds()
	const me = useCurrentUser()
	const first = answered(households)?.[0]
	const id = first?.householdId ?? null
	const members = answered(useMembers(id))
	const invites = answered(useInvites(id, iAmOwner))
	const prepared = answered(usePreparedInvites(id, iAmOwner)) ?? []
	const owner = answered(me)
	// The fake backend signs in the owner, so the member's view is drawn for the first member.
	const meId =
		(iAmOwner ? owner?.id : members?.find((member) => member.role === "member")?.userId) ?? null
	if (!first || !meId || !members || (iAmOwner && !invites)) return null
	return (
		<>
			<MemberList
				household={{ id: first.householdId, name: first.name }}
				members={members}
				meId={meId}
				iAmOwner={iAmOwner}
			/>
			{invites && iAmOwner ? (
				<InviteList invites={invites} prepared={prepared} now={Date.now()} />
			) : null}
		</>
	)
}
const people = (iAmOwner: boolean): Story => ({
	render: inSettings(<Household iAmOwner={iAmOwner} />),
	play: async () => {
		await screen.findAllByText("Chris")
	},
})
export const PeopleAsOwner = people(true)
/** Chris, in Ana's household. */
export const PeopleAsMember = people(false)

/** What somebody here can't have, and a rule Buna suggests. */
export const Safety: Story = {
	render: inSettings(<SafetyRules />),
	play: async () => {
		await screen.findByText("Chris: shellfish allergy")
	},
}

export const NewToken: Story = {
	render: inSettings(
		<Ready load={useHouseholds}>
			{([household]) =>
				household ? (
					<TokenDialog
						household={{ id: household.householdId, name: household.name }}
						open
						onOpenChange={nothing}
					/>
				) : null
			}
		</Ready>,
	),
	play: () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible()),
}

const onPlan = (
	scene: "free" | "plus",
	checkout?: "success" | "pack_success",
	limit?: Limit,
): Story => ({
	render: () => (
		<DemoParts
			path="/settings/plan"
			scene={scene}
			{...(limit ? { arrange: (fake) => spendAllowance(fake.db, limit) } : {})}
		>
			<Gallery>
				<PlanSection checkout={checkout} limit={limit} />
			</Gallery>
		</DemoParts>
	),
	play: async () => {
		await screen.findByText("This month")
		if (limit) await screen.findByText("Not now")
	},
})
/** Cloud Free, messages near the cap (honey) and imports used up; the owner can get Cloud Plus. */
export const PlanFree = onPlan("free")
/** Cloud Plus partway through the month, with pack messages left: a row of their own, never one number.
 *  Just bought, so it can still be withdrawn from. */
export const PlanPlus = onPlan("plus")
/** Back from checkout, before the provider has told us: it waits, and never says it worked yet. */
export const PlanSettingUp = onPlan("free", "success")
/** Back from checkout, and it is true. */
export const PlanAfterCheckout = onPlan("plus", "success")
/** Sent here by a used-up month: what ran out, when it's back, and what helps (Plus or the pack). */
export const PlanLimitFreeMessages = onPlan("free", undefined, "messages")
export const PlanLimitPlusMessages = onPlan("plus", undefined, "messages")
/** Plus with imports used up: the pack holds no imports, so only when they come back. */
export const PlanLimitPlusImports = onPlan("plus", undefined, "imports")
/** Free with a full library: how to make room, or Cloud Plus. */
export const PlanLimitFreeRecipes = onPlan("free", undefined, "recipes")

export const BeforeCheckout: Story = {
	render: inSettings(
		<PreCheckoutDialog open onOpenChange={nothing} money="€" now={Date.UTC(2026, 11, 25)} />,
	),
	play: () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible()),
}

export const Leaving: Story = { render: inSettings(<DeleteAccount />) }

export const States: Story = {
	render: inSettings(
		<>
			<State name="Failed">
				<LoadError message="Couldn't load your household." retry={nothing} />
			</State>
			<State name="Loading">
				<GroupSkeleton label="Members" rows={2} people />
				<GroupSkeleton label="Usually" rows={3} />
				<GroupSkeleton label="Connected" lines={2} />
			</State>
		</>,
	),
}
