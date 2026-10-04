import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S4 takes this route: the public, read-only shared list.
export const Route = createFileRoute("/shopping/$shareToken")({
	component: () => <BarePlaceholder title="Shopping list" />,
})
