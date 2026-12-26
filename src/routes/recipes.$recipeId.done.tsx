import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Suspense } from "react"
import { z } from "zod/mini"
import { DoneScreen, mealFromSearch } from "@/domains/cook"
import { recipePath } from "@/domains/recipe"
import { backBeside } from "@/shell/router-port"

// /recipes/$recipeId/done?slot=&dish= (S7): Done for the cook just finished. `slot`/`dish` name
// the planned dish it was cooked for; without them it was a cook from the Library. Save or Skip
// returns to the recipe: beside the list it was opened from, else on its own page.
const search = z.object({
	slot: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	dish: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
})

export const Route = createFileRoute("/recipes/$recipeId/done")({
	validateSearch: search,
	component: DoneRoute,
})

function DoneRoute() {
	const { recipeId } = Route.useParams()
	const { slot, dish } = Route.useSearch()
	const navigate = useNavigate()
	const meal = mealFromSearch({ slot, dish })
	return (
		<Suspense fallback={<div className="min-h-dvh bg-background" />}>
			<DoneScreen
				recipeId={recipeId}
				meal={meal}
				onLeave={() =>
					void (backBeside() || navigate({ href: recipePath(recipeId, meal), replace: true }))
				}
			/>
		</Suspense>
	)
}
