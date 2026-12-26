// The Plan room: Upcoming (a list, or day columns on desktop) and History, the filters, and the
// meal's sheet, the swap drawer and the add-meal sheet. Every addressable state is a search param
// (ADR 0006) owned by the route; this screen reads `search` and asks for changes with `onSearch`.
import {
	type ComponentType,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
	useSyncExternalStore,
} from "react"
import { useRunner } from "@/actions"
import { useAssistant } from "@/backend"
import { useScreenContext } from "@/context"
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { SegmentedTabs } from "@/design-system/components/SegmentedTabs"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { type PlanWindow, usePlanHistory, usePlanWindow, useToday } from "../data"
import { findMeal, mealParam, recipeHref } from "../links"
import type { MealType, PlanMeal } from "../rows"
import { applyFilters, type FilterId, parseFilters, serializeFilters } from "../rules"
import type { PlanSearch, PlanSearchPatch } from "../search"
import { type PlanHost, PlanHostProvider } from "./context"
import { MealMenus } from "./MealMenu"
import { PlanHistory } from "./PlanHistory"
import { PlanLead } from "./PlanLead"
import { type Opened, PlanSheets } from "./PlanSheets"
import { PlanToolbar } from "./PlanToolbar"
import { WeekView } from "./WeekView"

export interface PlanScreenProps {
	search: PlanSearch
	/** Merge into the URL's search (undefined removes a key). */
	onSearch(patch: PlanSearchPatch): void
	navigate(to: string): void
	/** The shell's screen chrome: the title and, on the desktop, the tabs and controls beside it. */
	Frame?: ComponentType<{ title: string; tabs?: ReactNode; children: ReactNode }>
	/** A meal's recipe reads beside the list (`?read=`) instead of opening its page (desktop). */
	readBeside?: boolean
}

const DESKTOP = "(min-width: 700px)"

function useDesktop(): boolean {
	return useSyncExternalStore(
		(notify) => {
			const query = window.matchMedia(DESKTOP)
			query.addEventListener("change", notify)
			return () => query.removeEventListener("change", notify)
		},
		() => window.matchMedia(DESKTOP).matches,
		() => false,
	)
}

/** The add that just landed, so its row lights once where it went. */
type JustAdded = { date: string; mealType: MealType; at: number } | null

function useScreenHost(
	today: string,
	setOpened: (opened: Opened) => void,
	{ search, onSearch, navigate, readBeside }: PlanScreenProps,
): PlanHost {
	const runner = useRunner()
	const assistant = useAssistant()
	return useMemo<PlanHost>(
		() => ({
			today,
			openMeal: (row) => onSearch({ meal: mealParam(row) }),
			// Beside the list, the meal's sheet (if open) gives way to its recipe in one step.
			openRecipe: (row) => {
				const href = recipeHref(row)
				if (!href) return
				if (readBeside) onSearch({ read: mealParam(row), meal: undefined, servings: undefined })
				else navigate(href)
			},
			reading: search.read,
			openSwap: (row) => setOpened({ sheet: "swap", key: row.key }),
			openMove: (row) => setOpened({ sheet: "move", key: row.key }),
			openAddMeal: (target) =>
				onSearch({ sheet: "add-meal", date: target?.date, slot: target?.mealType }),
			run: (name, input) => runner.run(name, input, { source: "pointer" }),
			navigate,
			// The shell's plan_ahead, as the + has it: Ask with "Plan the next few days" typed in, or,
			// without Buna's assistant, a prompt copied for the person's own agent.
			askAgent: () => void runner.run("plan_ahead", {}, { source: "pointer" }),
			ownAgent: !assistant,
		}),
		[today, setOpened, search.read, onSearch, runner, navigate, readBeside, assistant],
	)
}

/** The newest dish of the meal that was just added lights once. */
function useGlow(justAdded: JustAdded) {
	return useCallback(
		(row: PlanMeal) =>
			justAdded &&
			row.date === justAdded.date &&
			row.mealType === justAdded.mealType &&
			row.dishOrder === row.dishCount - 1
				? justAdded.at
				: null,
		[justAdded],
	)
}

/** What the agent's read tools see of the Plan's view; the meals on screen come from the view
 *  that renders them (`useShownMeals`). */
function usePublishPlan(view: { tab: string; view: string; today: string; filters: FilterId[] }) {
	useScreenContext("plan", "plan", view)
}

