// The Plan's parts: a meal as a row and as a card in every status, the toolbar's filters, the when
// bar, the sheets a meal opens, and each empty, loading and failed state. Whole screens are under
// Screens (src/shell/screens.stories.tsx).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fireEvent, screen, userEvent, waitFor } from "storybook/test"
import { answered, DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import { usePlanHistory, usePlanWindow, useToday } from "../data"
import type { MealStatus, PlanMeal } from "../rows"
import type { FilterId } from "../rules"
import { AddMealSheet } from "./AddMealSheet"
import { type PlanHost, PlanHostProvider } from "./context"
import { UpcomingBands } from "./DayBands"
import { FeedbackControl } from "./FeedbackControl"
import { GridCard } from "./GridCard"
import { MealMenus } from "./MealMenu"
import { MealRow } from "./MealRow"
import { MoveSheet } from "./MoveSheet"
import { PlanFilters } from "./PlanFilters"
import { HistoryEmpty, NothingAhead, PlanError, PlanLoading, WeekEmpty } from "./PlanStates"
import { ResolveSheet } from "./ResolveSheet"
import { StatusMark } from "./StatusMark"
import { SwapDrawer } from "./SwapDrawer"
import { WhenBar } from "./WhenBar"

const meta = { title: "Plan" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const refused = { ok: false as const, error: { code: "not_here", message: "Only a story." } }

/** Every meal the demo's Plan has loaded, ahead and behind, once both reads are in. */
function useMeals(): PlanMeal[] | null {
	const today = useToday()
	const plan = answered(usePlanWindow(today))
	const history = answered(usePlanHistory(today))
	if (!plan || !history) return null
	return [...plan.today, ...plan.upcoming, ...history.flatMap((day) => day.meals)]
}

function WithMeals({
	children,
	run = async () => refused as never,
}: {
	children(rows: PlanMeal[], today: string): React.ReactNode
	run?: PlanHost["run"]
}) {
	const today = useToday()
	const rows = useMeals()
	const host: PlanHost = {
		today,
		openMeal: nothing,
		openRecipe: nothing,
		openSwap: nothing,
		openMove: nothing,
		openAddMeal: nothing,
		run,
		navigate: nothing,
		askAgent: nothing,
	}
	if (!rows) return null
	return <PlanHostProvider host={host}>{children(rows, today)}</PlanHostProvider>
}

const inPlan =
	(children: (rows: PlanMeal[], today: string) => React.ReactNode, run?: PlanHost["run"]) => () => (
		<DemoParts>
			<WithMeals run={run}>{children}</WithMeals>
		</DemoParts>
	)

function meal(rows: PlanMeal[], title: string): PlanMeal {
	const found = rows.find((row) => row.title === title)
	if (!found) throw new Error(`No “${title}” in the demo's plan`)
	return found
}

/** A dinner nobody said anything about. Yesterday's own unmarked one reaches History only once the
 *  backend's UTC day has turned, so this is a cooked one with its mark taken off. */
const unmarked = (rows: PlanMeal[]): PlanMeal => ({
	...meal(rows, "Beef ragu with pappardelle"),
	status: "planned",
})

/** One meal of each kind the row draws differently, by what it is. */
const kinds = (rows: PlanMeal[]): Array<[string, PlanMeal]> => [
	["Planned today", meal(rows, "Lentil and squash soup")],
	["Suggested by Buna", meal(rows, "Miso glazed salmon")],
	["One dish of two", meal(rows, "Mexican red rice")],
	["Cooked, with a photo", meal(rows, "Yoghurt and berry bowls")],
	["Skipped", meal(rows, "Charred broccoli grain bowl")],
	["Past and never marked", unmarked(rows)],
	[
		"A long title",
		{
			...meal(rows, "Fish tacos"),
			title: "Slow-cooked Sicilian aubergine and cherry tomato caponata with toasted almonds",
		},
	],
]

export const Rows: Story = {
	render: inPlan((rows) => (
		<Gallery>
			{kinds(rows).map(([name, row]) => (
				<State key={name} name={name}>
					<MealRow row={row} />
				</State>
			))}
		</Gallery>
	)),
}

export const DenseRows: Story = {
	globals: { density: "compact", viewport: { value: "desktop", isRotated: false } },
	render: inPlan((rows) => (
		<div>
			{kinds(rows).map(([name, row]) => (
				<MealRow key={name} row={row} dense />
			))}
		</div>
	)),
}

/** Two days as bands on a wide window: one with its meals, and the days after it with none. */
export const DayBands: Story = {
	globals: { density: "compact", viewport: { value: "desktop", isRotated: false } },
	render: inPlan((rows, today) => (
		<UpcomingBands
			today={rows.filter((row) => row.date === today)}
			upcoming={[meal(rows, "Miso glazed salmon")]}
			filtered={false}
			through={today}
			ended
			after={null}
		/>
	)),
}

/** A right-click, or a long press, on the row: the menu opens there and the row stays marked. */
export const MealMenuOpen: Story = {
	render: inPlan((rows) => (
		<MealMenus rows={rows}>
			<MealRow row={meal(rows, "Lentil and squash soup")} />
		</MealMenus>
	)),
	play: async () => {
		const row = await screen.findByRole("link", { name: /^Lentil/ })
		fireEvent.contextMenu(row, { clientX: 120, clientY: 40 })
		await waitFor(() => expect(screen.getByRole("menu")).toBeVisible())
	},
}

export const GridCards: Story = {
	render: inPlan((rows) => (
		<div className="grid grid-cols-[repeat(auto-fill,150px)] gap-lg">
			{kinds(rows).map(([name, row]) => (
				<GridCard key={name} row={row} />
			))}
		</div>
	)),
}

const STATUSES: MealStatus[] = ["suggested", "planned", "cooked", "skipped"]
export const StatusMarks: Story = {
	render: () => (
		<Gallery>
			{STATUSES.map((status) => (
				<State key={status} name={status}>
					<StatusMark status={status} />
				</State>
			))}
		</Gallery>
	),
}

function Filters({ rows }: { rows: PlanMeal[] }) {
	const [value, setValue] = useState<FilterId[]>(["status:suggested"])
	return <PlanFilters rows={rows} value={value} onChange={setValue} />
}
export const FiltersOpen: Story = {
	render: inPlan((rows) => <Filters rows={rows} />),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: /filter/i }))
		// Checked once it has arrived, not while it fades in.
		const filters = await screen.findByRole("dialog", { name: "Filters" })
		await waitFor(() => expect(filters.getAnimations({ subtree: true })).toHaveLength(0))
	},
}

