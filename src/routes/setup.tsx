import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). The instance setup page (S10).
export const Route = createFileRoute("/setup")({
	component: () => <BarePlaceholder title="Set up this Buna" />,
})
