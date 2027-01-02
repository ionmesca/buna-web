// Cook's parts: the steps (current, to come, with a tip, tools, many ingredients), the
// ingredients panel and the questions beside the steps, the timer dock with its timers running, ending and done, the hand-off to the
// next dish and each state without a recipe. Done's feedback is Plan's (Plan / Feedback).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DemoParts, Gallery, Ready, State } from "../../../../fixtures/household/demo-world"
import { type CookRecipe, useCookRecipe } from "../data"
import type { CookTimer } from "../machine"
import { placeOf } from "../parts"
import { type MealQueue, stepTimers } from "../rules"
import { CookTop } from "./CookChrome"
import { CookRail } from "./CookRail"
import { CookStack, type CookStackProps } from "./CookStack"
import { CookFailed, CookNotFound, CookSkeleton, NoSteps } from "./CookStates"
import { Handoff } from "./Handoff"
import { IngredientsPanel } from "./IngredientsPanel"
import { type StepTool, stepChips } from "./ingredients"
import { Kbd } from "./Kbd"
import { StepCard } from "./StepCard"
import { TimerDock, type TimerDockProps } from "./TimerDock"
import type { AskAt } from "./useCookAsk"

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

const LONG =
	"Turn the heat right down, lay the lid ajar and leave the sauce to bubble as slowly as it will go, stirring from the bottom every ten minutes and adding a splash of the pasta water whenever it looks dry, until the meat has fallen apart and the fat has gone clear at the edges."

/** One, several with long names, and one whose picture is not there. */
const TOOLS: StepTool[][] = [
	[{ key: "springform-tin", name: "Springform tin", size: "23 cm" }],
	[
		{ key: "food-processor", name: "Food processor or blender" },
		{ key: "baking-tin", name: "Baking tin", size: "2, each 23 × 33 cm" },
		{ key: "no-picture-yet", name: "Tagine" },
	],
]
/** On step 1: the rest wait in a quieter ink. Then the awkward ones: a long step, every ingredient. */
export const StepCards: Story = {
	render: cooking((recipe) => {
		const all = recipe.ingredients.map((_, i) => i)
		const steps = [
			...recipe.steps,
			{ ...recipe.steps[4], text: LONG, ingredientIndices: [], timers: [] },
			{ ...recipe.steps[4], text: "Lay everything out.", ingredientIndices: all, timers: [] },
		]
		return (
			<ol className="mx-auto flex max-w-xl flex-col gap-xl">
				{steps.map((step, index) => (
					<StepCard
						key={step.text}
						step={{ ...step, tools: TOOLS[index] ?? [] }}
						index={index}
						place={placeOf(steps, index)}
						current={index === 0 || index >= recipe.steps.length}
						chips={stepChips({ ...recipe, steps }, index, "original", 1)}
						part={index === 2 ? "On top" : undefined}
						asked={index === recipe.steps.length}
						onAsk={nothing}
						onIngredient={nothing}
						onSelect={nothing}
						cardRef={nothing}
					/>
				))}
			</ol>
		)
	}),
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
			<IngredientsPanel
				recipe={{
					...recipe,
					ingredients: recipe.ingredients.map((it, i) => ({
						...it,
						section: i < 3 ? "For the dal" : "On top",
					})),
				}}
				lens="metric"
				scale={1}
				servings={4}
				lastNote={undefined}
				linked={new Set([0, 3])}
			/>
		</Gallery>
	)),
}

/** Beside the steps: what the step takes, then a question about the step or about one ingredient. */
const beside = (at: AskAt | null, can = true) =>
	cooking((recipe) => {
		const reading = { recipe, lens: "original", scale: 1, servings: recipe.servings } as const
		const ask = {
			can,
			at,
			open: nothing,
			close: nothing,
			opened: 1,
			onTalking: nothing,
			talking: false,
		}
		return (
			<div className="flex h-[720px] justify-end">
				<CookRail
					step={1}
					panel={{ ...reading, lastNote: undefined }}
					asking={{ ...reading, current: 1, ask }}
				/>
			</div>
		)
	})
export const Beside: Story = { render: beside(null) }
export const AskingAboutAStep: Story = { render: beside({ step: 1 }) }
export const AnIngredient: Story = { render: beside({ step: 1, ingredient: 0 }) }
export const AnIngredientWithoutBuna: Story = { render: beside({ step: 1, ingredient: 0 }, false) }

