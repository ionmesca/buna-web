import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S5 takes this route.
export const Route = createFileRoute("/library/collections/$collectionId")({
	component: () => (
		<RoutePlaceholder
			title="Collection"
			back={{ href: "/library", action: "go_library", label: "Library" }}
		/>
	),
})
