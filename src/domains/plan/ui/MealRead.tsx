// A planned meal's recipe on its Read page (S6's ReadPage): a full page (/recipes/$id?slot=&dish=) or
// the pane beside Plan's list. Plan reads the meal and hands the page its state, so the page offers
// the meal's verbs in the meal's words. Until the meal is read (or when it has left the plan), the
// page offers nothing that would count the meal twice.
import type { ComponentProps } from "react"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import { ReadPage } from "@/domains/recipe"
import { useToday } from "../data"
import { type MealAddress, readPlanOf, useMealRow } from "../meal-read"

export type MealReadProps = MealAddress &
	Omit<ComponentProps<typeof ReadPage>, "recipe" | "plan" | "seed"> & {
		/** The recipe, when the address names it (a page link); the pane reads it off the meal. */
		recipe?: string
	}

export function MealRead({ slotId, dishId, recipe, ...page }: MealReadProps) {
	const today = useToday()
	const meal = useMealRow({ slotId, dishId }, today)
	const row = meal.status === "ready" ? meal.data : undefined
	const key = recipe ?? row?.recipeSlug ?? row?.recipeId
	if (!key) {
		if (meal.status === "loading") return <div aria-busy="true" className="min-h-full" />
		return meal.status === "error" ? (
			<EmptyState
				icon="warning"
				title="Couldn't load this meal"
				message="Check your connection and try again."
				action={
					<Button variant="ordinary" onClick={meal.retry}>
						Retry
					</Button>
				}
				className="pt-xl"
			/>
		) : (
			<EmptyState
				icon="noRecipeFound"
				title="This meal isn't on your plan"
				message="It was removed, or it has no recipe to read."
				action={
					page.onClose ? (
						<Button variant="ordinary" onClick={page.onClose}>
							Close
						</Button>
					) : undefined
				}
				className="pt-xl"
			/>
		)
	}
	return (
		<ReadPage
			{...page}
			key={key}
			recipe={key}
			seed={row ? { title: row.title, imageUrl: row.imageUrl } : undefined}
			plan={row ? readPlanOf(row, today) : { slotId, ...(dishId ? { dishId } : {}) }}
		/>
	)
}