const running = (id: string, label: string, seconds: number, left: number): CookTimer => ({
	id,
	label,
	seconds,
	stepIndex: 0,
	endsAt: Date.now() + left * 1000,
})
const timersOf = (props: Partial<TimerDockProps>): TimerDockProps => ({
	timers: [],
	dishKey: "dish",
	steps: [],
	startable: [],
	nameStartable: false,
	desktop: false,
	instant: true,
	pulse: { ids: [], at: 0 },
	onStart: nothing,
	onPause: nothing,
	onResume: nothing,
	onAddMinute: nothing,
	onStop: nothing,
	onFocusLost: nothing,
	onClear: nothing,
	...props,
})
const PAIR = [
	{ id: "0:a", stepIndex: 0, label: "Toast the spices", seconds: 120 },
	{ id: "0:b", stepIndex: 0, label: "Simmer the dal", seconds: 1500, fromMinutes: 20 },
]
const dock = (desktop: boolean) =>
	cooking((recipe) => {
		const startable = recipe.steps.flatMap((step, index) => stepTimers(step, index, undefined))
		const states: Array<[string, CookTimer[]]> = [
			["Ready to start", []],
			["Running", [running("dish/a", "Simmer the dal", 1200, 754)]],
			["Nearly there", [running("dish/b", "Soften the onion", 480, 25)]],
			["Paused", [{ ...running("dish/g", "Simmer the dal", 1200, 422), pausedAt: Date.now() }]],
			["Done", [running("dish/c", "Soften the onion", 600, -4)]],
			[
				"Three at once, one from another dish",
				[
					running("dish/d", "Simmer the dal", 1200, 754),
					running("rice/e", "Steam the rice", 600, 90),
					running("dish/f", "Soften the onion", 120, -4),
				],
			],
		]
		return (
			<Gallery>
				<State name="A step with two">
					<TimerDock {...timersOf({ desktop, startable: PAIR, nameStartable: true })} />
				</State>
				{states.map(([name, timers]) => (
					<State key={name} name={name}>
						<TimerDock
							{...timersOf({
								timers,
								desktop,
								startable: timers.length > 0 ? [] : startable.slice(0, 1),
							})}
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

const stack = (props: Partial<CookStackProps>) => (
	<div className="relative h-32 rounded-card shadow-hairline">
		<CookStack
			stackRef={null}
			dock={timersOf({ timers: [running("dish/a", "Soften the onion", 480, 372)] })}
			first={false}
			last={false}
			finishLabel="I cooked it"
			finishing={false}
			desktop={false}
			instant
			onNext={nothing}
			onBack={nothing}
			onAsk={nothing}
			onFinish={nothing}
			{...props}
		/>
	</div>
)
/** The timers over Next, the whole width of a phone. */
export const Bottom: Story = {
	globals: PHONE,
	render: cooking(() => (
		<Gallery>
			<State name="A timer and Next">{stack({})}</State>
			<State name="Two timers">
				{stack({
					dock: timersOf({
						timers: [
							running("dish/a", "Soften the onion", 480, 372),
							running("rice/b", "Steam the rice", 600, -4),
						],
					}),
				})}
			</State>
			<State name="The first step">{stack({ first: true, dock: undefined })}</State>
			<State name="The last step">{stack({ last: true, dock: undefined })}</State>
			<State name="A long dish, more to follow">
				{stack({
					last: true,
					finishLabel: "Slow-cooked Sicilian aubergine and cherry tomato caponata done",
				})}
			</State>
		</Gallery>
	)),
}

const rice = { dishId: "rice", recipeId: "rice", title: "Coconut rice", cooked: true }
const dal = { dishId: "dal", recipeId: "dal", title: "Red lentil dal", cooked: false, minutes: 40 }
const queue = { evening: [rice, dal], current: 0, next: dal }

export const NextDish: Story = {
	globals: PHONE,
	render: () => (
		<Handoff
			title="Coconut rice"
			next={dal}
			queue={queue}
			desktop={false}
			dock={null}
			onPutDown={nothing}
			onStart={nothing}
		/>
	),
}

export const Chrome: Story = {
	globals: PHONE,
	render: () => (
		<Gallery>
			<State name="One dish">
				<Top />
			</State>
			<State name="A recipe in parts">
				<Top steps={PARTS} step={4} />
			</State>
			<State name="The first of two">
				<Top queue={queue} />
			</State>
			<State name="The last of two">
				<Top queue={{ evening: [rice, dal], current: 1 }} />
			</State>
		</Gallery>
	),
}
const STEPS = Array.from({ length: 5 }, (_, i) => ({ text: `Step ${i + 1}`, timers: [] }))
const PARTS = ["Crust", "Crust", "Crust", "Filling", "Filling", "Blueberry sauce"].map(
	(section) => ({
		text: "Stir",
		timers: [],
		section,
	}),
)
const Top = (props: { queue?: MealQueue; step?: number; steps?: CookRecipe["steps"] }) => (
	<div className="relative h-32">
		<CookTop
			title="Coconut rice"
			step={props.step ?? 1}
			steps={props.steps ?? STEPS}
			queue={props.queue}
			onPutDown={nothing}
			onMenu={nothing}
			chromeRef={null}
		/>
	</div>
)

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
