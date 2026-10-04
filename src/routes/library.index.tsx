import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S5 takes this route: /library?view=&q=
export const Route = createFileRoute("/library/")({
	component: () => (
		<RoutePlaceholder title="Library" note="Your recipes and collections show here." />
	),
})
