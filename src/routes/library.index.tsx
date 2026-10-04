import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { libraryScreens } from "@/domains/library"
import { ScreenFrame } from "@/shell/ScreenFrame"

// /library?view=list&q=&tags=&cuisines=&time=&sheet=import|collection&review=<job> (S5).
// Defaults are stripped.
const words = z.array(z.string().max(80)).max(30).optional().catch(undefined)
const search = z.object({
	view: z.enum(["grid", "list"]).optional().catch(undefined),
	q: z.string().max(200).optional().catch(undefined),
	tags: words,
	cuisines: words,
	time: z.array(z.number().int().min(1).max(600)).max(4).optional().catch(undefined),
	sheet: z.enum(["import", "collection"]).optional().catch(undefined),
	review: z.string().max(64).optional().catch(undefined),
})

export const Route = createFileRoute("/library/")({
	validateSearch: search,
	component: Library,
})

function Library() {
	const current = Route.useSearch()
	const navigate = Route.useNavigate()
	// Back, Forward or a link that leaves an edited review asks first, in the editor's own words.
	// The Library's own steps (Save, Close, Discard) already asked, so they pass the blocker by.
	const leaveGuard = libraryScreens.useReviewLeaveGuard(Boolean(current.review))
	return (
		<libraryScreens.Library
			Frame={ScreenFrame}
			search={current}
			leaveGuard={leaveGuard}
			// Opening a sheet or a review is a step Back can undo; typing, filtering and the view
			// toggle replace the entry.
			onSearch={(next) =>
				void navigate({
					search: next,
					replace: next.sheet === current.sheet && next.review === current.review,
					ignoreBlocker: true,
				})
			}
		/>
	)
}
