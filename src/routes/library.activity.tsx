import { createFileRoute } from "@tanstack/react-router"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library/activity (S5): what changed in the Library, by day.
export const Route = createFileRoute("/library/activity")({
	component: Activity,
})

function Activity() {
	return <libraryScreens.Activity Frame={ScreenFrame} />
}
