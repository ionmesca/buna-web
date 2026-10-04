import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S6 takes this route: /recipes/$recipeId?from=&slot=&servings=
export const Route = createFileRoute("/recipes/$recipeId/")({
	component: () => (
		<RoutePlaceholder
			title="Recipe"
			back={{ href: "/library", action: "go_library", label: "Library" }}
		/>
	),
})
