import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { CookScreen, mealFromSearch } from "@/domains/cook"
import { recipePath } from "@/domains/recipe"
import { leaveCook } from "@/shell/router-port"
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

/** The address of another dish, or of Done: the step and the amounts were this dish's. */
const withoutStep = <T extends z.infer<typeof search>>({ step, servings, ...rest }: T) => rest

function CookRoute() {
	const { recipeId } = Route.useParams()
	const { slot, dish, ...at } = Route.useSearch()
	const navigate = Route.useNavigate()
	// A page being left stays drawn, and a cook can be written after it was put down: neither may call the person
	// back. A planned dish is told by its meal (the address names its recipe in two ways); `prev` keeps Ask Buna open.
	const here = useStillHere(Route.id, { slot, dish, ...(!dish && { recipeId }) })
	const go: typeof navigate = async (to) =>
		here() ? navigate({ ...to, replace: true, resetScroll: false }) : undefined
	const meal = mealFromSearch({ slot, dish })
	return (
		<CookScreen
			recipeId={recipeId}
			meal={meal}
			{...at}
			onStepChange={(n) => go({ search: (prev) => ({ ...prev, step: n > 1 ? n : undefined }) })}
			onClose={(how) => {
				if (here() && !leaveCook(how)) void go({ href: recipePath(recipeId, meal, at.servings) })
			}}
			onDone={(planned) =>
				go({
					to: "/recipes/$recipeId/done",
					params: { recipeId },
					search: (at) => withoutStep(planned ? at : { ...at, slot: undefined, dish: undefined }),
				})
			}
			onNextDish={(next) =>
				go({
					params: { recipeId: next.recipeId },
					search: (prev) => ({ ...withoutStep(prev), dish: slot && next.dishId }),
				})
			}
		/>
	)
}
