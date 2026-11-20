import { createFileRoute, useRouter } from "@tanstack/react-router"
import { Suspense } from "react"
import { RecipeEditor, recipePath } from "@/domains/recipe"

// /recipes/$recipeId/edit: the recipe editor, a cover over the recipe (native's Edit recipe). It
// goes back where it was opened from (the Read page, a Library pane, a plan meal); a link opened
// cold goes to the recipe's own page.
export const Route = createFileRoute("/recipes/$recipeId/edit")({
	component: EditRoute,
})

function EditRoute() {
	const { recipeId } = Route.useParams()
	const router = useRouter()
	const close = () => {
		if (router.history.canGoBack()) router.history.back()
		else void router.navigate({ href: recipePath(recipeId), replace: true })
	}
	return (
		<Suspense fallback={<div className="min-h-dvh bg-background" />}>
			<RecipeEditor recipeId={recipeId} onClose={close} />
		</Suspense>
	)
}
