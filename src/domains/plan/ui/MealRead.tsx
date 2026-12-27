// A planned meal's recipe on its Read page (S6's ReadPage): a full page (/recipes/$id?slot=&dish=) or
// the pane beside Plan's list. Plan reads the meal and hands the page its state, so the page offers
// the meal's verbs in the meal's words, and Swap opens the agent's alternatives to choose from.
// Until the meal is read it is the one the Plan showed; opened from a link, the page offers nothing that
// would count it twice. Once read, a meal that has left the plan or now holds another recipe than the
// page shows leaves the page as just the recipe, so Cook never marks the wrong dish. A reload keeps the
// last verdict; a failed read says so.
// Hosts key it by its address (slot, dish), so a swap still landing from another meal moves nothing.
import { type ComponentProps, useEffect, useRef, useState } from "react"
import { EmptyState } from "@/design-system/components/EmptyState"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { ReadPage } from "@/domains/recipe"
import { useSeenMeals, useToday } from "../data"
import { findMealRow, type MealAddress, readPlanOf, useMealRow } from "../meal-read"
import type { PlanMeal } from "../rows"
import { SwapDrawer } from "./SwapDrawer"

export type MealReadProps = MealAddress &
	Omit<ComponentProps<typeof ReadPage>, "recipe" | "plan" | "seed" | "onSwap"> & {
		/** The recipe, when the address names it (a page link); the pane reads it off the meal. */
		recipe?: string
		/** A swap here put another recipe in the meal: a page moves to it (the pane follows on its own). */
		onRecipeChange?(recipeId: string): void
	}

const holds = (row: PlanMeal, recipe: string) =>
	row.recipeId === recipe || row.recipeSlug === recipe

export function MealRead({ slotId, dishId, recipe, onRecipeChange, ...page }: MealReadProps) {
	const today = useToday()
	const meal = useMealRow({ slotId, dishId }, today)
	// The last read that landed: a reload (the day turned, a Retry) keeps its verdict.
	const [settled, setSettled] = useState<{ data: PlanMeal | undefined }>()
	if (meal.status === "ready" && (!settled || settled.data !== meal.data))
		setSettled({ data: meal.data })
	const [swapping, setSwapping] = useState(false)
	useClosedWhenHidden(setSwapping)
	const here = useRef(true)
	useEffect(() => {
		here.current = true
		return () => {
			here.current = false
		}
	}, [])
	const last = meal.status === "ready" ? meal : settled
	// Until it is read, the meal is as the Plan showed it: that may name it, never deny it.
	const pressed = findMealRow(useSeenMeals(), { slotId, dishId })
	const found = last ? last.data : pressed
	const row = found && (!recipe || holds(found, recipe)) ? found : undefined
	const key = recipe ?? row?.recipeSlug ?? row?.recipeId
	// A failed read offers Retry (and the way out) rather than a meal's verbs it cannot vouch for.
	if (!key || meal.status === "error")
		return <MealMissing meal={meal} onClose={page.onClose} back={page.back} />
	// Read and not this page's meal (gone, or now another recipe): the page is just the recipe, so
	// Cook carries no meal to mark. Until it is read, the address rides along without the meal's verbs.
	const plan = row
		? readPlanOf(row, today)
		: last
			? undefined
			: { slotId, ...(dishId ? { dishId } : {}) }
	return (
		<>
			<ReadPage
				{...page}
				key={key}
				recipe={key}
				// The meal's own recipe id: C cooks it while the page still loads.
				seed={
					row
						? {
								title: row.title,
								imageUrl: row.imageUrl,
								drawn: row.drawn,
								recipeId: row.recipeId,
							}
						: undefined
				}
				plan={plan}
				onSwap={row?.alternatives.length ? () => setSwapping(true) : undefined}
			/>
			<HoldOpen value={swapping && row}>
				{(row) => (
					<SwapDrawer
						row={row}
						onClose={() => setSwapping(false)}
						// A swap that lands after the person left moves nothing.
						onSwapped={(id) => here.current && onRecipeChange?.(id)}
					/>
				)}
			</HoldOpen>
		</>
	)
}

function MealMissing({
	meal,
	onClose,
	back,
}: Pick<MealReadProps, "onClose" | "back"> & { meal: ReturnType<typeof useMealRow> }) {
	if (meal.status === "loading") return <div aria-busy="true" className="min-h-full" />
	// The pane closes; a full page goes back to the room it came from.
	const leave = onClose ?? back?.go
	const close = leave ? (
		<Button variant={meal.status === "error" ? "quiet" : "ordinary"} onClick={leave}>
			{onClose || !back ? "Close" : `Back to ${back.label}`}
		</Button>
	) : null
	return meal.status === "error" ? (
		<EmptyState
			art="toast"
			title="Couldn't load this meal"
			message="Check your connection and try again."
			action={
				<div className="flex gap-sm">
					<Button variant="ordinary" onClick={meal.retry}>
						Retry
					</Button>
					{close}
				</div>
			}
			className="pt-xl"
		/>
	) : (
		<EmptyState
			art="gingerbread"
			title="This meal isn't on your plan"
			message="It was removed, or it has no recipe to read."
			action={close ?? undefined}
			className="pt-xl"
		/>
	)
}
