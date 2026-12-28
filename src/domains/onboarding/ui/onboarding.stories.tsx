// The first session, page by page, each in the states a person meets. The whole walk is `?demo=new` in
// the no-backend demo, and its first page is under Screens (Onboarding).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { dishCutout } from "../../../../fixtures/household/demo/photos"
import { DemoParts } from "../../../../fixtures/household/demo-world"
import { agentOf } from "../agents"
import type { BoardDish, Kitchen } from "../data"
import { ChooseStep } from "./ChooseStep"
import { ConnectStep } from "./ConnectStep"
import { FoodStep } from "./FoodStep"
import { KitchenStep } from "./KitchenStep"
import { PersonSheet } from "./PersonSheet"
import { TableStep } from "./TableStep"
import { foodsFor, foodsSaid } from "./use-steps"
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

const ME = { key: "You", name: "Ana", picture: "sheep" }
function Table({ said }: { said: string }) {
	const [text, setText] = useState(said)
	return (
		<TableStep text={text} me={ME} onText={setText} onNext={nothing} onBack={nothing} {...quiet} />
	)
}
export const TableNobodyYet: Story = { render: () => <Table said="" /> }
export const TablePhone: Story = {
	globals: PHONE,
	render: () => <Table said="Tom and the kids, Noah and Ida" />,
}

const SEATS = KITCHEN.people.map(({ key, name, picture }) => ({ key, name, picture }))
function Food({ said }: { said: Record<string, string[]> }) {
	const [cantEat, setCantEat] = useState(said)
	return (
		<FoodStep
			seats={SEATS.map((seat) => ({ ...seat, cantEat: foodsFor(cantEat)(seat.key) }))}
			foodsOf={foodsSaid(cantEat)}
			onFoods={(seat, foods) => setCantEat({ ...cantEat, [seat]: foods })}
			onNext={nothing}
			saving={false}
			onBack={nothing}
			error={null}
		/>
	)
}
export const FoodNothing: Story = { render: () => <Food said={{}} /> }
export const FoodPhone: Story = {
	globals: PHONE,
	render: () => <Food said={{ Everyone: ["Nuts", "Kiwi"], "4": ["Shellfish"] }} />,
}

function Choose({ start = [], dishes }: { start?: string[]; dishes?: BoardDish[] }) {
	const [chosen, setChosen] = useState(start)
	return (
		<ChooseStep
			board={
				dishes ? { status: "ready", data: dishes, reconnecting: false } : { status: "loading" }
			}
			chosen={chosen}
			onChosen={setChosen}
			onPlan={nothing}
			onChooseForMe={nothing}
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
export const ChoosingWaits: Story = { render: () => <Choose /> }
export const NothingToChoose: Story = { render: () => <Choose dishes={[]} /> }

const kitchen = (
	<KitchenStep
		kitchen={KITCHEN}
		onPerson={nothing}
		onKeep={nothing}
		onBack={nothing}
		onDone={nothing}
		error={null}
	/>
)
export const YourKitchen: Story = { render: () => kitchen }
export const YourKitchenPhone: Story = { globals: PHONE, render: () => kitchen }

export const OnePersonPhone: Story = {
	globals: PHONE,
	render: () => {
		const [, , mia, leo] = KITCHEN.people
		if (!mia || !leo) throw new Error("The story's people are gone")
		return (
			<DemoParts>
				<PersonSheet person={mia} others={[leo]} onDone={nothing} />
			</DemoParts>
		)
	},
}
