import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Suspense } from "react"
import { z } from "zod"
import { DoneScreen, mealFromSearch, readPath } from "@/domains/cook"

// /recipes/$recipeId/done?slot=&dish= (S7): Done for the cook just finished. `slot`/`dish` name
// the planned dish it was cooked for; without them it was a cook from the Library. Save or Skip
// returns to the Read page for the same recipe and meal.
const search = z.object({
	slot: z.string().min(1).optional().catch(undefined),
	dish: z.string().min(1).optional().catch(undefined),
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
				onLeave={() => void navigate({ href: readPath(recipeId, { meal }), replace: true })}
			/>
		</Suspense>
	)
}
