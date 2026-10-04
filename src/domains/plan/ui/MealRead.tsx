// A planned meal's recipe on its Read page (S6's ReadPage): a full page (/recipes/$id?slot=&dish=) or
// the pane beside Plan's list. Plan reads the meal and hands the page its state, so the page offers
// the meal's verbs in the meal's words, and Swap opens the agent's alternatives to choose from.
// Until the meal is read, when it has left the plan, or when it now holds another recipe than the
// page shows, the page offers nothing that would count the meal twice.
import { type ComponentProps, useState } from "react"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import { ReadPage } from "@/domains/recipe"
import { useToday } from "../data"
import { type MealAddress, readPlanOf, useMealRow } from "../meal-read"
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
	const [swapping, setSwapping] = useState(false)
	const read = meal.status === "ready" ? meal.data : undefined
	const row = read && (!recipe || holds(read, recipe)) ? read : undefined
	const key = recipe ?? row?.recipeSlug ?? row?.recipeId
	if (!key) return <MealMissing meal={meal} onClose={page.onClose} />
	return (
		<>
			<ReadPage
				{...page}
				key={key}
				recipe={key}
				seed={row ? { title: row.title, imageUrl: row.imageUrl } : undefined}
				plan={row ? readPlanOf(row, today) : { slotId, ...(dishId ? { dishId } : {}) }}
				onSwap={row?.alternatives.length ? () => setSwapping(true) : undefined}
			/>
			{swapping && row ? (
				<SwapDrawer row={row} onClose={() => setSwapping(false)} onSwapped={onRecipeChange} />
			) : null}
		</>
	)
}

function MealMissing({
	meal,
	onClose,
}: {
	meal: ReturnType<typeof useMealRow>
	onClose?: () => void
}) {
	if (meal.status === "loading") return <div aria-busy="true" className="min-h-full" />
	const close = onClose ? (
		<Button variant={meal.status === "error" ? "quiet" : "ordinary"} onClick={onClose}>
			Close
		</Button>
	) : null
	return meal.status === "error" ? (
		<EmptyState
			icon="warning"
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
			icon="noRecipeFound"
			title="This meal isn't on your plan"
			message="It was removed, or it has no recipe to read."
			action={close ?? undefined}
			className="pt-xl"
		/>
	)
}
