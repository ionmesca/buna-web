// The allergy a planned dish clashes with, said where it can still be changed: in the Plan's list, on the
// evening's table, in the meal's sheet and over Cook's first step. It stays until the dish is another, or
// until a person says it is fine. No agent can say so.
import { type KeyboardEvent, useLayoutEffect, useMemo, useRef } from "react"
import { useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type AllergyClash, clashWords } from "../allergies"
import { useToday } from "../data"
import { type MealAddress, useMealRow } from "../meal-read"
import type { PlanMeal } from "../rows"

/** Every name and every food, on as many lines as they take; only the list's rows end them. */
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
				"min-w-0 max-w-full text-subtitle-strong text-warning-ink [overflow-wrap:anywhere]",
				className,
			)}
		>
			<Icon name="warning" active label="Allergy" className="mr-xs inline align-[-0.15em]" />
			{clashWords(clashes)}
		</span>
	)
}

/** How long a press that was meant for the dish before is held back, in milliseconds. */
const NEXT_DISH = 800

/** Another dish has come under the same button: a second tap, or a key held down, is not meant for it. */
export function useOnePress(dish: string) {
	const shown = useRef({ dish, since: Number.NEGATIVE_INFINITY })
	useLayoutEffect(() => {
		if (shown.current.dish !== dish) shown.current = { dish, since: performance.now() }
	}, [dish])
	return useMemo(
		() => ({
			held: () => performance.now() - shown.current.since < NEXT_DISH,
			onKeyDown: (event: KeyboardEvent) => {
				if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault()
			},
		}),
		[],
	)
}

/** Only for the clashes the person has in front of them, on the meal as they read it. */
export function FineButton({ row, className }: { row: PlanMeal; className?: string }) {
	const runner = useRunner()
	const { held, onKeyDown } = useOnePress(row.key)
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
			onKeyDown={onKeyDown}
			onClick={() => {
				if (!held()) void runner.run("accept_allergy_clash", input, { source: "pointer" })
			}}
		>
			It's fine
		</Button>
	)
}

export function AllergyNote({ row }: { row: PlanMeal }) {
	if (!row.clashes) return null
	return (
		<div className="flex w-full flex-wrap items-center justify-end gap-x-md gap-y-xs rounded-card bg-tip-surface py-sm pr-sm pl-lg">
			<ClashLine clashes={row.clashes} className="flex-[1_1_9rem] text-left" />
			<FineButton row={row} className="shrink-0" />
		</div>
	)
}

/** The note for a meal that is known by its address alone: Cook's. */
export function MealAllergy({ meal }: { meal: MealAddress }) {
	const read = useMealRow(meal, useToday())
	return read.status === "ready" && read.data ? <AllergyNote row={read.data} /> : null
}
