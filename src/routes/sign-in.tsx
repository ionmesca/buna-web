import { createFileRoute } from "@tanstack/react-router"
import { BarePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S1 takes this route: /sign-in?next= (same-origin paths only)
export const Route = createFileRoute("/sign-in")({
	component: () => <BarePlaceholder title="Sign in" />,
})
