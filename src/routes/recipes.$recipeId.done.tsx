import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S7 takes this route: /recipes/$recipeId/done?slot=
export const Route = createFileRoute("/recipes/$recipeId/done")({
	component: () => <BarePlaceholder title="Nicely done" />,
})