function When({ lead, today }: { lead: "For" | "To"; today: string }) {
	const [when, setWhen] = useState({ date: today, mealType: "dinner" as PlanMeal["mealType"] })
	return <WhenBar lead={lead} today={today} {...when} onChange={setWhen} />
}
export const WhenBars: Story = {
	render: inPlan((_, today) => (
		<Gallery>
			<State name="Adding, the days open">
				<When lead="For" today={today} />
			</State>
			<State name="Moving">
				<When lead="To" today={today} />
			</State>
		</Gallery>
	)),
	play: async () => {
		const [day] = await screen.findAllByRole("button", { name: /^Day:/ })
		if (day) await userEvent.click(day)
	},
}

/** Open and at rest: contrast is read where the sheet ends up, not over the page it rises across. */
const dialogOpens = () =>
	waitFor(() => {
		const sheet = screen.getByRole("dialog")
		expect(sheet).toBeVisible()
		// A phone sheet has its driver once the code that moves it is here.
		if (sheet.dataset.shape === "drawer") expect(sheet).toHaveAttribute("data-driver")
		expect(sheet.getAnimations()).toHaveLength(0)
	})

export const SwapSheet: Story = {
	render: inPlan((rows) => <SwapDrawer row={meal(rows, "Miso glazed salmon")} onClose={nothing} />),
	play: dialogOpens,
}
export const MealSheetToday: Story = {
	render: inPlan((rows) => (
		<ResolveSheet row={meal(rows, "Lentil and squash soup")} onClose={nothing} />
	)),
	play: dialogOpens,
}
export const MealSheetSuggested: Story = {
	render: inPlan((rows) => (
		<ResolveSheet row={meal(rows, "Miso glazed salmon")} onClose={nothing} />
	)),
	play: dialogOpens,
}
export const MealSheetCooked: Story = {
	render: inPlan((rows) => (
		<ResolveSheet row={meal(rows, "Beef ragu with pappardelle")} onClose={nothing} />
	)),
	play: dialogOpens,
}
export const MealSheetPast: Story = {
	render: inPlan((rows) => <ResolveSheet row={unmarked(rows)} onClose={nothing} />),
	play: dialogOpens,
}
export const MealSheetSkipped: Story = {
	render: inPlan((rows) => (
		<ResolveSheet row={meal(rows, "Charred broccoli grain bowl")} onClose={nothing} />
	)),
	play: dialogOpens,
}
export const MoveMealSheet: Story = {
	render: inPlan((rows) => (
		<MoveSheet row={meal(rows, "Fish tacos")} rows={rows} onClose={nothing} />
	)),
	play: dialogOpens,
}
export const AddMeal: Story = {
	render: inPlan((_, today) => (
		<AddMealSheet
			initial={{ date: today, mealType: "lunch" }}
			onClose={nothing}
			onAdded={nothing}
		/>
	)),
	play: dialogOpens,
}

/** Between the tap and the backend's answer. */
export const AddingAMeal: Story = {
	render: inPlan(
		(_, today) => (
			<AddMealSheet
				initial={{ date: today, mealType: "lunch" }}
				onClose={nothing}
				onAdded={nothing}
			/>
		),
		() => new Promise<never>(nothing),
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "Add Lentil curry" }))
		await waitFor(() => expect(screen.getByText("Adding…")).toBeVisible())
	},
}

export const Feedback: Story = {
	render: () => (
		<Gallery>
			<State name="After a cook">
				<FeedbackControl onSave={nothing} quietTitle="Didn't cook it" onQuiet={nothing} />
			</State>
			<State name="On Done, with last time's note">
				<FeedbackControl
					onSave={nothing}
					quietTitle="Skip"
					onQuiet={nothing}
					lastNote="A squeeze more lime next time."
				/>
			</State>
			<State name="Couldn't save">
				<FeedbackControl onSave={nothing} trouble="Couldn't save that" />
			</State>
			<State name="Saving">
				<FeedbackControl onSave={nothing} busy />
			</State>
		</Gallery>
	),
}

export const States: Story = {
	render: inPlan((rows) => (
		<Gallery>
			<State name="Failed">
				<PlanError message="Check your connection and try again." retry={nothing} />
			</State>
			<State name="Nothing after today">
				<NothingAhead />
			</State>
			<State name="Nothing planned">
				<WeekEmpty state={{ kind: "empty" }} clearFilters={nothing} />
			</State>
			<State name="Nothing planned, the last days unmarked">
				<WeekEmpty
					state={{
						kind: "looseEnds",
						looseEnds: [unmarked(rows)],
					}}
					clearFilters={nothing}
				/>
			</State>
			<State name="Filtered to nothing">
				<WeekEmpty state={{ kind: "filteredEmpty" }} clearFilters={nothing} />
			</State>
			<State name="No history">
				<HistoryEmpty />
			</State>
		</Gallery>
	)),
}
export const Loading: Story = { render: () => <PlanLoading /> }
