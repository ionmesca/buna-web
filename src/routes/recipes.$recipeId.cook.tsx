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

const DONE = "/recipes/$recipeId/done"
/** The address of another dish, or of Done: the step and the amounts were this dish's. */
const withoutStep = <T extends z.infer<typeof search>>({ step, servings, ...rest }: T) => rest

function CookRoute() {
	const { recipeId } = Route.useParams()
	const { slot, dish, servings, step } = Route.useSearch()
	const navigate = Route.useNavigate()
	// Cook stays drawn while the page after it loads: a step moved then must not call it back. The rest
	// of the address stays: Ask Buna may be open beside the steps.
	const here = useStillHere(Route.id)
	const meal = mealFromSearch({ slot, dish })
	const inPlace = { replace: true, resetScroll: false } as const
	return (
		<CookScreen
			recipeId={recipeId}
			meal={meal}
			step={step}
			servings={servings}
			onStepChange={(next) => {
				const step = next > 1 ? next : undefined
				if (here()) void navigate({ search: (prev) => ({ ...prev, step }), ...inPlace })
			}}
			onClose={(how) => {
				const recipe = recipePath(recipeId, meal, servings)
				if (here() && !leaveCook(how)) void navigate({ href: recipe, ...inPlace })
			}}
			onDone={() => void navigate({ to: DONE, search: withoutStep, ...inPlace })}
			onNextDish={(next) =>
				void navigate({
					params: { recipeId: next.recipeId },
					search: (prev) => ({ ...withoutStep(prev), dish: slot && next.dishId }),
					...inPlace,
				})
			}
		/>
	)
}
