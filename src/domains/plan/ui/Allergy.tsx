// The allergy a planned dish clashes with, said where it can still be changed: in the Plan's list, on the
// evening's table, in the meal's sheet and over Cook's first step. It stays until the dish is another, or
// until a person says it is fine. No agent can say so.
import { useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type AllergyClash, clashWords } from "../allergies"
import { useToday } from "../data"
import { type MealAddress, useMealRow } from "../meal-read"
import type { PlanMeal } from "../rows"

export function ClashLine({
	clashes,
	className,
}: {
	clashes: readonly AllergyClash[]
	className?: string
}) {
	return (
		<span
			className={cn(
				"flex min-w-0 items-center gap-xs text-subtitle-strong text-warning-ink",
				className,
			)}
		>
			<Icon name="warning" active label="Allergy" className="shrink-0" />
			<span className="truncate">{clashWords(clashes)}</span>
		</span>
	)
}

/** Only for the clashes the person has in front of them, on the meal as they read it. */
export function FineButton({ row, className }: { row: PlanMeal; className?: string }) {
	const runner = useRunner()
	if (!row.clashes || row.version === undefined) return null
	const input = {
		slotId: row.slotId,
		...(row.dishId && row.dishCount > 1 ? { dishId: row.dishId } : {}),
		clashes: row.clashes,
		expectedVersion: row.version,
	}
	return (
		<Button
			className={className}
			onClick={() => void runner.run("accept_allergy_clash", input, { source: "pointer" })}
		>
			It's fine
		</Button>
	)
}

export function AllergyNote({ row }: { row: PlanMeal }) {
	if (!row.clashes) return null
	return (
		<div className="flex w-full items-center justify-between gap-md rounded-card bg-tip-surface py-sm pr-sm pl-lg">
			<ClashLine clashes={row.clashes} className="[&>:last-child]:whitespace-normal" />
			<FineButton row={row} className="shrink-0" />
		</div>
	)
}

/** The note for a meal that is known by its address alone: Cook's. */
export function MealAllergy({ meal }: { meal: MealAddress }) {
	const read = useMealRow(meal, useToday())
	return read.status === "ready" && read.data ? <AllergyNote row={read.data} /> : null
}
