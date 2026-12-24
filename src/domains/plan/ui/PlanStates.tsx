// The Plan's zero, loading and error states, in native words (ThisWeekView): no meals planned (the
// pot), the last few days nobody marked, nothing planned ahead, nothing matching the filters, an
// empty History, the skeleton after the grace, and Couldn't load with Retry. No zero state offers a
// manual meal button: the agent owns the plan, the quiet manual add lives in the header's "+".
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonRow, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { markDishGroups, type PlanMeal } from "../rows"
import type { WeekState } from "../rules"
import { useShownMeals } from "./context"
import { Divider, GroupHeader, PlanAheadLink, RowList } from "./PlanList"

export function PlanLoading() {
	const show = useSkeletonGrace(true)
	return (
		<div aria-busy="true" className="px-xl pt-sm">
			<span className="sr-only">Loading your plan…</span>
			{show
				? Array.from({ length: 6 }, (_, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
						<SkeletonRow key={i} className="py-md" />
					))
				: null}
		</div>
	)
}

export function PlanError({ message, retry }: { message: string; retry(): void }) {
	return (
		<EmptyState
			art="toast"
			icon="warning"
			title="Couldn't load your plan"
			message={message}
			action={<Button onClick={retry}>Retry</Button>}
		/>
	)
}

/** Nothing ahead after Today's meals: the agent plans what comes next. */
export function NothingAhead() {
	return (
		<div className="flex flex-col items-center gap-md px-xl pt-lg pb-sm">
			<PlanAheadLink />
		</div>
	)
}

export function WeekEmpty({
	state,
	clearFilters,
}: {
	state: Exclude<WeekState, { kind: "meals" } | { kind: "nothingAhead" }>
	clearFilters(): void
}) {
	if (state.kind === "filteredEmpty")
		return (
			<EmptyState
				art="colander"
				title="No meals match these filters"
				action={
					<Button variant="quiet" onClick={clearFilters}>
						Clear filters
					</Button>
				}
			/>
		)
	if (state.kind === "looseEnds") return <LooseEnds rows={state.looseEnds} />
	return (
		<EmptyState
			art="pot"
			title="No meals planned"
			message="Your agent plans the days ahead here."
			action={<PlanAheadLink />}
		/>
	)
}

/** An empty Week with past meals nobody marked: somewhere to close the loop, never a chore list. */
function LooseEnds({ rows }: { rows: PlanMeal[] }) {
	useShownMeals(rows)
	return (
		<div className="flex flex-col pb-xxl">
			<section aria-labelledby="plan-loose-ends">
				<GroupHeader id="plan-loose-ends" title="The last few days" sub={String(rows.length)} />
				<RowList rows={markDishGroups(rows)} label="The last few days" withDay />
			</section>
			<Divider />
			<div className="flex flex-col items-center gap-md px-xl pt-lg pb-sm">
				<p className="text-subtitle text-label-secondary">No meals planned ahead</p>
				<PlanAheadLink />
			</div>
		</div>
	)
}

export function HistoryEmpty() {
	return (
		<EmptyState
			art="pan"
			title="Nothing cooked yet"
			message="Cooked and skipped meals collect here."
		/>
	)
}
