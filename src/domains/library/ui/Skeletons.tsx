// The Library's pages while they load: the same rail, columns, rows and heights as what is coming,
// so nothing moves when it lands. Every line of words is a bar in that line's own height.
import { cn } from "@/design-system/cn"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import { GRID, RAIL, ROWS, SHELF } from "./layout"

/** One line of words: `className` gives its type size (so its height) and the bar's width. */
function Bar({ line, className }: { line: string; className: string }) {
	return (
		<span className={cn("flex h-lh items-center", line)}>
			<SkeletonBlock className={cn("h-[0.7em]", className)} />
		</span>
	)
}

const Words = ({ title = "w-3/5", line = "w-2/5" }: { title?: string; line?: string }) => (
	<span className="flex min-w-0 flex-1 flex-col gap-px px-0.5">
		<Bar line="text-row-title" className={title} />
		<Bar line="text-subtitle" className={line} />
	</span>
)

const times = (count: number) => Array.from({ length: count }, (_, index) => index)

export function GridSkeleton({ className }: { className?: string }) {
	return (
		<div aria-hidden className={cn(GRID, className)}>
			{times(12).map((index) => (
				<span key={index} className={cn("flex flex-col gap-sm", index > 5 && "max-desktop:hidden")}>
					<SkeletonBlock className="aspect-4/3 w-full rounded-card" />
					<Words title="w-4/5" line="w-1/2" />
				</span>
			))}
		</div>
	)
}

/** The list view's rows: the phone's two lines, the desktop's one. */
export function ListSkeleton() {
	return (
		<div aria-hidden className={ROWS}>
			{times(8).map((index) => (
				<span
					key={index}
					className="flex items-center gap-row-gap px-xl py-md desktop:min-h-11 desktop:gap-md desktop:px-sm desktop:py-sm"
				>
					<SkeletonBlock className="size-14 shrink-0 rounded-row desktop:size-7 desktop:rounded-chip" />
					<span className="min-w-0 flex-1 desktop:hidden">
						<Words />
					</span>
					<span className="flex-1 max-desktop:hidden">
						<Bar line="text-row-title" className="w-2/5" />
					</span>
				</span>
			))}
		</div>
	)
}

/** The rail of shelves, card for card. */
export function ShelvesSkeleton() {
	return (
		<div aria-hidden className="flex flex-col gap-md">
			<span className="max-desktop:hidden">
				<Bar line="text-subtitle-strong" className="w-24" />
			</span>
			<div className={cn(RAIL, "max-desktop:overflow-hidden")}>
				{times(4).map((index) => (
					<span key={index} className={cn(SHELF, "card-surface flex flex-col gap-sm p-sm")}>
						<SkeletonBlock className="aspect-4/3 w-full rounded-chip" />
						<span className="flex flex-col gap-px px-0.5 pb-0.5">
							<Bar line="text-subtitle-strong" className="w-3/5" />
							<Bar line="text-caption" className="w-2/5" />
						</span>
					</span>
				))}
			</div>
		</div>
	)
}

/** The Library as it opens: the rail (unless a search or filter hides it), then Everything. */
export function LibrarySkeleton({ view, rail }: { view: "grid" | "list"; rail: boolean }) {
	return (
		<div className="flex flex-col gap-xl">
			{rail ? <ShelvesSkeleton /> : null}
			<div className="flex flex-col gap-md">
				<Bar line="text-subtitle-strong" className="w-28" />
				{view === "list" ? <ListSkeleton /> : <GridSkeleton />}
			</div>
		</div>
	)
}

/** A shelf's page: its head, then its recipes. */
export function ShelfSkeleton() {
	return (
		<div className="flex flex-col gap-xl">
			<span aria-hidden className="flex items-center gap-md max-desktop:-mt-sm">
				<SkeletonBlock className="aspect-4/3 w-16 shrink-0 rounded-chip max-desktop:hidden" />
				<span className="flex flex-1 flex-col gap-0.5">
					<span className="max-desktop:hidden">
						<Bar line="text-title" className="w-40" />
					</span>
					<Bar line="text-subtitle" className="w-20" />
				</span>
			</span>
			<GridSkeleton />
		</div>
	)
}

/** Imports: one group's label and its rows. */
export function ImportsSkeleton() {
	return (
		<div aria-hidden className={ROWS}>
			<span className="px-xl pb-xs desktop:px-sm">
				<Bar line="text-group-label" className="w-20" />
			</span>
			{times(3).map((index) => (
				<span
					key={index}
					className="flex items-center gap-row-gap px-xl py-md desktop:px-sm desktop:py-sm"
				>
					<SkeletonBlock className="size-14 shrink-0 rounded-row desktop:size-10" />
					<Words />
				</span>
			))}
		</div>
	)
}

/** Activity: one day's label and its card of lines. */
export function ActivitySkeleton() {
	return (
		<div aria-hidden className="flex flex-col gap-sm">
			<Bar line="text-group-label" className="w-16" />
			<div className="card-surface flex flex-col divide-y divide-divider">
				{times(4).map((index) => (
					<span key={index} className="flex flex-col gap-0.5 px-lg py-md">
						<Bar line="text-body" className="w-3/5" />
						<Bar line="text-subtitle" className="w-1/4" />
					</span>
				))}
			</div>
		</div>
	)
}
