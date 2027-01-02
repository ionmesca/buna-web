// The first session, page by page, each in the states a person meets. The whole walk is `?demo=new` in
// the no-backend demo, and its first page is under Screens (Onboarding).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import { dishCutout } from "../../../../fixtures/household/demo/photos"
import { DemoParts } from "../../../../fixtures/household/demo-world"
import { agentOf } from "../agents"
import { openQuestions } from "../assumed"
import type { ComeIn } from "../connected"
import type { BoardDish, Kitchen } from "../data"
import { type PersonChange, withChanges } from "../people-changes"
import { EVERYONE, sharedFoods } from "../rules"
import { foodChange, forEveryone, joining, personOf, seatsOf, sharedRules } from "../table"
import { ChooseStep } from "./ChooseStep"
import { ConnectStep } from "./ConnectStep"
import { FoodStep } from "./FoodStep"
import { KitchenStep } from "./KitchenStep"
import { PersonSheet } from "./PersonSheet"
import { TableStep } from "./TableStep"
import { WhoStep } from "./WhoStep"

const meta = { title: "Onboarding", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const PHONE = { viewport: { value: "phone", isRotated: false } }
const nothing = () => {}
const quiet = { onSkip: nothing, skipping: false, error: null }
const claude = agentOf("claude")

const KITCHEN: Kitchen = {
	state: "ready",
	by: { key: "claude", name: "Claude" },
	people: [
		{ key: "1", name: "Ana", you: true, picture: "sheep", cantEat: [], rules: [] },
		{ key: "2", name: "Chris", picture: "pig", cantEat: [], rules: [] },
		{ key: "3", name: "Mia", picture: "duck", cantEat: [], rules: ["Nuts only cooked"] },
		{ key: "4", name: "Leo", picture: "rabbit", cantEat: ["Shellfish"], rules: [] },
	],
	householdCantEat: [],
	householdRules: [],
	notLookedFor: [{ who: "Mia", what: "Nuts only cooked" }],
	assumedAllergies: [],
	dislikes: [{ key: "f", label: "Mushrooms" }],
	likes: [
		{ key: "a", label: "Tacos", cutoutUrl: dishCutout("fish-tacos") },
		{ key: "b", label: "Curries", cutoutUrl: dishCutout("red-lentil-curry") },
		{ key: "c", label: "Big salads" },
	],
	guesses: [
		{ key: "d", text: "Quick on weeknights" },
		{ key: "e", text: "Mild for the kids" },
	],
}

const dish = (title: string, picture: string, minutes: number): BoardDish => ({
	key: picture,
	title,
	minutes,
	cutoutUrl: dishCutout(picture) ?? null,
	imageUrl: null,
	clashes: [],
})
const CONNECTIONS = connectedTokensSchema.parse([
	{ _id: "t1", label: "Claude", createdAt: 1, provenHost: "claude.ai" },
])
const DISHES: BoardDish[] = [
	{ ...dish("Fish tacos", "fish-tacos", 30), plannedBy: { key: "claude", name: "Claude" } },
	dish("Red lentil curry", "red-lentil-curry", 45),
	dish("Shakshuka", "shakshuka", 30),
	dish("Pizza margherita", "italian-pizza-margherita", 40),
	dish("Beetroot borscht", "beet-borscht", 70),
	{ ...dish("Slow-cooked aubergine with toasted almonds", "", 95), cutoutUrl: null },
]

const who = <WhoStep onPick={nothing} {...quiet} />
export const Who: Story = { render: () => who }
export const WhoPhone: Story = { globals: PHONE, render: () => who }

const CLAUDE: ComeIn = { name: "Claude", mark: "claude" }
const connect = (sent: boolean, kitchen?: Kitchen, connected?: ComeIn) => (
	<ConnectStep
		agent={claude}
		address="https://buna.example.test/mcp"
		kitchen={kitchen}
		connected={connected}
		sent={sent}
		onSent={nothing}
		onBack={nothing}
		onNext={nothing}
		{...quiet}
	/>
)
export const SendTheMessage: Story = { render: () => connect(false) }
export const MessageSentPhone: Story = { globals: PHONE, render: () => connect(true) }
/** Connected, and it has said nothing about the household. */
const NOBODY_YET: Kitchen = { ...KITCHEN, state: "empty", by: null, people: [] }
export const AgentConnected: Story = { render: () => connect(true, NOBODY_YET, CLAUDE) }
export const AgentConnectedPhone: Story = {
	globals: PHONE,
	render: () => connect(true, NOBODY_YET, CLAUDE),
}
export const AgentIsIn: Story = { render: () => connect(true, KITCHEN) }
export const AgentIsInPhone: Story = { globals: PHONE, render: () => connect(true, KITCHEN) }

/** What is said in a story stays in it. */
function useStoryKitchen(start: Kitchen) {
	const [kitchen, setKitchen] = useState(start)
	const change = (key: string, now: PersonChange | null) =>
		setKitchen((before) => withChanges(before, [{ key, now }]))
	return [kitchen, change] as const
}
const FAMILY: Kitchen = {
	...KITCHEN,
	people: KITCHEN.people.map((person) => ({ ...person, cantEat: [], rules: [] })),
}
const ALONE: Kitchen = { ...FAMILY, people: FAMILY.people.slice(0, 1) }

function Table({ said, start = ALONE }: { said: string; start?: Kitchen }) {
	const [text, setText] = useState(said)
	const [kitchen, change] = useStoryKitchen(start)
	const free = ["pig", "duck", "rabbit", "hen", "cow"].slice(kitchen.people.length - 1)
	return (
		<TableStep
			text={text}
			people={kitchen.people.map(({ key, name, picture, you }) => ({ key, name, picture, you }))}
			joining={joining(text, kitchen).map((name, index) => ({
				key: `new: ${name}`,
				name,
				picture: free[index],
			}))}
			onText={setText}
			onName={(key, name) => change(key, { name })}
			onRemove={(key) => change(key, null)}
			onNext={nothing}
			saving={false}
			onBack={nothing}
			{...quiet}
		/>
	)
}
export const TableNobodyYet: Story = { render: () => <Table said="" /> }
export const TablePhone: Story = {
	globals: PHONE,
	render: () => <Table said="Tom and the kids, Noah and Ida" />,
}
/** Come back to: they sit there, and the field is for somebody else. */
export const TableAgainPhone: Story = {
	globals: PHONE,
	render: () => <Table said="" start={FAMILY} />,
}

function Food({ start = FAMILY, error = null }: { start?: Kitchen; error?: string | null }) {
	const [kitchen, change] = useStoryKitchen(start)
	const seats = seatsOf(kitchen)
	const own = {
		rulesOf: (who: string) =>
			sharedRules(who === EVERYONE ? seats : [personOf(seats, who) ?? []].flat()),
		goneOf: () => [],
		onRule: (who: string, rule: string) => change(who, { removeRules: [rule] }),
	}
	return (
		<FoodStep
			seats={seats}
			rules={kitchen.householdRules}
			own={own}
			questions={openQuestions(kitchen.assumedAllergies, seats, [])}
			onAnswer={nothing}
			foodsOf={(who) =>
				who === EVERYONE ? sharedFoods(seats) : (personOf(seats, who)?.cantEat ?? [])
			}
			onFoods={(who, foods) => {
				if (who !== EVERYONE)
					return change(who, foodChange(personOf(seats, who)?.cantEat ?? [], foods) ?? {})
				for (const { key, now } of forEveryone(seats, {}, foods).changes) change(key, now)
			}}
			onNext={nothing}
			saving={false}
			onBack={nothing}
			onSkip={nothing}
			error={error}
		/>
	)
}
/** The family with something said about Leo. */
const withLeo = (leo: Partial<Kitchen["people"][number]>): Kitchen => ({
	...FAMILY,
	people: FAMILY.people.map((person) => (person.name === "Leo" ? { ...person, ...leo } : person)),
})
export const FoodNothing: Story = { render: () => <Food /> }
export const FoodPhone: Story = {
	globals: PHONE,
	render: () => (
		<Food start={{ ...withLeo({ cantEat: ["Shellfish"] }), householdCantEat: ["Nuts", "Kiwi"] }} />
	),
}
/** Nobody has a food to tap, but rules in their own words. */
export const FoodOwnWords: Story = {
	globals: PHONE,
	render: () => (
		<Food
			start={{ ...withLeo({ rules: ["Eggs only baked"] }), householdRules: ["Careful with nuts"] }}
		/>
	),
}
/** What the agent only assumed is asked, one answer each. */
export const FoodAssumed: Story = {
	globals: PHONE,
	render: () => (
		<Food
			start={{
				...FAMILY,
				assumedAllergies: [
					{ who: "Leo", what: "no shellfish" },
					{ who: "Mia", what: "vegetarian" },
				],
			}}
		/>
	),
}
export const FoodNotSaved: Story = {
	globals: PHONE,
	render: () => <Food error="Something failed on our side, so try again in a minute." />,
}

function Choose({
	start = [],
	dishes,
	unchecked = [],
	likes = [],
}: {
	start?: string[]
	dishes?: BoardDish[]
	unchecked?: string[]
	likes?: Array<{ key: string; label: string }>
}) {
	const [chosen, setChosen] = useState(start)
	return (
		<ChooseStep
			board={
				dishes
					? { status: "ready", data: { prepared: true, dishes, unchecked }, reconnecting: false }
					: { status: "loading" }
			}
			connections={CONNECTIONS}
			chosen={chosen}
			onChosen={setChosen}
			onPlan={nothing}
			onChooseForMe={nothing}
			likes={likes}
			onKeep={nothing}
			onLike={async () => null}
			onLeave={nothing}
			busy={false}
			onBack={nothing}
			error={null}
		/>
	)
}
export const Choosing: Story = {
	render: () => <Choose start={["fish-tacos", "shakshuka"]} dishes={DISHES} />,
}
export const ChoosingPhone: Story = {
	globals: PHONE,
	render: () => <Choose start={["fish-tacos"]} dishes={DISHES} />,
}
/** Foods nobody can look for in the dishes: it says so. */
export const ChoosingUnchecked: Story = {
	globals: PHONE,
	render: () => <Choose dishes={DISHES} unchecked={["kiwi", "raw celery"]} />,
}
/** What no dish here stands for is typed under them. */
export const ChoosingTyped: Story = {
	globals: PHONE,
	render: () => <Choose dishes={DISHES.slice(0, 2)} likes={[{ key: "s", label: "Sushi" }]} />,
}
/** What the agent brought along, and somebody here can't eat. */
export const ChoosingAllergy: Story = {
	globals: PHONE,
	render: () => {
		const [tacos, ...others] = DISHES
		if (!tacos) throw new Error("The story's dishes are gone")
		const clashes = [
			{ person: "Leo", allergy: "fish" },
			{ person: "Mia", allergy: "gluten" },
		]
		return <Choose dishes={[{ ...tacos, clashes }, ...others]} />
	},
}
export const ChoosingWaits: Story = { render: () => <Choose /> }
export const NothingToChoose: Story = { render: () => <Choose dishes={[]} /> }

const yours = (kitchen: Kitchen, unsaved: string | null = null) => (
	<KitchenStep
		kitchen={kitchen}
		questions={[]}
		onFoods={nothing}
		onPerson={nothing}
		onKeep={nothing}
		onLike={async () => null}
		onDislike={async () => null}
		onBack={nothing}
		onDone={nothing}
		leaving={false}
		unsaved={unsaved}
		error={null}
	/>
)
export const YourKitchen: Story = { render: () => yours(KITCHEN) }
export const YourKitchenPhone: Story = { globals: PHONE, render: () => yours(KITCHEN) }
/** What counts for everybody, and for somebody who only stands in the notes. */
export const YourKitchenEverybody: Story = {
	globals: PHONE,
	render: () =>
		yours({
			...KITCHEN,
			householdCantEat: ["Pork", "Halal"],
			householdRules: ["Grandma: no shellfish"],
		}),
}

export const YourKitchenUnsavedPhone: Story = {
	globals: PHONE,
	render: () =>
		yours(
			KITCHEN,
			"Couldn't save nuts for Leo. Something failed on our side, so try again in a minute.",
		),
}

export const OnePersonPhone: Story = {
	globals: PHONE,
	render: () => {
		const [, , mia, leo] = KITCHEN.people
		if (!mia || !leo) throw new Error("The story's people are gone")
		return (
			<DemoParts>
				<PersonSheet
					person={{
						...mia,
						rules: [...mia.rules, "Sesame gives her a rash, a little oil is fine"],
					}}
					others={[leo]}
					unsaved={null}
					onSave={nothing}
					onClose={nothing}
				/>
			</DemoParts>
		)
	},
}
