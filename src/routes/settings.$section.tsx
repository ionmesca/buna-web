import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S10 takes this route: /settings/$section
export const Route = createFileRoute("/settings/$section")({
	component: () => (
		<RoutePlaceholder
			title="Settings"
			back={{ href: "/settings", action: "go_settings", label: "Settings" }}
		/>
	),
})
