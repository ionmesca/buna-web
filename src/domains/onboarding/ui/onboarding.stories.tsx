// The first session, page by page, each in the states a person meets. The whole walk is `?demo=new` in
// the no-backend demo, and its first page is under Screens (Onboarding).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { dishCutout } from "../../../../fixtures/household/demo/photos"
import { DemoParts } from "../../../../fixtures/household/demo-world"
import { agentOf } from "../agents"
import { openQuestions } from "../assumed"
import type { BoardDish, Kitchen } from "../data"
import { tableOf } from "../known"
import { EVERYONE, sharedFoods } from "../rules"
import { type Answer, NOTHING_SAID, removed, renamed, seatsOf, sitting, withFoods } from "../table"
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

const connect = (sent: boolean, kitchen?: Kitchen) => (
	<ConnectStep
		agent={claude}
		address="https://buna.example.test/mcp"
		kitchen={kitchen}
		sent={sent}
		onSent={nothing}
		onBack={nothing}
		onNext={nothing}
		{...quiet}
	/>
)
export const SendTheMessage: Story = { render: () => connect(false) }
export const MessageSentPhone: Story = { globals: PHONE, render: () => connect(true) }
export const AgentIsIn: Story = { render: () => connect(true, KITCHEN) }
export const AgentIsInPhone: Story = { globals: PHONE, render: () => connect(true, KITCHEN) }

const PEOPLE = [{ key: "1", name: "Ana", you: true, cantEat: [] }]
const NEW = tableOf({ people: PEOPLE, householdCantEat: [], householdRules: [] }, "Ana")
const PICTURES = ["sheep", "pig", "duck", "rabbit"]
const seated = (answer: Answer) =>
	seatsOf(answer, NEW).map((seat, index) => ({ ...seat, picture: PICTURES[index] }))

function Table({ said, guests = [] }: { said: string; guests?: Answer["guests"] }) {
	const [answer, setAnswer] = useState<Answer>({ ...NOTHING_SAID, names: said, guests })
	const now = sitting(answer, NEW)
	return (
		<TableStep
			text={answer.names}
			seats={seated(now).map(({ key, name, picture }) => ({ key, name, picture }))}
			onText={(names) => setAnswer({ ...answer, names })}
			onName={(key, name) => setAnswer(renamed(now, NEW, key, name))}
			onRemove={(key) => setAnswer(removed(now, NEW, key))}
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
const FAMILY = ["Chris", "Mia", "Leo"].map((name, index) => ({ key: `seat-${index + 1}`, name }))
/** Come back to: they sit there, and the field is for somebody else. */
export const TableAgainPhone: Story = {
	globals: PHONE,
	render: () => <Table said="" guests={FAMILY} />,
}

function Food({
	said,
	own = {},
	assumed = [],
	error = null,
}: {
	said: Answer["cantEat"]
	/** Rules in somebody's own words, by who they are about. */
	own?: Record<string, string[]>
	assumed?: Kitchen["assumedAllergies"]
	error?: string | null
}) {
	const [answer, setAnswer] = useState<Answer>({ ...NOTHING_SAID, guests: FAMILY, cantEat: said })
	const seats = seated({ ...answer, typed: null })
	return (
		<FoodStep
			seats={seated(answer).map((seat) => ({ ...seat, rules: own[seat.key] }))}
			rules={own[EVERYONE] ?? []}
			questions={openQuestions(assumed, seats, PEOPLE, [])}
			onAnswer={nothing}
			foodsOf={(who) =>
				who === EVERYONE
					? sharedFoods(seats)
					: (seats.find((seat) => seat.key === who)?.cantEat ?? [])
			}
			onFoods={(who, foods) =>
				setAnswer({ ...answer, cantEat: withFoods(answer, NEW, who, foods) })
			}
			onTyped={(who, foods) => setAnswer((now) => ({ ...now, typed: { who, foods } }))}
			onSettle={nothing}
			onNext={nothing}
			saving={false}
			onBack={nothing}
			onSkip={nothing}
			error={error}
		/>
	)
}
export const FoodNothing: Story = { render: () => <Food said={{}} /> }
export const FoodPhone: Story = {
	globals: PHONE,
	render: () => (
		<Food said={{ Everyone: { Nuts: true, Kiwi: true }, "seat-3": { Shellfish: true } }} />
	),
}
/** Nobody has a food to tap, but rules in their own words. */
export const FoodOwnWords: Story = {
	globals: PHONE,
	render: () => (
		<Food said={{}} own={{ Everyone: ["Careful with nuts"], "seat-3": ["Eggs only baked"] }} />
	),
}
/** What the agent only assumed is asked, one answer each. */
export const FoodAssumed: Story = {
	globals: PHONE,
	render: () => (
		<Food
			said={{}}
			assumed={[
				{ who: "Leo", what: "no shellfish" },
				{ who: "Mia", what: "vegetarian" },
			]}
		/>
	),
}
export const FoodNotSaved: Story = {
	globals: PHONE,
	render: () => <Food said={{}} error="Something failed on our side, so try again in a minute." />,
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

const yours = (kitchen: Kitchen) => (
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
					onSave={nothing}
					onClose={nothing}
				/>
			</DemoParts>
		)
	},
}
