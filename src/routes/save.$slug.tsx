import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useCallback } from "react"
import { libraryScreens } from "@/domains/library"
import { sessionRouting } from "@/domains/session"

// /save/$slug: where the Save button on a recipe at heybuna.com/catalog leads. Signed out, sign-in
// comes first and leads back here. The recipe takes this entry's place, so Back is the catalog.
export const Route = createFileRoute("/save/$slug")({
	component: Save,
})

function Save() {
	const { slug } = Route.useParams()
	const navigate = useNavigate()
	const go = useCallback((href: string) => void navigate({ href, replace: true }), [navigate])
	return (
		<libraryScreens.SaveFromCatalog
			slug={slug}
			wait={<sessionRouting.Splash label="Saving the recipe" />}
			go={go}
		/>
	)
}
