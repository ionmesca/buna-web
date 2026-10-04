// Upcoming's body: loading (skeleton after the grace), Couldn't load with Retry, the zero states,
// or the meals as a list or day columns. Past meals feed only the "last few days" zero state.
import type { Loadable } from "@/backend"
import type { PlanWindow } from "../data"
import type { PlanMeal } from "../rows"
import { weekState } from "../rules"
import { usePlanHost } from "./context"
import { PlanGrid } from "./PlanGrid"
import { PlanList, ReachFailed } from "./PlanList"
import { NothingAhead, PlanError, PlanLoading, WeekEmpty } from "./PlanStates"

export function WeekView({
	window,
	rows,
	pastRows,
	filtered,
	view,
	bands,
	glow,
	clearFilters,
}: {
	window: Loadable<PlanWindow>
	/** The window's rows after filters. */
	rows: PlanMeal[]
	pastRows: PlanMeal[]
	filtered: boolean
	view: "list" | "grid"
	/** A wide window: the list under day bands. */
	bands: boolean
	glow(row: PlanMeal): number | null
	clearFilters(): void
}) {
	const { today } = usePlanHost()
	if (window.status === "loading") return <PlanLoading />
	if (window.status === "error")
		return <PlanError message={window.error.message} retry={window.retry} />
	const state = weekState({
		today: rows.filter((r) => r.date === today),
		upcoming: rows.filter((r) => r.date > today),
		recentPast: pastRows,
		filtered,
	})
	// A failed widening offers Retry wherever the view has no end of its own to show it.
	const failed = window.data.reachFailed ? <ReachFailed retry={window.data.reach} /> : null
	if (state.kind !== "meals" && state.kind !== "nothingAhead")
		return (
			<>
				<WeekEmpty state={state} clearFilters={clearFilters} />
				{failed}
			</>
		)
	if (view === "grid") return <PlanGrid window={window.data} rows={rows} glow={glow} />
	const empty = (
		<>
			<NothingAhead />
			{failed}
		</>
	)
	return (
		<PlanList
			window={window.data}
			rows={rows}
			glow={glow}
			empty={empty}
			bands={bands}
			filtered={filtered}
		/>
	)
}
