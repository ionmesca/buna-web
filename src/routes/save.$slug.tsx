import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useCallback } from "react"
import { libraryScreens } from "@/domains/library"
import { sessionRouting } from "@/domains/session"
import { WithAssistant } from "@/shell/WithAssistant"

// /save/$slug: where the Save button on a recipe at heybuna.com/catalog leads. Signed out, sign-in
// comes first and leads back here. The recipe takes this entry's place, so Back is the catalog.
export const Route = createFileRoute("/save/$slug")({
	// Saving is an import, which needs the assistant: without it the address leads to the Library.
	component: () => (
		<WithAssistant otherwise="/library">
			<Save />
		</WithAssistant>
	),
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
