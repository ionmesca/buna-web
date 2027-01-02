// The Plan's parts: a meal as a row in every status, the days, the evenings on the table and as stickers,
// the month, the dishes cooked most, the filters, the when bar, the sheets a meal opens, and each empty,
// loading and failed state. Whole screens are under
// Screens (src/shell/screens.stories.tsx).
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fireEvent, screen, userEvent, waitFor } from "storybook/test"
import { answered, DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import { cookedMost } from "../cooked-most"
import { usePlanHistory, usePlanWindow, useToday } from "../data"
import { evenings } from "../evenings"
import { monthOf } from "../month"
import type { MealStatus, PlanMeal } from "../rows"
import type { FilterId } from "../rules"
import { AddMealSheet } from "./AddMealSheet"
import { AskingProvider } from "./ask/asking"
import { DinnerAsk } from "./ask/DinnerAsk"
import { CalendarMonth } from "./CalendarMonth"
import { CookedMost } from "./CookedMost"
import { type PlanHost, PlanHostProvider } from "./context"
import { UpcomingDays } from "./DayList"
import { DayStrip } from "./DayStrip"
import { EveningTable } from "./EveningTable"
import { FeedbackControl } from "./FeedbackControl"
import { KeepThese } from "./KeepThese"
import { byDay } from "./listed-days"
import { MealMenus } from "./MealMenu"
import { MealRow } from "./MealRow"
import { MoveSheet } from "./MoveSheet"
import { PlanFilters } from "./PlanFilters"
import { HistoryEmpty, PlanError, PlanLoading, WeekEmpty } from "./PlanStates"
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

interface Ways {
	run?: PlanHost["run"]
	/** Nobody has cooked here yet, and this many lines wait on the list. */
	toBuy?: number
}

function WithMeals({
	children,
	run = async () => refused as never,
	toBuy = 0,
}: Ways & { children(rows: PlanMeal[], today: string): React.ReactNode }) {
	const today = useToday()
	const rows = useMeals()
	const host: PlanHost = {
		today,
		openMeal: nothing,
		openRecipe: nothing,
		openSwap: nothing,
		openMove: nothing,
		openEvening: nothing,
		openAddMeal: nothing,
		run,
		navigate: nothing,
		askAgent: nothing,
		FreshList: ({ children }) => children(toBuy),
	}
	if (!rows) return null
	const known = {
		rows: toBuy ? rows.filter((row) => row.status !== "cooked") : rows,
		past: [],
		nights: evenings(rows, today),
		filters: [],
		loaded: true,
		remembered: true,
		newcomer: toBuy > 0,
	}
	return (
		<PlanHostProvider host={host}>
			<AskingProvider meals={known} today={today} onFilled={nothing}>
				{children(rows, today)}
			</AskingProvider>
		</PlanHostProvider>
	)
}

const inPlan =
	(children: (rows: PlanMeal[], today: string) => React.ReactNode, ways: Ways = {}) =>
	() => (
		<DemoParts>
			<WithMeals {...ways}>{children}</WithMeals>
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
	["Clashes with an allergy", meal(rows, "Chicken satay skewers")],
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

export const DesktopRows: Story = {
	globals: { density: "compact", viewport: { value: "desktop", isRotated: false } },
	render: inPlan((rows) => (
		<div>
			{kinds(rows).map(([name, row]) => (
				<MealRow key={name} row={row} />
			))}
		</div>
	)),
}

/** The seven days: some with their meals, the others with a clean plate. */
export const Days: Story = {
	render: inPlan((rows, today) => (
		<UpcomingDays
			rows={rows.filter((row) => row.date === today || row.title === "Miso glazed salmon")}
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

/** The coming evenings as stickers, tonight's chosen, and what each kind of evening puts on the table. */
export const EveningStickers: Story = {
	render: inPlan((rows, today) => (
		<div className="max-w-125 p-xl">
			<DayStrip evenings={evenings(rows, today)} chosen={today} onChoose={nothing} />
		</div>
	)),
}
export const Evenings: Story = {
	render: inPlan((rows, today) => {
		const all = evenings(rows, today)
		return (
			<Gallery>
				{(["planned", "suggested", "empty"] as const).map((state) => {
					const evening = all.find((one) => one.state === state)
					return evening ? (
						<State key={state} name={state}>
							<EveningTable evening={evening} served />
						</State>
					) : null
				})}
				{all
					.filter((one) => one.meal?.clashes)
					.map((evening) => (
						<State key={evening.day} name="clashes with an allergy">
							<EveningTable evening={evening} served />
						</State>
					))}
			</Gallery>
		)
	}),
}

/** What is for dinner: alone on an empty Plan, under the last planned day, and in the card of an evening. */
export const DinnerAsks: Story = {
	render: inPlan((_, today) => (
		<Gallery>
			{(["page", "list", "card"] as const).map((size) => (
				<State key={size} name={size}>
					<DinnerAsk day={today} size={size} />
				</State>
			))}
		</Gallery>
	)),
	play: async () => {
		await waitFor(() =>
			expect(screen.getAllByRole("button", { name: /^Have it tonight$/ })).toHaveLength(3),
		)
	},
}

/** Before the first dinner here the list comes first; and one press keeps everything an agent suggested. */
export const FirstEvening: Story = {
	render: inPlan(
		(rows, today) => {
			const tonight = evenings(rows, today).find((one) => one.state === "planned")
			const suggested = rows.filter((row) => row.status === "suggested")
			return (
				<Gallery>
					<State name="The shopping list first">
						{tonight ? <EveningTable evening={{ ...tonight, day: today }} served /> : null}
					</State>
					<State name="Keep these">
						<KeepThese rows={suggested} />
					</State>
				</Gallery>
			)
		},
		{ toBuy: 14 },
	),
	play: async () => {
		await waitFor(() =>
			expect(screen.getByRole("link", { name: "Shopping list 14" })).toBeVisible(),
		)
	},
}

export const Calendar: Story = {
	render: inPlan((rows, today) => (
		<div className="max-w-150 p-xl">
			<CalendarMonth
				month={monthOf(today)}
				meals={byDay(rows, today)}
				matches={byDay(rows, today)}
				open={today}
				onOpen={nothing}
			/>
		</div>
	)),
}

export const CookedMostPrints: Story = {
	render: inPlan((rows, today) => (
		<div className="flex flex-col gap-xxl">
			{[true, false].map((strip) => (
				<CookedMost
					key={String(strip)}
					strip={strip}
					dishes={cookedMost([{ date: today, title: "", subtitle: "", meals: rows }])}
				/>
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

const dialogOpens = () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible())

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
export const MealSheetAllergy: Story = {
	render: inPlan((rows) => (
		<ResolveSheet row={meal(rows, "Chicken satay skewers")} onClose={nothing} />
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
		{ run: () => new Promise<never>(nothing) },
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
			<State name="Answered">
				<FeedbackControl given="up" onSave={nothing} />
			</State>
			<State name="Not again">
				<FeedbackControl given="down" onSave={nothing} />
			</State>
			<State name="Couldn't save">
				<FeedbackControl onSave={nothing} trouble="Couldn't save that. Try again." />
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
