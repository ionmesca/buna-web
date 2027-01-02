// The Library's pages while they load: the same rail, columns, rows and heights as what is coming,
// so nothing moves when it lands. Every line of words is a bar in that line's own height.
import { cn } from "@/design-system/cn"
import { SkeletonBlock } from "@/design-system/components/Skeleton"
import { GRID, ROW, ROW_CARD, ROWS, SHELVES } from "./layout"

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
					className="flex items-center gap-lg px-xl py-2.5 desktop:min-h-11 desktop:gap-md desktop:px-sm desktop:py-sm"
				>
					<SkeletonBlock className="size-17 shrink-0 rounded-row desktop:size-7 desktop:rounded-chip" />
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

/** The collections, card for card. */
export function CollectionsSkeleton() {
	return (
		<div aria-hidden className={SHELVES}>
			{times(4).map((index) => (
				<span key={index} className="card-surface flex flex-col gap-sm p-sm">
					<SkeletonBlock className="aspect-4/3 w-full rounded-chip" />
					<span className="flex flex-col gap-px px-0.5 pb-0.5">
						<Bar line="text-row-title" className="w-3/5" />
						<Bar line="text-subtitle" className="w-2/5" />
					</span>
				</span>
			))}
		</div>
	)
}

/** The rows over Everything, card for card. */
export function RowsSkeleton({ rows }: { rows: number }) {
	return times(rows).map((row) => (
		<div key={row} aria-hidden className="flex flex-col gap-md">
			<Bar line="text-section" className="w-28" />
			<div className={cn(ROW, "overflow-hidden")}>
				{times(6).map((index) => (
					<span key={index} className={cn(ROW_CARD, "flex flex-col gap-sm")}>
						<SkeletonBlock className="aspect-4/3 w-full rounded-card" />
						<Words title="w-4/5" line="w-1/2" />
					</span>
				))}
			</div>
		</div>
	))
}

/** The Library as it opens: the sentence and a row (unless a search or a filter hides them), then
 *  Everything. */
export function LibrarySkeleton({ view, rows }: { view: "grid" | "list"; rows: boolean }) {
	return (
		<div className="flex flex-col gap-xl desktop:gap-xxl">
			{rows ? (
				<>
					<div aria-hidden className="leading-[1.65] desktop:pt-sm">
						<Bar line="text-display leading-[1.65]" className="w-80 max-w-full" />
						<Bar line="text-display leading-[1.65]" className="w-56" />
					</div>
					<RowsSkeleton rows={1} />
				</>
			) : null}
			<div className="flex flex-col gap-md">
				<Bar line="text-section" className="w-28" />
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

/** Activity: one day's name and its lines. */
export function ActivitySkeleton() {
	return (
		<div aria-hidden className="flex flex-col gap-sm">
			<Bar line="text-section" className="w-20" />
			<div className={ROWS}>
				{times(6).map((index) => (
					<span
						key={index}
						className="flex items-center gap-lg px-xl py-md desktop:gap-md desktop:px-sm desktop:py-2.5"
					>
						<SkeletonBlock className="size-10 shrink-0 rounded-full" />
						<span className="flex min-w-0 flex-1 flex-col gap-0.5">
							<Bar line="text-body" className="w-3/5" />
							<Bar line="text-subtitle" className="w-1/4" />
						</span>
						<SkeletonBlock className="size-17 shrink-0 rounded-row desktop:size-11" />
					</span>
				))}
			</div>
		</div>
	)
}
