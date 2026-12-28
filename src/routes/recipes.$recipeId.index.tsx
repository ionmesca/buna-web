import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { useRecipeFiling, useRecipeSeed } from "@/domains/library"
import { MealRead } from "@/domains/plan"
import { ReadPage } from "@/domains/recipe"
import { useBesideItsList } from "@/shell/beside-its-list"
import { useStillHere } from "@/shell/still-here"
import { useRecipeBack } from "./-recipe-back"

// /recipes/$recipeId?from=&slot=&dish=&servings= (S6), a phone's page; the id may be a heybuna.com
// slug. `from` is the room back goes to (default: Plan for a meal, then the list it was opened from,
// else Library); `slot`/`dish` its meal.
const search = z.object({
	from: z.catch(z.optional(z.enum(["plan", "library", "shopping", "chat"])), undefined),
	slot: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	dish: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
})

export const Route = createFileRoute("/recipes/$recipeId/")({
	validateSearch: search,
	component: RecipeRoute,
})

function RecipeRoute() {
	useBesideItsList()
	const { recipeId } = Route.useParams()
	const { from, slot, dish, servings } = Route.useSearch()
	const navigate = Route.useNavigate()
	const here = useStillHere(Route.id)
	const back = useRecipeBack(from ?? (slot && "plan"))
	// The menu's Want to Try and Add to collection are the Library's, as on its cards.
	const filing = useRecipeFiling()
	const seed = useRecipeSeed(recipeId)
	const page = {
		recipe: recipeId,
		filing,
		servings,
		onServingsChange: (next: number) =>
			void (here() && navigate({ search: (prev) => ({ ...prev, servings: next }), replace: true })),
		back: { ...back, go: () => void (here() && back.go()) },
	}
	// A plan link reads its meal (Plan's), keyed by both; a swap moves the page to its new recipe.
	const follow = (id: string) =>
		void (here() && navigate({ params: { recipeId: id }, search: true, replace: true }))
	const meal = slot && { slotId: slot, dishId: dish, onRecipeChange: follow }
	if (meal) return <MealRead key={`${recipeId}:${slot}:${dish ?? ""}`} {...page} {...meal} />
	return <ReadPage key={recipeId} {...page} seed={seed} />
}
