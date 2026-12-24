// Settings' parts: groups, rows and controls, the people and invites, the token dialog, and the
// loading and failed states every section shares.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, waitFor } from "storybook/test"
import { Switch } from "@/design-system/primitives/switch"
import {
	answered,
	type DemoOptions,
	DemoParts,
	Gallery,
	Ready,
	State,
} from "../../../../fixtures/household/demo-world"
import { useCurrentUser, useHouseholds, useInvites, useMembers } from "../data"
import { DeleteAccount } from "./DeleteAccount"
import { InviteList } from "./InviteList"
import { MemberList } from "./MemberList"
import { ControlRow, Group, Lede, Monogram, Row, SectionLinkRow } from "./parts"
import { GroupSkeleton, LoadError } from "./states"
import { TokenDialog } from "./TokenDialog"

const meta = { title: "Settings" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const inSettings = (children: React.ReactNode, options?: DemoOptions) => () => (
	<DemoParts path="/settings" {...options}>
		<Gallery>{children}</Gallery>
	</DemoParts>
)

export const Groups: Story = {
	render: inSettings(
		<>
			<Lede>What Buna knows about this household, and who can change it.</Lede>
			<Group label="Cooking" footer="Used when Buna plans a week.">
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
				<SectionLinkRow section="preferences" title="Preferences" />
			</Group>
			<Group label="One person">
				<Row
					title="A name that is much too long for the row it has to sit in on a phone"
					detail="alex@example.com"
					leading={<Monogram name="Alex" />}
					trailing="Owner"
				/>
			</Group>
		</>,
	),
}

function Household({ iAmOwner }: { iAmOwner: boolean }) {
	const households = useHouseholds()
	const me = useCurrentUser()
	const id = answered(households)?.[0]?.householdId ?? null
	const members = answered(useMembers(id))
	const invites = answered(useInvites(id, iAmOwner))
	const meId = answered(me)?.id ?? null
	if (!id || !meId || !members || (iAmOwner && !invites)) return null
	return (
		<>
			<MemberList householdId={id} members={members} meId={meId} iAmOwner={iAmOwner} />
			{invites && iAmOwner ? <InviteList invites={invites} now={Date.now()} /> : null}
		</>
	)
}
const people = (iAmOwner: boolean, options?: DemoOptions): Story => ({
	render: inSettings(<Household iAmOwner={iAmOwner} />, options),
	play: async () => {
		await screen.findAllByText("Chris")
	},
})
export const PeopleAsOwner = people(true)
/** Ana as a member, in a household that is Chris's. */
export const PeopleAsMember = people(false, {
	arrange({ db }) {
		const [ana, chris] = db.all("householdMembers")
		if (ana) db.patch(ana._id, { role: "member" })
		if (chris) db.patch(chris._id, { role: "owner" })
	},
})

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

export const Leaving: Story = { render: inSettings(<DeleteAccount />) }

export const States: Story = {
	render: inSettings(
		<>
			<State name="Failed">
				<LoadError message="Couldn't load your household." retry={nothing} />
			</State>
			<State name="Loading">
				<GroupSkeleton />
			</State>
		</>,
	),
}
