// The Plan's zero, loading and error states: nothing planned (it asks for the first dinner), with the last few
// days nobody marked under it, nothing matching the filters, nothing cooked yet (an empty pan), the skeleton
// after the grace, and Couldn't load with Retry. Each shows one thing.
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { EmptyPan } from "@/design-system/components/OnTheB"
import { SkeletonBlock, useSkeletonGrace } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import type { PlanMeal } from "../rows"
import type { WeekState } from "../rules"
import { useAsking } from "./ask/asking"
import { DinnerAsk } from "./ask/DinnerAsk"
import { useShownMeals } from "./context"
import { DayHeading, DayRows } from "./DayList"
import { Plate } from "./DishPicture"
import { READING } from "./layout"

/** The plan on its way, in the shape of its rows: a day, then photo, two lines and the circle. */
export function PlanLoading() {
	const show = useSkeletonGrace(true)
	return (
		<div aria-busy="true" className={cn("px-xl pt-md desktop:px-lg desktop:pt-0", READING)}>
			<span className="sr-only">Loading your plan…</span>
			{show ? (
				<div className="flex flex-col transition-opacity duration-(--dur-color) ease-out starting:opacity-0">
					<SkeletonBlock className="mt-xs mb-md h-5 w-24 desktop:mt-lg desktop:mb-sm desktop:h-4 desktop:w-36" />
					{["w-3/5", "w-2/5", "w-1/2", "w-3/5", "w-2/5", "w-1/2"].map((width, i) => (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: placeholder rows have no identity
							key={i}
							className="flex items-center gap-lg py-2.5 desktop:gap-row-gap desktop:py-sm"
						>
							<SkeletonBlock className="size-17 shrink-0 rounded-row desktop:size-10" />
							<span className="flex flex-1 flex-col gap-sm">
								<SkeletonBlock className={cn("h-3.5 desktop:max-w-60", width)} />
								<SkeletonBlock className="h-2.5 w-1/4 desktop:max-w-24" />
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

export function WeekEmpty({
	state,
	clearFilters,
}: {
	state: Exclude<WeekState, { kind: "meals" }>
	clearFilters(): void
}) {
	if (state.kind === "filteredEmpty")
		return (
			<EmptyState
				picture={
					<span className="block w-28">
						<Plate />
					</span>
				}
				title="No meals match these filters"
				action={
					<Button variant="quiet" onClick={clearFilters}>
						Clear filters
					</Button>
				}
			/>
		)
	return (
		<div className="flex flex-col pb-xxl">
			<NothingPlanned />
			{state.kind === "looseEnds" ? <LooseEnds rows={state.looseEnds} /> : null}
		</div>
	)
}

/** Nothing is planned: the page asks for the first dinner, and has nothing else on it. */
function NothingPlanned() {
	const { day } = useAsking()
	return day ? (
		<section aria-label="Pick a dinner" className="plan-first flex flex-col py-md">
			<DinnerAsk day={day} size="page" />
		</section>
	) : null
}

/** Past meals nobody marked, under the ask: somewhere to close the loop, never a chore list. */
function LooseEnds({ rows }: { rows: PlanMeal[] }) {
	useShownMeals(rows)
	return (
		<section aria-labelledby="plan-loose-ends">
			<DayHeading
				id="plan-loose-ends"
				level="h2"
				title="The last few days"
				sub={String(rows.length)}
			/>
			<DayRows rows={rows} label="The last few days" withDay />
		</section>
	)
}

export function HistoryEmpty() {
	return <EmptyState picture={<EmptyPan />} title="Nothing cooked yet" />
}
