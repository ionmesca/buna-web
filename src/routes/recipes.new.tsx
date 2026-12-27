import { createFileRoute, useRouter } from "@tanstack/react-router"
import { RecipeEditor, recipePath } from "@/domains/recipe"
import { useStillHere } from "@/shell/still-here"
import { WithoutAssistant } from "@/shell/WithAssistant"

// /recipes/new: the recipe editor on a blank recipe, a cover like Edit recipe. A saved one takes this
// entry's place, so Back is where the person was; Cancel goes there too.
export const Route = createFileRoute("/recipes/new")({
	component: NewRecipeRoute,
})

function NewRecipeRoute() {
	const router = useRouter()
	const here = useStillHere(Route.id)
	const close = (saved?: string) => {
		if (!here()) return
		if (saved) void router.navigate({ href: recipePath(saved), replace: true })
		else if (router.history.canGoBack()) router.history.back()
		else void router.navigate({ to: "/library", replace: true })
	}
	return (
		<WithoutAssistant>
			<RecipeEditor onClose={close} />
		</WithoutAssistant>
	)
}
