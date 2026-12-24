// Cook's parts: a step card, the ingredients panel, the timer dock with its timers running, ending
// and done, the feedback form, the hand-off to the next dish and each state without a recipe.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { DemoParts, Gallery, Ready, State } from "../../../../fixtures/household/demo-world"
import { type CookRecipe, useCookRecipe } from "../data"
import type { CookTimer } from "../machine"
import { stepTimers } from "../rules"
import { CookFailed, CookNotFound, CookSkeleton, NoSteps } from "./CookStates"
import { FeedbackForm, type FeedbackFormProps, type Sentiment } from "./FeedbackForm"
import { Handoff } from "./Handoff"
import { IngredientsPanel } from "./IngredientsPanel"
import { stepChips } from "./ingredients"
import { Kbd } from "./Kbd"
import { StepCard } from "./StepCard"
import { TimerDock } from "./TimerDock"

const meta = { title: "Cook" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const PHONE = { density: "comfortable", viewport: { value: "phone", isRotated: false } }

const useDal = () => useCookRecipe("red-lentil-dal")
const cooking = (children: (recipe: CookRecipe) => React.ReactNode) => () => (
	<DemoParts path="/recipes/red-lentil-dal/cook">
		<Ready load={useDal}>{(recipe) => (recipe ? children(recipe) : null)}</Ready>
	</DemoParts>
)

export const StepCards: Story = {
	render: cooking((recipe) => (
		<ol className="mx-auto max-w-xl">
			{recipe.steps.map((step, index) => (
				<StepCard
					key={step.text}
					step={step}
					index={index}
					current
					chips={stepChips(recipe, index, "original", 1)}
					onSelect={nothing}
					cardRef={nothing}
				/>
			))}
		</ol>
	)),
}

export const IngredientsList: Story = {
	render: cooking((recipe) => (
		<Gallery>
			<IngredientsPanel
				recipe={recipe}
				lens="original"
				scale={2}
				servings={8}
				lastNote="A squeeze more lime next time."
				linked={new Set([0, 1])}
			/>
		</Gallery>
	)),
}

const running = (id: string, label: string, seconds: number, left: number): CookTimer => ({
	id,
	label,
	seconds,
	stepIndex: 0,
	endsAt: Date.now() + left * 1000,
})
const dock = (desktop: boolean) =>
	cooking((recipe) => {
		const startable = recipe.steps.flatMap((step, index) => stepTimers(step, index, undefined))
		const states: Array<[string, CookTimer[]]> = [
			["Ready to start", []],
			["Running", [running("a", "Simmer the dal", 1200, 754)]],
			["Nearly there", [running("b", "Soften the onion", 480, 25)]],
			["Done", [running("c", "Rice", 600, -4)]],
			[
				"Three at once",
				[
					running("d", "Simmer the dal", 1200, 754),
					running("e", "Rice", 600, 90),
					running("f", "Flatbreads", 120, -4),
				],
			],
		]
		return (
			<Gallery>
				{states.map(([name, timers]) => (
					<State key={name} name={name}>
						<TimerDock
							timers={timers}
							dishKey=""
							startable={timers.length > 0 ? [] : startable.slice(0, 1)}
							desktop={desktop}
							instant
							pulse={{ ids: [], at: 0 }}
							onStart={nothing}
							onAddMinute={nothing}
							onStop={nothing}
							onClear={nothing}
						/>
					</State>
				))}
			</Gallery>
		)
	})
export const Timers: Story = { globals: PHONE, render: dock(false) }
export const TimersOnDesktop: Story = {
	globals: { density: "compact", viewport: { value: "desktop", isRotated: false } },
	render: dock(true),
}

function Form(props: Partial<FeedbackFormProps>) {
	const [sentiment, setSentiment] = useState<Sentiment | null>(props.sentiment ?? null)
	const [note, setNote] = useState(props.note ?? "")
	return (
		<FeedbackForm
			lastNote={undefined}
			pending={false}
			failed={false}
			escSkips
			onSave={nothing}
			onSkip={nothing}
			{...props}
			sentiment={sentiment}
			onSentiment={setSentiment}
			note={note}
			onNote={setNote}
		/>
	)
}
export const Feedback: Story = {
	render: () => (
		<Gallery>
			<State name="As it opens">
				<Form />
			</State>
			<State name="With last time's note">
				<Form sentiment="up" lastNote="A squeeze more lime next time." />
			</State>
			<State name="Couldn't save">
				<Form sentiment="down" note="Too salty. Half the stock cube." failed />
			</State>
			<State name="Saving">
				<Form sentiment="up" pending />
			</State>
		</Gallery>
	),
}

export const NextDish: Story = {
	globals: PHONE,
	render: () => (
		<Handoff
			title="Coconut rice"
			next="Red lentil dal"
			desktop={false}
			dock={null}
			onStart={nothing}
			onNotYet={nothing}
		/>
	),
}

export const Keys: Story = {
	render: () => (
		<div className="flex gap-sm">
			<Kbd>I</Kbd>
			<Kbd>Esc</Kbd>
		</div>
	),
}

export const States: Story = {
	render: () => (
		<Gallery>
			<State name="Failed">
				<CookFailed onRetry={nothing} />
			</State>
			<State name="Not here">
				<CookNotFound onClose={nothing} />
			</State>
			<State name="A recipe with no steps">
				<NoSteps onClose={nothing} />
			</State>
		</Gallery>
	),
}
export const Loading: Story = { render: () => <CookSkeleton /> }
