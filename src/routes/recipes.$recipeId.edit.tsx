import { createFileRoute, useRouter } from "@tanstack/react-router"
import { RecipeEditor, recipePath } from "@/domains/recipe"
import { useStillHere } from "@/shell/still-here"

// /recipes/$recipeId/edit: the recipe editor, a cover over the recipe (native's Edit recipe). It
// goes back where it was opened from (the Read page, a Library pane, a plan meal); a link opened
// cold goes to the recipe's own page.
export const Route = createFileRoute("/recipes/$recipeId/edit")({
	component: EditRoute,
})

function EditRoute() {
	const { recipeId } = Route.useParams()
	const router = useRouter()
	const here = useStillHere(Route.id)
	const close = () => {
		if (!here()) return
		if (router.history.canGoBack()) router.history.back()
		else void router.navigate({ href: recipePath(recipeId), replace: true })
	}
	return <RecipeEditor recipeId={recipeId} onClose={close} />
}
