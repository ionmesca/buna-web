import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S4 takes this route: /shopping?tab=groceries|pantry&group=aisle|recipe
export const Route = createFileRoute("/shopping/")({
	component: () => <RoutePlaceholder title="Shopping" note="Groceries and the Pantry show here." />,
})
