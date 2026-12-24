// The first session's parts: progress, Keep off with and without picks, and the first plan's cards
// in each state. The whole flow is under Screens (Onboarding).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { dishPhoto } from "../../../../fixtures/household/demo/photos"
import { Gallery, knownFindings } from "../../../../fixtures/household/demo-world"
import type { KeepOffPick } from "../allergens"
import type { RecommendationCard } from "../data"
import { FirstPlanCards } from "./FirstPlanCards"
import { Stepper } from "./Frame"
import { KeepOff } from "./KeepOff"
import { Monogram } from "./Monogram"
import type { CardStatus } from "./plan-ui"

const meta = { title: "Onboarding" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}

export const Progress: Story = {
	render: () => (
		<Gallery>
			<Stepper at={1} of={4} />
			<Stepper at={3} of={4} />
		</Gallery>
	),
}
export const People: Story = {
	render: () => (
		<div className="flex gap-sm">
			<Monogram name="Ana" />
			<Monogram name="Chris" />
			<Monogram name="Mia" size={56} />
		</div>
	),
}

function Picks({ start }: { start: KeepOffPick[] }) {
	const [picks, setPicks] = useState(start)
	return <KeepOff seats={["Ana", "Chris", "Mia"]} me="Ana" picks={picks} onPicks={setPicks} />
}
export const KeepOffNothingYet: Story = {
	render: () => (
		<Gallery>
			<Picks start={[]} />
		</Gallery>
	),
}
/** For everyone, for one person, and a word of their own. */
export const KeepOffWithPicks: Story = {
	render: () => (
		<Gallery>
			<Picks
				start={[
					{ item: "Peanuts", who: "Everyone" },
					{ item: "Milk", who: "Mia" },
					{ item: "Coriander", who: "Chris" },
				]}
			/>
		</Gallery>
	),
}

const day = (ahead: number) => new Date(Date.now() + ahead * 86_400_000).toLocaleDateString("en-CA")
const card = (id: string, title: string, ahead: number, photo?: string) =>
	({
		id,
		kind: "recipe_recommendation",
		title,
		reason: "Ready in 30 minutes",
		date: day(ahead),
		mealType: "dinner",
		...(photo ? { imageUrl: photo } : {}),
	}) as unknown as RecommendationCard
const CARDS = [
	card("1", "Red lentil dal", 0, dishPhoto("red-lentil-dal")),
	card("2", "Fish tacos", 1, dishPhoto("fish-tacos")),
	card("3", "Slow-cooked aubergine caponata with toasted almonds", 2),
	card("4", "Lentil curry", 3, dishPhoto("lentil-curry")),
]
const plan = (status: (card: RecommendationCard) => CardStatus) => (
	<FirstPlanCards
		cards={CARDS}
		status={status}
		today={day(0)}
		onToggle={nothing}
		onRetry={nothing}
	/>
)
export const FirstPlanChoosing: Story = {
	render: () => (
		<Gallery>{plan((each) => (each.title === "Fish tacos" ? "left_out" : "kept"))}</Gallery>
	),
	// A card left out dims to 60%, under the contrast axe asks for: Onboarding's own polish fixes it.
	parameters: knownFindings("color-contrast"),
}
export const FirstPlanOneRefused: Story = {
	render: () => (
		<Gallery>{plan((each) => (each.title === "Fish tacos" ? "failed" : "planned"))}</Gallery>
	),
}
