import { createFileRoute } from "@tanstack/react-router"
import { SharedListScreen } from "@/domains/shopping"

// The public, read-only list behind a Share link: outside the frame, no session needed.
export const Route = createFileRoute("/shopping/$shareToken")({
	component: SharedList,
})

function SharedList() {
	const { shareToken } = Route.useParams()
	return <SharedListScreen shareToken={shareToken} />
}