/** A meal link beyond the loaded days widens the window until the meal is there (26 weeks at most),
 *  so `?meal=` reopens its sheet after a reload wherever the meal is. */
function useReachForMeal(param: string | undefined, rows: PlanMeal[], window: PlanWindow | null) {
	const missing = Boolean(param) && !findMeal(rows, param)
	useEffect(() => {
		if (missing && window?.canReach && !window.extending && !window.reachFailed) window.reach()
	}, [missing, window])
}

const suggestedCount = (rows: PlanMeal[]) => rows.filter((r) => r.status === "suggested").length

/** The phone's row under the title. History has no controls: it keeps their height, so the tabs never
 *  move. */
function TabRow({ children }: { children: ReactNode }) {
	return (
		<PinnedRow>
			<div className="flex min-h-[calc(var(--touch-target)+var(--spacing-md))] items-center gap-sm px-xl pb-md">
				{children}
			</div>
		</PinnedRow>
	)
}

/** The swap drawer or the move sheet, closed when the Plan is left with it open. */
function useOpened() {
	const opened = useState<Opened>(null)
	useClosedWhenHidden(opened[1], null)
	return opened
}

export function PlanScreen(props: PlanScreenProps) {
	const { search, onSearch, Frame } = props
	const today = useToday()
	const desktop = useDesktop()
	const plan = usePlanWindow(today)
	const history = usePlanHistory(today)
	const [opened, setOpened] = useOpened()
	const [justAdded, setJustAdded] = useState<JustAdded>(null)
	const filters = parseFilters(search.filter)
	const tab = search.tab ?? "upcoming"
	const view = desktop && search.view === "grid" ? "grid" : "list"

	const host = useScreenHost(today, setOpened, props)
	const ready = plan.status === "ready" ? plan.data : null
	const allRows = useMemo(() => (ready ? [...ready.today, ...ready.upcoming] : []), [ready])
	const pastRows = history.status === "ready" ? history.data.flatMap((d) => d.meals) : []
	const known = [...allRows, ...pastRows]
	const glow = useGlow(justAdded)
	const setFilters = (next: FilterId[]) => onSearch({ filter: serializeFilters(next) })
	const shown = applyFilters(allRows, filters)
	usePublishPlan({ tab, view, today, filters })
	useReachForMeal(search.meal, known, ready)

	const row = (
		<>
			<SegmentedTabs
				aria-label="Plan views"
				value={tab}
				onValueChange={(next) => onSearch({ tab: next === "upcoming" ? undefined : next })}
				items={[
					{ value: "upcoming", label: "Upcoming", badge: suggestedCount(allRows) },
					{ value: "history", label: "History" },
				]}
			/>
			<span className="grow" />
			{tab === "upcoming" ? (
				<PlanToolbar
					rows={allRows}
					filters={filters}
					onFilters={setFilters}
					desktop={desktop}
					view={view}
					onView={(next) => onSearch({ view: next === "list" ? undefined : next })}
				/>
			) : null}
		</>
	)
	const inHeader = desktop && Frame
	const page = (
		<>
			<div className="flex flex-col">
				{inHeader ? null : <TabRow>{row}</TabRow>}
				<PlanLead upcoming={tab === "upcoming"} />
				<MealMenus rows={known}>
					{tab === "history" ? (
						<PlanHistory bands={desktop} />
					) : (
						<WeekView
							// A new filter starts the grid back at today, where its matches begin.
							key={search.filter ?? ""}
							window={plan}
							rows={shown}
							pastRows={pastRows}
							filtered={filters.length > 0}
							view={view}
							bands={desktop}
							glow={glow}
							clearFilters={() => setFilters([])}
						/>
					)}
				</MealMenus>
			</div>
			<PlanSheets
				search={search}
				rows={known}
				loaded={ready !== null}
				opened={opened}
				closeOpened={() => setOpened(null)}
				onSearch={onSearch}
				onAdded={(target) => setJustAdded({ ...target, at: Date.now() })}
			/>
		</>
	)
	return (
		<PlanHostProvider host={host}>
			{Frame ? (
				<Frame title="Plan" tabs={inHeader ? row : undefined}>
					{page}
				</Frame>
			) : (
				page
			)}
		</PlanHostProvider>
	)
}
