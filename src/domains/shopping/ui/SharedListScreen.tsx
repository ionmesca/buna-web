// The public list behind a Share link (/shopping/$shareToken), outside the app frame and without a
// session. The same sections and rows as Groceries; a guest can check a line off, and nothing else.
import { useEffect, useId } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ProgressRing } from "@/design-system/components/ProgressRing"
import { useUnits } from "@/domains/measure"
import { useSharedList } from "../data"
import { type Row, sectionsFor } from "../rules"
import { amountText } from "./amount"
import { FACE, LINE, ROW_GUTTER } from "./GroceryRow"
import { ListLoading, LoadFailure } from "./states"

function SharedRow({ row, amount, onTick }: { row: Row; amount?: string; onTick(): void }) {
	const { line } = row
	return (
		<li>
			<button
				type="button"
				aria-pressed={line.checked}
				aria-label={amount ? `${line.name}, ${amount}` : line.name}
				onClick={onTick}
				className={cn(
					"press-row flex w-full cursor-pointer items-center py-sm text-left outline-offset-[-2px]",
					LINE,
					ROW_GUTTER,
				)}
			>
				<span className="flex min-w-0 flex-1 items-center gap-lg desktop:gap-row-gap">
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
					</span>
					<span className="ml-auto shrink-0 pr-xs pl-md text-subtitle text-label-secondary tabular">
						{amount}
					</span>
				</span>
				<ProgressRing done={line.checked ? 1 : 0} total={1} />
			</button>
		</li>
	)
}

function Body({ shareToken }: { shareToken: string }) {
	const shared = useSharedList(shareToken)
	const tick = useRunAction("tick_shared_item")
	useEffect(() => {
		// Fetched before the first tick: a shop often has no signal.
		void import("../handlers/tick-shared-item").catch(() => undefined)
	}, [])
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
								className="min-w-0 flex-1 truncate text-section text-label-primary"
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
								<SharedRow
									key={row.key}
									row={row}
									amount={amountText(row.amounts, lens)}
									onTick={() =>
										void tick.run({
											shareToken,
											itemId: row.line.id,
											checked: !row.line.checked,
										})
									}
								/>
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
			{/* Steps down for "Reconnecting…" on a phone (shell.css, --status-room). */}
			<h1 className="mt-(--status-room,0px) px-xl pb-xs text-title text-label-primary transition-[margin] duration-(--dur-snappy-morph) ease-snappy">
				Shopping list
			</h1>
			<Body shareToken={shareToken} />
		</main>
	)
}
