// The public, read-only list behind a Share link (/shopping/$shareToken), outside the app frame and
// without a session. The same sections and rows as Groceries, but nothing here writes: rows carry
// their checked state as a mark and a word for screen readers, not as a button.
import { useId } from "react"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { useUnits } from "@/domains/measure"
import { useSharedList } from "../data"
import { type Row, sectionsFor } from "../rules"
import { amountText } from "./amount"
import { FACE, ROW_GUTTER } from "./GroceryRow"
import { ListLoading, LoadFailure } from "./states"

function SharedRow({ row, amount }: { row: Row; amount?: string }) {
	const { line } = row
	return (
		<li
			className={cn(
				"flex min-h-15 items-center py-sm desktop:min-h-(--list-row-height) desktop:py-0",
				ROW_GUTTER,
			)}
		>
			<span className="flex min-w-0 flex-1 items-center gap-row-gap">
				<IngredientThumb
					{...FACE}
					category={line.aisle}
					imageUrl={line.imageUrl}
					dimmed={line.checked}
				/>
				<span
					className={cn(
						"min-w-0 truncate text-row-title",
						line.checked ? "text-label-secondary line-through" : "text-label-primary",
					)}
				>
					{line.name}
					{line.checked ? <span className="sr-only">, checked</span> : null}
				</span>
				<span className="ml-auto shrink-0 pr-xs pl-md text-subtitle text-label-secondary tabular">
					{amount}
				</span>
			</span>
			<ProgressRing done={line.checked ? 1 : 0} total={1} />
		</li>
	)
}

function Body({ shareToken }: { shareToken: string }) {
	const shared = useSharedList(shareToken)
	const [lens] = useUnits()
	const prefix = useId()
	if (shared.status === "loading") return <ListLoading label="Loading the list…" />
	if (shared.status === "error")
		return (
			<LoadFailure
				title="Couldn't load this list"
				message={shared.error.message}
				onRetry={shared.retry}
			/>
		)
	if (!shared.data)
		return (
			<EmptyState
				art="gingerbread"
				title="This link doesn't lead to a list"
				message="It may have been turned off. Ask whoever shared it for a new one."
			/>
		)
	const { lines, grouping, householdName } = shared.data
	return (
		<>
			{householdName ? (
				<p className="px-xl pb-sm text-subtitle text-label-secondary">{householdName}</p>
			) : null}
			{lines.length === 0 ? (
				<EmptyState art="bag" title="Nothing to buy" />
			) : (
				sectionsFor(lines, grouping).map((section, index) => (
					<section key={section.id} aria-labelledby={`${prefix}-${index}`}>
						{index > 0 ? <div aria-hidden="true" className="mt-lg h-px bg-divider" /> : null}
						<div
							className={cn(
								"flex items-center gap-sm pb-sm",
								index === 0 ? "pt-sm" : "pt-md",
								ROW_GUTTER,
							)}
						>
							<h2
								id={`${prefix}-${index}`}
								className="min-w-0 flex-1 truncate text-subtitle-strong text-label-primary"
							>
								{section.title}
							</h2>
							<span className="text-subtitle text-label-secondary tabular">
								<span className="sr-only">Checked </span>
								{section.done}/{section.total}
							</span>
							<ProgressRing done={section.done} total={section.total} scale="section" />
						</div>
						<ul>
							{section.rows.map((row) => (
								<SharedRow key={row.key} row={row} amount={amountText(row.amount, lens)} />
							))}
						</ul>
					</section>
				))
			)}
		</>
	)
}

export function SharedListScreen({ shareToken }: { shareToken: string }) {
	return (
		<main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-background pt-[max(var(--spacing-xxl),env(safe-area-inset-top))] pb-xxl">
			<h1 className="px-xl pb-xs text-title text-label-primary">Shopping list</h1>
			<Body shareToken={shareToken} />
		</main>
	)
}
