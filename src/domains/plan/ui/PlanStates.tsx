// The Plan's zero, loading and error states, in native words (ThisWeekView): no meals planned (the
// pot), the last few days nobody marked, nothing planned ahead, nothing matching the filters, an
// empty History, the skeleton after the grace, and Couldn't load with Retry. No zero state offers a
// manual meal button: the agent owns the plan, the quiet manual add lives in the header's "+".
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { markDishGroups, type PlanMeal } from "../rows"
import type { WeekState } from "../rules"
import { useShownMeals } from "./context"
import { READING } from "./layout"
import { PlanAheadNote } from "./PlanAheadNote"
import { Divider, GroupHeader, PlanAheadLink, RowList } from "./PlanList"

/** The plan on its way, in the shape of its rows: a day, then photo, two lines and the circle; under a
 *  day band, one line. */
export function PlanLoading() {
	const show = useSkeletonGrace(true)
	return (
		<div aria-busy="true" className={cn("px-xl pt-md desktop:px-lg desktop:pt-0", READING)}>
			<span className="sr-only">Loading your plan…</span>
			{show ? (
				<div className="flex flex-col transition-opacity duration-(--dur-color) ease-out starting:opacity-0">
					<SkeletonBlock className="mt-xs mb-md h-5 w-24 desktop:my-2.5 desktop:h-3.5 desktop:w-36" />
					{["w-3/5", "w-2/5", "w-1/2", "w-3/5", "w-2/5", "w-1/2"].map((width, i) => (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
							key={i}
							className="flex items-center gap-lg py-2.5 desktop:h-11 desktop:gap-row-gap desktop:py-0"
						>
							<SkeletonBlock className="size-17 shrink-0 rounded-row desktop:ml-31 desktop:size-7" />
							<span className="flex flex-1 flex-col gap-sm">
								<SkeletonBlock className={cn("h-3.5 desktop:max-w-60", width)} />
								<SkeletonBlock className="h-2.5 w-1/4 desktop:hidden" />
							</span>
							<SkeletonBlock className="size-6 shrink-0 rounded-full" />
						</span>
					))}
				</div>
			) : null}
		</div>
	)
}

export function PlanError({ message, retry }: { message: string; retry(): void }) {
	return (
		<EmptyState
			art="toast"
			title="Couldn't load your plan"
			message={message}
			action={<Button onClick={retry}>Retry</Button>}
		/>
	)
}

/** Nothing ahead after Today's meals: the same end the list has after its last day. */
export function NothingAhead() {
	return <PlanAheadNote />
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
				art="avocado"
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
			art="peaPod"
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
			art="egg"
			title="Nothing cooked yet"
			message="Cooked and skipped meals collect here."
		/>
	)
}
