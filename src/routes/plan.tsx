import { createFileRoute } from "@tanstack/react-router"
import { RoutePlaceholder } from "@/shell/RoutePlaceholder"

// Stub (P1). S3 takes this route: /plan?tab=upcoming|history&view=list|grid&filter=&meal=
export const Route = createFileRoute("/plan")({
	component: () => <RoutePlaceholder title="Plan" note="Upcoming meals and History show here." />,
})
