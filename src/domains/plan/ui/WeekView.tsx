// Upcoming's body: loading (skeleton after the grace), Couldn't load with Retry, the zero states,
// or the list of days. Past meals feed only the "last few days" zero state.
import type { Loadable } from "@/backend"
import type { PlanWindow } from "../data"
import type { PlanMeal } from "../rows"
import type { WeekState } from "../rules"
import { PlanList, ReachFailed } from "./PlanList"
import { PlanError, PlanLoading, WeekEmpty } from "./PlanStates"

export function WeekView({
	window,
	rows,
	state,
	filtered,
	settled,
	glow,
	clearFilters,
}: {
	window: Loadable<PlanWindow>
	/** The window's rows after filters. */
	rows: PlanMeal[]
	state: WeekState
	filtered: boolean
	/** Past meals are read, too: without any here, they say what an empty Plan shows. */
	settled: boolean
	glow(row: PlanMeal): number | null
	clearFilters(): void
}) {
	if (window.status === "error")
		return <PlanError message={window.error.message} retry={window.retry} />
	if (window.status === "loading" || !settled) return <PlanLoading />
	// A failed widening offers Retry wherever the view has no end of its own to show it.
	const failed = window.data.reachFailed ? <ReachFailed retry={window.data.reach} /> : null
	if (state.kind !== "meals")
		return (
			<>
				<WeekEmpty state={state} clearFilters={clearFilters} />
				{failed}
			</>
		)
	return <PlanList window={window.data} rows={rows} glow={glow} filtered={filtered} />
}
