import { createFileRoute } from "@tanstack/react-router"
import { libraryScreens } from "@/domains/library"
import { useRoomBehind } from "@/shell/room-behind"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library/activity (S5): what changed in the Library, by day. A phone opens it over any room, and goes back there.
export const Route = createFileRoute("/library/activity")({
	component: Activity,
})

function Activity() {
	return <libraryScreens.Activity Frame={ScreenFrame} back={useRoomBehind()} />
}
