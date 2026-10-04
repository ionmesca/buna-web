import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S10 takes this route.
export const Route = createFileRoute("/settings/")({
	component: () => (
		<RoutePlaceholder
			title="Settings"
			note="General, household, connected apps and your account."
		/>
	),
})
