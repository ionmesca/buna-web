import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S2 takes this route: /onboarding/$step
export const Route = createFileRoute("/onboarding/$step")({
	component: () => <BarePlaceholder title="Your agent plans, you cook" />,
})
