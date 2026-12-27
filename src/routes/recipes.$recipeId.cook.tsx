import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { z } from "zod/mini"
import { CookScreen, cookPath, mealFromSearch } from "@/domains/cook"
import { recipePath } from "@/domains/recipe"
import { backBeside } from "@/shell/router-port"
import { useStillHere } from "@/shell/still-here"

// /recipes/$recipeId/cook?slot=&dish=&servings=&step= (S7). `slot`/`dish` name the planned dish
// being cooked (the Read page's own address for it); `servings` scales the amounts as Read showed
// them; `step` is 1-based and follows the wheel. A missing or broken value means its default.
const search = z.object({
	slot: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	dish: z.catch(z.optional(z.string().check(z.minLength(1))), undefined),
	servings: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1), z.lte(20))), undefined),
	step: z.catch(z.optional(z.coerce.number().check(z.int(), z.gte(1))), undefined),
})

export const Route = createFileRoute("/recipes/$recipeId/cook")({
	validateSearch: search,
	component: CookRoute,
})

function CookRoute() {
	const { recipeId } = Route.useParams()
	const { slot, dish, servings, step } = Route.useSearch()
	const navigate = useNavigate()
	// Cook stays drawn while the page after it loads: a step moved then must not call it back.
	const here = useStillHere(Route.id)
	const meal = mealFromSearch({ slot, dish })
	const go = (href: string) => void navigate({ href, replace: true, resetScroll: false })
	return (
		<CookScreen
			recipeId={recipeId}
			meal={meal}
			step={step}
			servings={servings}
			onStepChange={(next) => {
				if (here()) go(cookPath(recipeId, { meal, servings, step: next > 1 ? next : undefined }))
			}}
			onClose={() => {
				if (here()) backBeside() || go(recipePath(recipeId, meal, servings))
			}}
			onDone={() => go(cookPath(recipeId, { meal, done: true }))}
			onNextDish={(next) =>
				go(
					cookPath(next.recipeId, {
						meal: slot ? { slotId: slot, dishId: next.dishId } : undefined,
					}),
				)
			}
		/>
	)
}
