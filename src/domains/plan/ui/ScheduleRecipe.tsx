// Add to plan from a recipe (native AddMealSheet `.schedule`): the what was chosen on its Read page,
// so the list drops away and only the when-bar above and one "Add to plan" remain.
import { SkeletonRow } from "@/design-system/components/Skeleton"
import { Thumb } from "@/design-system/components/Thumb"
import { Button } from "@/design-system/primitives/button"
import { useChosenRecipe } from "../data"

export function ScheduleRecipe({
	recipeId,
	when,
	onAdd,
}: {
	recipeId: string
	/** "Tomorrow, Dinner": where Add to plan puts it, for the button's description. */
	when: string
	onAdd(choice: { recipeId: string; title: string }): void
}) {
	const chosen = useChosenRecipe(recipeId)
	if (chosen.status === "loading")
		return (
			<div aria-busy="true" className="py-sm">
				<span className="sr-only">Loading the recipe…</span>
				<SkeletonRow />
			</div>
		)
	if (chosen.status === "error")
		return (
			<div role="status" className="flex items-center justify-between gap-md py-md">
				<span className="text-subtitle text-label-secondary">Couldn't load this recipe</span>
				<Button size="sm" onClick={chosen.retry}>
					Retry
				</Button>
			</div>
		)
	const recipe = chosen.data
	if (!recipe)
		return (
			<p role="status" className="py-xl text-center text-subtitle text-label-secondary">
				That recipe is no longer in your library.
			</p>
		)
	return (
		<div className="flex flex-col gap-lg pt-sm pb-xl">
			<div className="flex items-center gap-row-gap">
				<Thumb src={recipe.imageUrl} alt="" dish={recipe.title} size={48} />
				<span className="flex min-w-0 flex-col gap-0.5">
					<span className="line-clamp-2 text-row-title text-label-primary">{recipe.title}</span>
					<span className="text-subtitle text-label-secondary">Choose a day and meal</span>
				</span>
			</div>
			<Button
				variant="affirmative"
				className="w-full rounded-card"
				aria-description={`Adds it to ${when}`}
				onClick={() => onAdd({ recipeId: recipe._id, title: recipe.title })}
			>
				Add to plan
			</Button>
		</div>
	)
}
