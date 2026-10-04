import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S1 takes this route: /claim?token=
export const Route = createFileRoute("/claim")({
	component: () => <BarePlaceholder title="Claim your Buna" />,
})
