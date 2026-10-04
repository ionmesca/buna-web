import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S1 takes this route: /join?token=
export const Route = createFileRoute("/join")({
	component: () => <BarePlaceholder title="Join a household" />,
})
