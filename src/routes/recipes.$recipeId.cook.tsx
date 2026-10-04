import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S7 takes this route: /recipes/$recipeId/cook?slot=&step=
export const Route = createFileRoute("/recipes/$recipeId/cook")({
	component: () => <BarePlaceholder title="Cook" />,
})
