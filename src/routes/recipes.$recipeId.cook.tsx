import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Suspense } from "react"
import { z } from "zod"
import { CookScreen, cookPath, mealFromSearch } from "@/domains/cook"
import { recipePath } from "@/domains/recipe"

// /recipes/$recipeId/cook?slot=&dish=&servings=&step= (S7). `slot`/`dish` name the planned dish
// being cooked (the Read page's own address for it); `servings` scales the amounts as Read showed
// them; `step` is 1-based and follows the wheel. A missing or broken value means its default.
const search = z.object({
	slot: z.string().min(1).optional().catch(undefined),
	dish: z.string().min(1).optional().catch(undefined),
	servings: z.coerce.number().int().min(1).max(20).optional().catch(undefined),
	step: z.coerce.number().int().min(1).optional().catch(undefined),
})

export const Route = createFileRoute("/recipes/$recipeId/cook")({
	validateSearch: search,
	component: CookRoute,
})

function CookRoute() {
	const { recipeId } = Route.useParams()
	const { slot, dish, servings, step } = Route.useSearch()
	const navigate = useNavigate()
	const meal = mealFromSearch({ slot, dish })
	const go = (href: string) => void navigate({ href, replace: true, resetScroll: false })
	return (
		<Suspense fallback={<div className="min-h-dvh bg-background" />}>
			<CookScreen
				recipeId={recipeId}
				meal={meal}
				step={step}
				servings={servings}
				onStepChange={(next) =>
					go(cookPath(recipeId, { meal, servings, step: next > 1 ? next : undefined }))
				}
				onClose={() => go(recipePath(recipeId, meal, servings))}
				onDone={() => go(cookPath(recipeId, { meal, done: true }))}
				onNextDish={(next) =>
					go(
						cookPath(next.recipeId, {
							meal: slot ? { slotId: slot, dishId: next.dishId } : undefined,
						}),
					)
				}
			/>
		</Suspense>
	)
}
