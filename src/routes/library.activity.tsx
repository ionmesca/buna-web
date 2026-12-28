import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod/mini"
import { libraryScreens } from "@/domains/library"
import { ReadBeside } from "@/shell/ReadBeside"
import { readBesideSearch } from "@/shell/read-beside-search"
import { useRoomBehind } from "@/shell/room-behind"
import { ScreenFrame } from "@/shell/ScreenFrame"
import { useStillHere } from "@/shell/still-here"

// /library/activity?tab=people|agents&read=<recipe>&servings= (S5): what happened in the household, by day.
// A phone opens it over any room, and goes back there.
export const Route = createFileRoute("/library/activity")({
	validateSearch: z.object({
		tab: z.catch(z.optional(z.enum(["people", "agents"])), undefined),
		...readBesideSearch,
	}),
	component: Activity,
})

function Activity() {
	const { tab, ...read } = Route.useSearch()
	const navigate = Route.useNavigate()
	const here = useStillHere(Route.id)
	const back = useRoomBehind()
	return (
		<ReadBeside {...read}>
			{(beside) => (
				<libraryScreens.Activity
					{...{ Frame: ScreenFrame, back, tab, beside }}
					onTab={(next) =>
						here() && void navigate({ search: (now) => ({ ...now, tab: next }), replace: true })
					}
				/>
			)}
		</ReadBeside>
	)
}
